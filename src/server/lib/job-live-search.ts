import { normalizeTrack } from "../../lib/route";
import {
  fetchArbeitnowJobs,
  fetchRemotiveJobs,
  jobMatchesLiveQuery,
  upsertJobOpportunities,
  type NormalizedJob,
} from "./job-ingestion";

export const LIVE_SEARCH_TTL_MS = 8 * 60 * 1000;
export const LIVE_SEARCH_WAIT_MS = 6000;
const LIVE_SEARCH_MAX_UPSERT = 80;

const lastSuccessAt = new Map<string, number>();
const inFlight = new Map<string, Promise<number>>();

export function liveSearchCacheKey(q: string, tag: string, industryTrack = ""): string {
  return `${q.trim().toLowerCase()}|${tag.trim().toLowerCase()}|${normalizeTrack(industryTrack)}`;
}

/** Remotive search string when the seeker has not typed a query yet. */
export function remotiveQueryForTrack(track: string | null | undefined): string {
  const id = normalizeTrack(track);
  switch (id) {
    case "it":
      return "software";
    case "healthcare":
      return "nurse";
    case "finance":
      return "accountant";
    case "engineering":
      return "engineer";
    case "education":
      return "teacher";
    case "trades":
      return "electrician";
    case "hospitality":
      return "chef";
    case "logistics":
      return "logistics";
    case "other":
      return "";
    case "":
      return "";
    default: {
      const exhaustive: never = id;
      return exhaustive;
    }
  }
}

export function typedLiveSearchTerm(opts: { q?: string; tag?: string }): string {
  const q = String(opts.q || "").trim();
  if (q) return q;
  return String(opts.tag || "").trim();
}

function liveRemotiveSearch(opts: { q?: string; tag?: string; industryTrack?: string }): string {
  return typedLiveSearchTerm(opts) || remotiveQueryForTrack(opts.industryTrack);
}

/**
 * Pull Arbeitnow + Remotive for this search, upsert into Neon, then the list
 * handler reads the seeker's industry / presence lane from the table.
 * Coalesces in-flight work and skips a key for LIVE_SEARCH_TTL_MS.
 */
export async function refreshLiveSearchJobs(opts: {
  q?: string;
  tag?: string;
  industryTrack?: string;
}): Promise<{ ingested: number; cached: boolean }> {
  const key = liveSearchCacheKey(opts.q || "", opts.tag || "", opts.industryTrack || "");
  const last = lastSuccessAt.get(key);
  if (last && Date.now() - last < LIVE_SEARCH_TTL_MS) {
    return { ingested: 0, cached: true };
  }
  const pending = inFlight.get(key);
  if (pending) {
    return { ingested: await pending, cached: true };
  }

  const run = (async () => {
    const typed = typedLiveSearchTerm(opts);
    const remotiveSearch = liveRemotiveSearch(opts);
    const [arbeitnow, remotive] = await Promise.all([
      fetchArbeitnowJobs({ search: typed, limit: 120 }),
      fetchRemotiveJobs({ search: remotiveSearch || undefined, limit: 100 }),
    ]);
    let rows: NormalizedJob[] = [...arbeitnow, ...remotive];
    if (typed) rows = rows.filter((job) => jobMatchesLiveQuery(job, typed));
    const ingested = await upsertJobOpportunities(rows.slice(0, LIVE_SEARCH_MAX_UPSERT));
    lastSuccessAt.set(key, Date.now());
    return ingested;
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, run);
  try {
    return { ingested: await run, cached: false };
  } catch (err) {
    console.warn("[JOBS] live Arbeitnow/Remotive pull failed", err);
    return { ingested: 0, cached: false };
  }
}

/** Wait briefly so the current search can include fresh rows; upsert may continue after. */
export async function maybeRefreshLiveSearchJobs(
  opts: { q?: string; tag?: string; industryTrack?: string },
  waitMs = LIVE_SEARCH_WAIT_MS
): Promise<void> {
  await Promise.race([
    refreshLiveSearchJobs(opts),
    new Promise<void>((resolve) => {
      setTimeout(resolve, waitMs);
    }),
  ]);
}

export function resetLiveSearchCacheForTests(): void {
  lastSuccessAt.clear();
  inFlight.clear();
}
