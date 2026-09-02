import { getApiUrl } from './api-config';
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
}): Promise<{ jobs: LiveJob[]; attribution: string; cached?: boolean; totalMatched?: number }> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set('q', params.q);
  if (params?.category) sp.set('category', params.category);
  if (params?.tag) sp.set('tag', params.tag);
  if (params?.location) sp.set('location', params.location);
  if (params?.remote) sp.set('remote', params.remote);
  if (params?.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  const res = await fetch(getApiUrl(`/api/jobs${qs ? `?${qs}` : ''}`), {
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load jobs');
  return data;
}

export async function fetchJobInsights(jobId: string): Promise<JobIntelligenceReport> {
  const res = await fetch(getApiUrl(`/api/jobs/${jobId}/insights`), {
    method: 'POST',
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || data.error || 'Insights failed');
  return data;
}

export async function requestTailoredCv(jobId: string): Promise<{ text?: string; cvTips?: string[] }> {
  const res = await fetch(getApiUrl(`/api/jobs/${jobId}/tailored-cv`), {
    method: 'POST',
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || data.error || 'Tailored CV failed');
  return data;
}

export async function applyToJob(jobId: string): Promise<{ message?: string; applyUrl?: string }> {
  const res = await fetch(getApiUrl(`/api/jobs/${jobId}/apply`), {
    method: 'POST',
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || data.error || 'Apply failed');
  return data;
}

export async function exportAccountData(): Promise<Record<string, unknown>> {
  const res = await fetch(getApiUrl('/api/account/export'), {
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Export failed');
  return data;
}

export async function deleteAccount(confirmation: string): Promise<void> {
  const res = await fetch(getApiUrl('/api/account/delete'), {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ confirmation }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Delete failed');
}
