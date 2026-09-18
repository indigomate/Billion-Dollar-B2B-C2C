const HTML_NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeHtmlEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]*);/gi, (entity, body: string) => {
    if (body[0] === "#") {
      const hex = body[1] === "x" || body[1] === "X";
      const code = Number.parseInt(hex ? body.slice(2) : body.slice(1), hex ? 16 : 10);
      if (!Number.isFinite(code) || code <= 0) return " ";
      try {
        return String.fromCodePoint(code);
      } catch {
        return " ";
      }
    }
    return HTML_NAMED_ENTITIES[body.toLowerCase()] ?? entity;
  });
}

/** Job boards store HTML or double-encoded entities. Emails and cards need readable English. */
export function plainJobText(text: string | null | undefined): string {
  let value = String(text || "");
  for (let i = 0; i < 3; i += 1) {
    const decoded = decodeHtmlEntities(value);
    if (decoded === value) break;
    value = decoded;
  }
  value = value.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ");
  value = value.replace(/<br\s*\/?>/gi, "\n");
  value = value.replace(/<\/(p|div|h[1-6]|li|tr|ul|ol)>/gi, "\n");
  value = value.replace(/<[^>]+>/g, " ");
  value = decodeHtmlEntities(value);
  return value.replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim();
}

export function jobCardDescription(text: string | null | undefined, max = 280): string {
  const raw = plainJobText(text);
  if (raw.length <= max) return raw;
  return `${raw.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

export type RankableJob = {
  matchScore?: number | null;
  remote?: boolean | null;
  remoteFlag?: boolean | null;
};

export type DedupeableJob = {
  title?: string | null;
  company?: string | null;
};

export function isRemoteJob(job: RankableJob): boolean {
  return Boolean(job.remote ?? job.remoteFlag);
}

/** Higher match first, then remote listings, so corridor-relevant jobs surface above generic recency. */
export function compareJobsByMatch(a: RankableJob, b: RankableJob): number {
  const matchDelta = (b.matchScore ?? -1) - (a.matchScore ?? -1);
  if (matchDelta !== 0) return matchDelta;
  const aRemote = isRemoteJob(a);
  const bRemote = isRemoteJob(b);
  if (aRemote !== bRemote) return aRemote ? -1 : 1;
  return 0;
}

export function sortJobsByMatch<T extends RankableJob>(jobs: T[]): T[] {
  return [...jobs].sort(compareJobsByMatch);
}

function normalizeJobLabel(value: string | null | undefined): string {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Same role at the same company, even when boards clone it per city or source. */
export function jobDedupeKey(job: DedupeableJob): string {
  const title = normalizeJobLabel(job.title);
  const company = normalizeJobLabel(job.company);
  return `${title}|${company}`;
}

/** Keep the first of each title+company pair. Sort before calling so the winner is the best match. */
export function dedupeJobsForFeed<T extends DedupeableJob>(jobs: T[]): T[] {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const job of jobs) {
    const key = jobDedupeKey(job);
    if (!key || key === "|") {
      unique.push(job);
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(job);
  }
  return unique;
}
