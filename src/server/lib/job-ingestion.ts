import { db } from "../../db/index";
import { jobOpportunities } from "../../db/schema";
import { sql } from "drizzle-orm";
import { isUsableApplyUrl } from "../../lib/placement/apply-url";

export type NormalizedJob = {
  source: string;
  externalId: string;
  title: string;
  company: string | null;
  location: string | null;
  remoteFlag: boolean;
  applyUrl: string;
  description: string | null;
  tags: string[];
  postedAt: Date | null;
};

const MAX_ROWS_PER_RUN = 500;

export async function fetchArbeitnowJobs(): Promise<NormalizedJob[]> {
  const res = await fetch("https://www.arbeitnow.com/api/job-board-api");
  if (!res.ok) {
    console.error(`[INGEST] Arbeitnow failed: ${res.status}`);
    return [];
  }
  const data = await res.json();
  return (data.data ?? []).slice(0, 250).map((job: Record<string, unknown>) => ({
    source: "arbeitnow",
    externalId: String(job.slug ?? job.id ?? ""),
    title: String(job.title ?? "Open role"),
    company: job.company_name ? String(job.company_name) : null,
    location: job.location ? String(job.location) : null,
    remoteFlag: Boolean(job.remote),
    applyUrl: String(job.url ?? ""),
    description: job.description ? String(job.description) : null,
    tags: Array.isArray(job.tags) ? job.tags.map(String) : [],
    postedAt: job.created_at
      ? new Date(Number(job.created_at) * 1000)
      : null,
  }));
}

export async function fetchRemotiveJobs(): Promise<NormalizedJob[]> {
  const res = await fetch("https://remotive.com/api/remote-jobs", {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    console.error(`[INGEST] Remotive failed: ${res.status}`);
    return [];
  }
  const payload = await res.json();
  const raw = Array.isArray(payload?.jobs) ? payload.jobs : [];
  return raw.slice(0, 250).map((job: Record<string, unknown>) => ({
    source: "remotive",
    externalId: String(job.id ?? ""),
    title: String(job.title ?? "Open role"),
    company: job.company_name ? String(job.company_name) : null,
    location: job.candidate_required_location
      ? String(job.candidate_required_location)
      : "Remote",
    remoteFlag: true,
    applyUrl: String(job.url ?? job.job_url ?? ""),
    description: job.description ? String(job.description) : null,
    tags: Array.isArray(job.tags) ? job.tags.map(String) : [],
    postedAt: job.publication_date ? new Date(String(job.publication_date)) : null,
  }));
}

export async function upsertJobOpportunities(jobs: NormalizedJob[]): Promise<number> {
  if (jobs.length === 0) return 0;

  const batch = jobs.slice(0, MAX_ROWS_PER_RUN);
  for (const job of batch) {
    if (!job.externalId || !isUsableApplyUrl(job.applyUrl)) continue;
    await db
      .insert(jobOpportunities)
      .values({
        source: job.source,
        externalId: job.externalId,
        title: job.title,
        company: job.company,
        location: job.location,
        remoteFlag: job.remoteFlag,
        applyUrl: job.applyUrl,
        description: job.description,
        tags: job.tags,
        postedAt: job.postedAt,
      })
      .onConflictDoUpdate({
        target: [jobOpportunities.source, jobOpportunities.externalId],
        set: {
          title: job.title,
          company: job.company,
          location: job.location,
          remoteFlag: job.remoteFlag,
          applyUrl: job.applyUrl,
          description: job.description,
          tags: job.tags,
          postedAt: job.postedAt,
        },
      });
  }
  return batch.length;
}

export async function syncAllJobSources(): Promise<{
  ingested: number;
  sources: Record<string, number>;
  durationMs: number;
}> {
  const started = Date.now();
  const [arbeitnow, remotive] = await Promise.all([
    fetchArbeitnowJobs(),
    fetchRemotiveJobs(),
  ]);
  const counts = {
    arbeitnow: arbeitnow.length,
    remotive: remotive.length,
  };
  const ingested = await upsertJobOpportunities([...arbeitnow, ...remotive]);
  return {
    ingested,
    sources: counts,
    durationMs: Date.now() - started,
  };
}

export async function countJobOpportunities(): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobOpportunities);
  return Number(row?.count ?? 0);
}
