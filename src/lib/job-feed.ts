export type RankableJob = {
  matchScore?: number | null;
  remote?: boolean | null;
  remoteFlag?: boolean | null;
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
