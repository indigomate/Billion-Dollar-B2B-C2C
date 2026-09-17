import { getApiUrl, hidiFetch } from './api-config';
import { requireBearerHeaders } from './auth-token';

export interface LiveJob {
  id: string;
  title: string;
  company: string;
  location: string;
  salary?: string;
  url: string;
  category?: string;
  tags: string[];
  publishedAt: string;
  remote: boolean;
  source: string;
  matchScore?: number;
  occupationFamily?: string | null;
  hasReport?: boolean;
  hasCv?: boolean;
  applicationStatus?: string | null;
  matchedBlueprintId?: string | null;
  matchedBlueprintTitle?: string | null;
}

export interface JobIntelligenceReport {
  matchScore: number;
  insights: string[];
  gaps: string[];
  cvTips: string[];
  proExempt?: boolean;
}

export class TokenPaywallError extends Error {
  tokenCost: number;
  unlockUrl: string;
  spendable: number;
  constructor(data: { message?: string; tokenCost?: number; unlockUrl?: string; spendable?: number }) {
    super(data.message || "This action needs more tokens this period.");
    this.name = "TokenPaywallError";
    this.tokenCost = Number(data.tokenCost || 0);
    this.unlockUrl = data.unlockUrl || "/dashboard/wallet";
    this.spendable = Number(data.spendable || 0);
  }
}

async function throwIfPaywall(res: Response, data: Record<string, unknown>, fallback: string): Promise<void> {
  if (res.ok) return;
  if (res.status === 402) {
    throw new TokenPaywallError({
      message: String(data.message || data.error || fallback),
      tokenCost: Number(data.tokenCost || 0),
      unlockUrl: String(data.unlockUrl || "/dashboard/wallet"),
      spendable: Number(data.spendable || 0),
    });
  }
  throw new Error(String(data.message || data.error || fallback));
}

export async function fetchPublicJobs(params?: {
  q?: string;
  location?: string;
  remote?: string;
  limit?: number;
}): Promise<{ jobs: LiveJob[]; attribution: string; totalMatched?: number }> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.location) sp.set("location", params.location);
  if (params?.remote) sp.set("remote", params.remote);
  if (params?.limit) sp.set("limit", String(params.limit));
  const qs = sp.toString();
  const res = await hidiFetch(getApiUrl(`/api/jobs/public${qs ? `?${qs}` : ""}`));
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to load jobs");
  return data;
}

async function authHeaders(): Promise<HeadersInit> {
  return requireBearerHeaders();
}

export async function fetchLiveJobs(params?: {
  q?: string;
  category?: string;
  tag?: string;
  location?: string;
  remote?: string;
  limit?: number;
  scope?: "all" | "qualified";
}): Promise<{ jobs: LiveJob[]; attribution: string; cached?: boolean; totalMatched?: number; scope?: string }> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set('q', params.q);
  if (params?.category) sp.set('category', params.category);
  if (params?.tag) sp.set('tag', params.tag);
  if (params?.location) sp.set('location', params.location);
  if (params?.remote) sp.set('remote', params.remote);
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.scope) sp.set('scope', params.scope);
  const qs = sp.toString();
  const res = await hidiFetch(getApiUrl(`/api/jobs${qs ? `?${qs}` : ''}`), {
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load jobs');
  return data;
}

export async function fetchLiveJob(jobId: string): Promise<LiveJob | null> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}`), { headers: await authHeaders() });
  if (res.status === 404) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load job');
  return (data.job as LiveJob) ?? null;
}

export async function fetchJobInsights(jobId: string): Promise<JobIntelligenceReport> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/insights`), {
    method: 'POST',
    headers: await authHeaders(),
  });
  const data = await res.json();
  await throwIfPaywall(res, data, 'Insights failed');
  return data;
}

export async function requestTailoredCv(jobId: string): Promise<{ text?: string; cvTips?: string[] }> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/tailored-cv`), {
    method: 'POST',
    headers: await authHeaders(),
  });
  const data = await res.json();
  await throwIfPaywall(res, data, 'Tailored CV failed');
  return data;
}

export async function applyToJob(jobId: string): Promise<{ message?: string; applyUrl?: string }> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/apply`), {
    method: 'POST',
    headers: await authHeaders(),
  });
  const data = await res.json();
  await throwIfPaywall(res, data, 'Apply failed');
  return data;
}

export async function exportAccountData(): Promise<Record<string, unknown>> {
  const res = await hidiFetch(getApiUrl('/api/account/export'), {
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Export failed');
  return data;
}

export async function deleteAccount(confirmation: string): Promise<void> {
  const res = await hidiFetch(getApiUrl('/api/account/delete'), {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ confirmation }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Delete failed');
}
