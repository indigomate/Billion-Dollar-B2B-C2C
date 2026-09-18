import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "../../../db/index";
import { jobApplications, jobCvs, jobOpportunities, jobReports, seekerCvVault } from "../../../db/schema";
import { normalizeApplicationStatus } from "../../../lib/placement/application-status";
import { htmlToPlainText } from "../../../lib/plain-text";
import { reportToMarkdown } from "../../../lib/placement/report-markdown";
import { cvToMarkdown } from "../../../lib/placement/cv-markdown";
import { sanitizeDeepReport, sanitizeParsedCv, sanitizeTailoredCv } from "../../../lib/placement/sanitize-generated";
import type {
  ApplicationStatus,
  CvVault,
  DeepReport,
  JobApplicationRecord,
  ParsedCv,
  PlacementFlags,
  SavedJobCv,
  SavedJobReport,
  TailoredCvDocument,
} from "../../../lib/placement/types";

function iso(value: Date | null | undefined): string {
  return value ? value.toISOString() : new Date().toISOString();
}

function mapReport(row: typeof jobReports.$inferSelect): SavedJobReport {
  const report = sanitizeDeepReport(row.payload as DeepReport);
  return {
    id: row.id,
    jobId: row.jobId,
    report,
    markdown: reportToMarkdown(report, "HIDI job report"),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

function mapCv(row: typeof jobCvs.$inferSelect): SavedJobCv {
  const document = sanitizeTailoredCv(row.document as TailoredCvDocument);
  return {
    id: row.id,
    jobId: row.jobId,
    sourceText: htmlToPlainText(row.sourceText),
    parsed: row.parsed ? sanitizeParsedCv(row.parsed as ParsedCv) : null,
    document,
    markdown: cvToMarkdown(document),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

function mapApplication(
  row: typeof jobApplications.$inferSelect,
  job?: { title: string; company: string | null; location: string | null; applyUrl: string }
): JobApplicationRecord {
  return {
    id: row.id,
    jobId: row.jobId,
    status: normalizeApplicationStatus(row.status),
    reportId: row.reportId,
    cvId: row.cvId,
    applyUrl: row.applyUrl || job?.applyUrl || null,
    notes: row.notes ? htmlToPlainText(row.notes) : null,
    coverLetter: row.coverLetter ? htmlToPlainText(row.coverLetter) : null,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
    jobTitle: job?.title,
    company: job?.company || undefined,
    location: job?.location || undefined,
  };
}

export async function findJob(jobId: string) {
  const [job] = await db.select().from(jobOpportunities).where(eq(jobOpportunities.id, jobId)).limit(1);
  return job ?? null;
}

export async function findReport(seekerId: string, jobId: string): Promise<SavedJobReport | null> {
  const [row] = await db
    .select()
    .from(jobReports)
    .where(and(eq(jobReports.seekerId, seekerId), eq(jobReports.jobId, jobId)))
    .limit(1);
  return row ? mapReport(row) : null;
}

export async function upsertReport(
  seekerId: string,
  jobId: string,
  report: DeepReport
): Promise<SavedJobReport> {
  const clean = sanitizeDeepReport(report);
  const markdown = reportToMarkdown(clean, "HIDI job report");
  const [row] = await db
    .insert(jobReports)
    .values({
      seekerId,
      jobId,
      matchScore: clean.matchScore,
      verdict: clean.verdict,
      payload: clean,
      markdown,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [jobReports.seekerId, jobReports.jobId],
      set: {
        matchScore: clean.matchScore,
        verdict: clean.verdict,
        payload: clean,
        markdown,
        updatedAt: new Date(),
      },
    })
    .returning();
  return mapReport(row);
}

export async function findCv(seekerId: string, jobId: string): Promise<SavedJobCv | null> {
  const [row] = await db
    .select()
    .from(jobCvs)
    .where(and(eq(jobCvs.seekerId, seekerId), eq(jobCvs.jobId, jobId)))
    .limit(1);
  return row ? mapCv(row) : null;
}

export async function upsertCv(opts: {
  seekerId: string;
  jobId: string;
  sourceText: string;
  parsed: ParsedCv | null;
  document: TailoredCvDocument;
}): Promise<SavedJobCv> {
  const document = sanitizeTailoredCv(opts.document);
  const parsed = opts.parsed ? sanitizeParsedCv(opts.parsed) : null;
  const sourceText = htmlToPlainText(opts.sourceText);
  const markdown = cvToMarkdown(document);
  const [row] = await db
    .insert(jobCvs)
    .values({
      seekerId: opts.seekerId,
      jobId: opts.jobId,
      sourceText,
      parsed,
      document,
      markdown,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [jobCvs.seekerId, jobCvs.jobId],
      set: {
        sourceText,
        parsed,
        document,
        markdown,
        updatedAt: new Date(),
      },
    })
    .returning();
  return mapCv(row);
}

export async function findVault(seekerId: string): Promise<CvVault | null> {
  const [row] = await db.select().from(seekerCvVault).where(eq(seekerCvVault.seekerId, seekerId)).limit(1);
  if (!row) return null;
  return {
    sourceText: htmlToPlainText(row.sourceText),
    parsed: row.parsed ? sanitizeParsedCv(row.parsed as ParsedCv) : null,
    updatedAt: iso(row.updatedAt),
  };
}

export async function upsertVault(seekerId: string, sourceText: string, parsed: ParsedCv | null): Promise<CvVault> {
  const cleanText = htmlToPlainText(sourceText);
  const cleanParsed = parsed ? sanitizeParsedCv(parsed) : null;
  const [row] = await db
    .insert(seekerCvVault)
    .values({
      seekerId,
      sourceText: cleanText,
      parsed: cleanParsed,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: seekerCvVault.seekerId,
      set: { sourceText: cleanText, parsed: cleanParsed, updatedAt: new Date() },
    })
    .returning();
  return {
    sourceText: htmlToPlainText(row.sourceText),
    parsed: row.parsed ? sanitizeParsedCv(row.parsed as ParsedCv) : null,
    updatedAt: iso(row.updatedAt),
  };
}

export async function findApplication(seekerId: string, jobId: string): Promise<JobApplicationRecord | null> {
  const [row] = await db
    .select()
    .from(jobApplications)
    .where(and(eq(jobApplications.seekerId, seekerId), eq(jobApplications.jobId, jobId)))
    .limit(1);
  return row ? mapApplication(row) : null;
}

export async function upsertApplication(opts: {
  seekerId: string;
  jobId: string;
  status: ApplicationStatus;
  reportId: string | null;
  cvId: string | null;
  applyUrl: string | null;
  coverLetter?: string | null;
}): Promise<JobApplicationRecord> {
  const [row] = await db
    .insert(jobApplications)
    .values({
      seekerId: opts.seekerId,
      jobId: opts.jobId,
      status: opts.status,
      reportId: opts.reportId,
      cvId: opts.cvId,
      applyUrl: opts.applyUrl,
      coverLetter: opts.coverLetter ?? null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [jobApplications.seekerId, jobApplications.jobId],
      set: {
        status: opts.status,
        reportId: opts.reportId,
        cvId: opts.cvId,
        applyUrl: opts.applyUrl,
        ...(opts.coverLetter !== undefined ? { coverLetter: opts.coverLetter } : {}),
        updatedAt: new Date(),
      },
    })
    .returning();
  return mapApplication(row);
}

export async function insertApplicationIfAbsent(opts: {
  seekerId: string;
  jobId: string;
  status: ApplicationStatus;
  reportId: string | null;
  cvId: string | null;
  applyUrl: string | null;
}): Promise<{ application: JobApplicationRecord; created: boolean }> {
  const [inserted] = await db
    .insert(jobApplications)
    .values({
      seekerId: opts.seekerId,
      jobId: opts.jobId,
      status: opts.status,
      reportId: opts.reportId,
      cvId: opts.cvId,
      applyUrl: opts.applyUrl,
      updatedAt: new Date(),
    })
    .onConflictDoNothing({
      target: [jobApplications.seekerId, jobApplications.jobId],
    })
    .returning();
  if (inserted) return { application: mapApplication(inserted), created: true };
  const existing = await findApplication(opts.seekerId, opts.jobId);
  if (!existing) {
    throw new Error("Application conflict without existing row");
  }
  return { application: existing, created: false };
}

export async function listApplications(seekerId: string): Promise<JobApplicationRecord[]> {
  const rows = await db
    .select({
      application: jobApplications,
      job: jobOpportunities,
    })
    .from(jobApplications)
    .innerJoin(jobOpportunities, eq(jobApplications.jobId, jobOpportunities.id))
    .where(eq(jobApplications.seekerId, seekerId))
    .orderBy(desc(jobApplications.updatedAt), desc(jobApplications.createdAt))
    .limit(50);

  return rows.map((row) =>
    mapApplication(row.application, {
      title: row.job.title,
      company: row.job.company,
      location: row.job.location,
      applyUrl: row.job.applyUrl,
    })
  );
}

export async function updateApplicationStatus(
  seekerId: string,
  applicationId: string,
  status: ApplicationStatus
): Promise<JobApplicationRecord | null> {
  const [row] = await db
    .update(jobApplications)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(jobApplications.id, applicationId), eq(jobApplications.seekerId, seekerId)))
    .returning();
  return row ? mapApplication(row) : null;
}

export async function loadPlacementFlags(
  seekerId: string,
  jobIds: string[]
): Promise<Record<string, PlacementFlags>> {
  const flags: Record<string, PlacementFlags> = {};
  for (const id of jobIds) {
    flags[id] = { hasReport: false, hasCv: false, applicationStatus: null };
  }
  if (jobIds.length === 0) return flags;

  const [reports, cvs, applications] = await Promise.all([
    db
      .select({ jobId: jobReports.jobId })
      .from(jobReports)
      .where(and(eq(jobReports.seekerId, seekerId), inArray(jobReports.jobId, jobIds))),
    db
      .select({ jobId: jobCvs.jobId })
      .from(jobCvs)
      .where(and(eq(jobCvs.seekerId, seekerId), inArray(jobCvs.jobId, jobIds))),
    db
      .select({ jobId: jobApplications.jobId, status: jobApplications.status })
      .from(jobApplications)
      .where(and(eq(jobApplications.seekerId, seekerId), inArray(jobApplications.jobId, jobIds))),
  ]);

  for (const row of reports) flags[row.jobId].hasReport = true;
  for (const row of cvs) flags[row.jobId].hasCv = true;
  for (const row of applications) {
    flags[row.jobId].applicationStatus = normalizeApplicationStatus(row.status);
  }
  return flags;
}
