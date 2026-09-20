import { db } from "../../db/index";
import { jobOpportunities } from "../../db/schema";
import { desc, eq, isNull, sql } from "drizzle-orm";
import { isUsableApplyUrl } from "../../lib/placement/apply-url";
import { classifyJobListing } from "../../lib/occupation-families";
import { parseJobPostedAt } from "../../lib/job-posted-at";
import { jobDedupeKey } from "../../lib/job-feed";
import { htmlToPlainText } from "../../lib/plain-text";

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

function asPlainDescription(value: unknown): string | null {
  if (value == null || value === "") return null;
  return htmlToPlainText(String(value)) || null;
}

export function jobMatchesLiveQuery(
  job: Pick<NormalizedJob, "title" | "company" | "location" | "tags" | "description">,
  q: string
): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const hay =
    `${job.title} ${job.company ?? ""} ${job.location ?? ""} ${(job.tags ?? []).join(" ")} ${htmlToPlainText(job.description).slice(0, 800)}`.toLowerCase();
  return needle.split(/\s+/).every((part) => hay.includes(part));
}

const MAX_ROWS_PER_RUN = 800;
const STALE_AFTER_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 12000;
const INGEST_UA = "HIDI-Jobs/1.0 (https://hidijobs.com)";
/** Avoid a COUNT(*) on every job-list request. Cron/upsert still invalidates. */
export const JOB_COUNT_CACHE_MS = 90_000;
/** Failed or empty ingest must not stampede the public job board. */
export const JOB_REFRESH_COOLDOWN_MS = 15 * 60 * 1000;

let syncInFlight: Promise<{
  ingested: number;
  sources: Record<string, number>;
  durationMs: number;
}> | null = null;
let cachedJobCount: { value: number; at: number } | null = null;
let lastRefreshAttemptAt = 0;

export function invalidateJobCountCache(): void {
  cachedJobCount = null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

async function fetchJson(url: string, headers?: Record<string, string>): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": INGEST_UA, ...(headers || {}) },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    console.error(`[INGEST] ${url} failed: ${res.status}`);
    return null;
  }
  return res.json();
}

export async function fetchArbeitnowJobs(opts?: { search?: string; limit?: number }): Promise<NormalizedJob[]> {
  const data = asRecord(await fetchJson("https://www.arbeitnow.com/api/job-board-api"));
  const rows = Array.isArray(data.data) ? data.data : [];
  const search = String(opts?.search || "").trim();
  const mapped = rows.map((raw) => {
    const job = asRecord(raw);
    return {
      source: "arbeitnow",
      externalId: String(job.slug ?? job.id ?? ""),
      title: String(job.title ?? "Open role"),
      company: job.company_name ? String(job.company_name) : null,
      location: job.location ? String(job.location) : null,
      remoteFlag: Boolean(job.remote),
      applyUrl: String(job.url ?? ""),
      description: asPlainDescription(job.description),
      tags: Array.isArray(job.tags) ? job.tags.map(String) : [],
      postedAt: parseJobPostedAt(job.created_at),
    } satisfies NormalizedJob;
  });
  const filtered = search
    ? mapped.filter((job) => jobMatchesLiveQuery(job, search))
    : mapped;
  return filtered.slice(0, opts?.limit ?? 250);
}

export function remotiveJobsUrl(opts?: { search?: string; limit?: number }): string {
  const params = new URLSearchParams();
  const search = String(opts?.search || "").trim();
  if (search) params.set("search", search);
  params.set("limit", String(Math.min(150, Math.max(20, opts?.limit ?? 100))));
  return `https://remotive.com/api/remote-jobs?${params.toString()}`;
}

export async function fetchRemotiveJobs(opts?: { search?: string; limit?: number }): Promise<NormalizedJob[]> {
  const cap = opts?.limit ?? 250;
  const payload = asRecord(await fetchJson(remotiveJobsUrl({ search: opts?.search, limit: cap })));
  const raw = Array.isArray(payload.jobs) ? payload.jobs : [];
  const mapped = raw.map((item) => {
    const job = asRecord(item);
    return {
      source: "remotive",
      externalId: String(job.id ?? ""),
      title: String(job.title ?? "Open role"),
      company: job.company_name ? String(job.company_name) : null,
      location: job.candidate_required_location ? String(job.candidate_required_location) : "Remote",
      remoteFlag: true,
      applyUrl: String(job.url ?? job.job_url ?? ""),
      description: asPlainDescription(job.description),
      tags: Array.isArray(job.tags) ? job.tags.map(String) : [],
      postedAt: parseJobPostedAt(job.publication_date),
    } satisfies NormalizedJob;
  });
  const search = String(opts?.search || "").trim();
  const filtered = search ? mapped.filter((job) => jobMatchesLiveQuery(job, search)) : mapped;
  return filtered.slice(0, cap);
}

