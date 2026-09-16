import { desc, eq } from "drizzle-orm";
import { db } from "../../../db/index";
import { jobApplications, jobCvs, jobOpportunities, seekerCvVault } from "../../../db/schema";
import { emptyTailoredCv } from "../../../lib/placement/defaults";
import { cvToMarkdown } from "../../../lib/placement/cv-markdown";
import type { CvHealth, CvVersion, MasterCv } from "../../../lib/cv/types";
import type { ParsedCv, TailoredCvDocument } from "../../../lib/placement/types";

function iso(value: Date | null | undefined): string {
  return value ? value.toISOString() : new Date().toISOString();
}

function hasDocument(value: unknown): value is TailoredCvDocument {
  return Boolean(value && typeof value === "object" && "experience" in (value as object));
}

/** Rows written before the CV tool only have `parsed`; promote it to a document. */
function documentOf(row: typeof seekerCvVault.$inferSelect): TailoredCvDocument {
  if (hasDocument(row.document)) return row.document;
  const parsed = (row.parsed as ParsedCv | null) || undefined;
  return emptyTailoredCv(parsed);
}

function mapMaster(row: typeof seekerCvVault.$inferSelect): MasterCv {
  const health = row.health && typeof row.health === "object" && "score" in (row.health as object) ? (row.health as CvHealth) : null;
  return {
    document: documentOf(row),
    parsed: (row.parsed as ParsedCv | null) || null,
    sourceText: row.sourceText,
    fileName: row.fileName ?? null,
    fileType: row.fileType ?? null,
    fileSize: row.fileSize ?? null,
    version: row.version ?? 1,
    health,
    updatedAt: iso(row.updatedAt),
  };
}

export async function findMasterCv(seekerId: string): Promise<MasterCv | null> {
  const [row] = await db.select().from(seekerCvVault).where(eq(seekerCvVault.seekerId, seekerId)).limit(1);
  return row ? mapMaster(row) : null;
}

/** Replace the master from a fresh upload or paste. */
export async function replaceMasterCv(opts: {
  seekerId: string;
  sourceText: string;
  parsed: ParsedCv;
  document: TailoredCvDocument;
  health: CvHealth;
  file?: { name: string; type: string; size: number } | null;
}): Promise<MasterCv> {
  const now = new Date();
  const [existing] = await db
    .select({ version: seekerCvVault.version })
    .from(seekerCvVault)
    .where(eq(seekerCvVault.seekerId, opts.seekerId))
    .limit(1);
  const version = (existing?.version ?? 0) + 1;
  const values = {
    seekerId: opts.seekerId,
    sourceText: opts.sourceText,
    parsed: opts.parsed,
    document: opts.document,
    health: opts.health,
    fileName: opts.file?.name ?? null,
    fileType: opts.file?.type ?? null,
    fileSize: opts.file?.size ?? null,
    version,
    updatedAt: now,
  };
  const [row] = await db
    .insert(seekerCvVault)
    .values(values)
    .onConflictDoUpdate({ target: seekerCvVault.seekerId, set: values })
    .returning();
  return mapMaster(row);
}

/** Save studio edits: the document is the truth, so the text feed follows it. */
export async function saveMasterCvDocument(opts: {
  seekerId: string;
  document: TailoredCvDocument;
  health: CvHealth;
}): Promise<MasterCv | null> {
  const [existing] = await db.select().from(seekerCvVault).where(eq(seekerCvVault.seekerId, opts.seekerId)).limit(1);
  const markdown = cvToMarkdown(opts.document);
  const now = new Date();
  if (!existing) {
    const [row] = await db
      .insert(seekerCvVault)
      .values({
        seekerId: opts.seekerId,
        sourceText: markdown,
        parsed: {},
        document: opts.document,
        health: opts.health,
        version: 1,
        updatedAt: now,
      })
      .returning();
    return mapMaster(row);
  }
  const [row] = await db
    .update(seekerCvVault)
    .set({
      document: opts.document,
      health: opts.health,
      sourceText: markdown,
      version: (existing.version ?? 1) + 1,
      updatedAt: now,
    })
    .where(eq(seekerCvVault.seekerId, opts.seekerId))
    .returning();
  return mapMaster(row);
}

export async function saveMasterCvHealth(seekerId: string, health: CvHealth): Promise<void> {
  await db.update(seekerCvVault).set({ health }).where(eq(seekerCvVault.seekerId, seekerId));
}

/** Every tailored CV the seeker has generated, newest first, with the job it was written for. */
export async function listCvVersions(seekerId: string): Promise<CvVersion[]> {
  const rows = await db
    .select({
      cv: jobCvs,
      job: {
        title: jobOpportunities.title,
        company: jobOpportunities.company,
        location: jobOpportunities.location,
      },
      applicationStatus: jobApplications.status,
    })
    .from(jobCvs)
    .innerJoin(jobOpportunities, eq(jobCvs.jobId, jobOpportunities.id))
    .leftJoin(jobApplications, eq(jobApplications.cvId, jobCvs.id))
    .where(eq(jobCvs.seekerId, seekerId))
    .orderBy(desc(jobCvs.updatedAt))
    .limit(100);

  return rows.map((row) => {
    const document = row.cv.document as TailoredCvDocument;
    return {
      id: row.cv.id,
      jobId: row.cv.jobId,
      jobTitle: row.job.title,
      company: row.job.company || "",
      location: row.job.location || "",
      applicationStatus: row.applicationStatus ?? null,
      headline: document?.headline || "",
      createdAt: iso(row.cv.createdAt),
      updatedAt: iso(row.cv.updatedAt),
    };
  });
}

export async function findCvVersionById(seekerId: string, cvId: string): Promise<{ document: TailoredCvDocument; jobTitle: string } | null> {
  const [row] = await db
    .select({ document: jobCvs.document, seekerId: jobCvs.seekerId, title: jobOpportunities.title })
    .from(jobCvs)
    .innerJoin(jobOpportunities, eq(jobCvs.jobId, jobOpportunities.id))
    .where(eq(jobCvs.id, cvId))
    .limit(1);
  if (!row || row.seekerId !== seekerId) return null;
  return { document: row.document as TailoredCvDocument, jobTitle: row.title };
}