export async function fetchJobicyJobs(): Promise<NormalizedJob[]> {
  const payload = asRecord(await fetchJson("https://jobicy.com/api/v2/remote-jobs"));
  const raw = Array.isArray(payload.jobs) ? payload.jobs : [];
  return raw.slice(0, 200).map((item) => {
    const job = asRecord(item);
    const industry = job.jobIndustry
      ? Array.isArray(job.jobIndustry)
        ? job.jobIndustry.map(String)
        : [String(job.jobIndustry)]
      : [];
    return {
      source: "jobicy",
      externalId: String(job.id ?? job.url ?? ""),
      title: String(job.jobTitle ?? job.title ?? "Open role"),
      company: job.companyName ? String(job.companyName) : null,
      location: job.jobGeo ? String(job.jobGeo) : "Remote",
      remoteFlag: true,
      applyUrl: String(job.url ?? job.applicationUrl ?? ""),
      description: asPlainDescription(job.jobExcerpt ?? job.jobDescription),
      tags: industry,
      postedAt: parseJobPostedAt(job.pubDate),
    };
  });
}

export async function fetchRemoteOkJobs(): Promise<NormalizedJob[]> {
  const payload = await fetchJson("https://remoteok.com/api");
  const raw = Array.isArray(payload) ? payload : [];
  return raw
    .slice(0, 220)
    .map((item) => asRecord(item))
    .filter((job) => Boolean(job.id || job.slug) && Boolean(job.position || job.title))
    .map((job) => ({
      source: "remoteok",
      externalId: String(job.id ?? job.slug ?? ""),
      title: String(job.position ?? job.title ?? "Open role"),
      company: job.company ? String(job.company) : null,
      location: job.location ? String(job.location) : "Remote",
      remoteFlag: true,
      applyUrl: String(job.apply_url ?? job.url ?? ""),
      description: asPlainDescription(job.description),
      tags: Array.isArray(job.tags) ? job.tags.map(String) : [],
      postedAt: parseJobPostedAt(job.date ?? job.epoch),
    }));
}

function adzunaCountryCodes(): string[] {
  const extra = String(process.env.ADZUNA_COUNTRY_CODES || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return extra.length ? extra.slice(0, 8) : ["gb", "us", "ca", "de", "nl", "au"];
}

export async function fetchAdzunaJobs(): Promise<NormalizedJob[]> {
  const appId = String(process.env.ADZUNA_APP_ID || "").trim();
  const appKey = String(process.env.ADZUNA_APP_KEY || "").trim();
  if (!appId || !appKey) return [];

  const queries = ["nurse", "teacher", "accountant", "software", "sales", "electrician"];
  const countries = adzunaCountryCodes();
  const collected: NormalizedJob[] = [];

  for (const country of countries) {
    for (const what of queries.slice(0, 3)) {
      const url =
        `https://api.adzuna.com/v1/api/jobs/${encodeURIComponent(country)}/search/1` +
        `?app_id=${encodeURIComponent(appId)}&app_key=${encodeURIComponent(appKey)}` +
        `&results_per_page=20&what=${encodeURIComponent(what)}&content-type=application/json`;
      const payload = asRecord(await fetchJson(url));
      const results = Array.isArray(payload.results) ? payload.results : [];
      for (const item of results) {
        const job = asRecord(item);
        const loc = asRecord(job.location);
        collected.push({
          source: "adzuna",
          externalId: String(job.id ?? ""),
          title: String(job.title ?? "Open role"),
          company: job.company && asRecord(job.company).display_name ? String(asRecord(job.company).display_name) : null,
          location: loc.display_name ? String(loc.display_name) : country.toUpperCase(),
          remoteFlag: String(job.title ?? "").toLowerCase().includes("remote"),
          applyUrl: String(job.redirect_url ?? job.url ?? ""),
          description: asPlainDescription(job.description),
          tags: [what],
          postedAt: parseJobPostedAt(job.created),
        });
      }
    }
  }
  return collected.slice(0, 250);
}

export async function upsertJobOpportunities(jobs: NormalizedJob[]): Promise<number> {
  if (jobs.length === 0) return 0;

  const batch = jobs.slice(0, MAX_ROWS_PER_RUN);
  let written = 0;
  const seenListings = new Set<string>();
  for (const job of batch) {
    if (!job.externalId || !isUsableApplyUrl(job.applyUrl)) continue;
    const listingKey = jobDedupeKey(job);
    if (listingKey && listingKey !== "|" && seenListings.has(listingKey)) continue;
    if (listingKey && listingKey !== "|") seenListings.add(listingKey);
    const description = asPlainDescription(job.description);
    const occupationFamily = classifyJobListing({
      title: job.title,
      description,
      tags: job.tags,
    });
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
        description,
        tags: job.tags,
        occupationFamily,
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
          description,
          tags: job.tags,
          occupationFamily,
          postedAt: job.postedAt,
        },
      });
    written += 1;
  }
  if (written > 0) invalidateJobCountCache();
  return written;
}

export async function syncAllJobSources(): Promise<{
  ingested: number;
  sources: Record<string, number>;
  durationMs: number;
}> {
  const started = Date.now();
  const [arbeitnow, remotive, jobicy, remoteok, adzuna] = await Promise.all([
    fetchArbeitnowJobs(),
    fetchRemotiveJobs(),
    fetchJobicyJobs(),
    fetchRemoteOkJobs(),
    fetchAdzunaJobs(),
  ]);
  const counts = {
    arbeitnow: arbeitnow.length,
    remotive: remotive.length,
    jobicy: jobicy.length,
    remoteok: remoteok.length,
    adzuna: adzuna.length,
  };
  const ingested = await upsertJobOpportunities([
    ...arbeitnow,
    ...remotive,
    ...jobicy,
    ...remoteok,
    ...adzuna,
  ]);
  return {
    ingested,
    sources: counts,
    durationMs: Date.now() - started,
  };
}

export async function countJobOpportunities(): Promise<number> {
  if (cachedJobCount && Date.now() - cachedJobCount.at < JOB_COUNT_CACHE_MS) {
    return cachedJobCount.value;
  }
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobOpportunities);
  const value = Number(row?.count ?? 0);
  cachedJobCount = { value, at: Date.now() };
  return value;
}

export async function newestJobPostedAt(): Promise<Date | null> {
  const [row] = await db
    .select({ postedAt: jobOpportunities.postedAt })
    .from(jobOpportunities)
    .orderBy(desc(jobOpportunities.postedAt))
    .limit(1);
  return row?.postedAt ?? null;
}

let backfillInFlight: Promise<number> | null = null;

export async function backfillOccupationFamilies(max = 250): Promise<number> {
  if (backfillInFlight) return backfillInFlight;
  backfillInFlight = (async () => {
    const rows = await db
      .select({
        id: jobOpportunities.id,
        title: jobOpportunities.title,
        description: jobOpportunities.description,
        tags: jobOpportunities.tags,
      })
      .from(jobOpportunities)
      .where(isNull(jobOpportunities.occupationFamily))
      .limit(max);
    let updated = 0;
    for (const job of rows) {
      const occupationFamily = classifyJobListing({
        title: job.title,
        description: job.description,
        tags: job.tags,
      });
      await db
        .update(jobOpportunities)
        .set({ occupationFamily })
        .where(eq(jobOpportunities.id, job.id));
      updated += 1;
    }
    return updated;
  })().finally(() => {
    backfillInFlight = null;
  });
  return backfillInFlight;
}

export async function maybeRefreshStaleJobs(): Promise<{
  ingested: number;
  sources: Record<string, number>;
  durationMs: number;
} | null> {
  if (syncInFlight) return syncInFlight;
  if (lastRefreshAttemptAt && Date.now() - lastRefreshAttemptAt < JOB_REFRESH_COOLDOWN_MS) {
    return null;
  }
  const count = await countJobOpportunities();
  const newest = await newestJobPostedAt();
  const stale = count === 0 || !newest || Date.now() - newest.getTime() > STALE_AFTER_MS;
  if (!stale) return null;
  lastRefreshAttemptAt = Date.now();
  syncInFlight = syncAllJobSources().finally(() => {
    syncInFlight = null;
  });
  return syncInFlight;
}
