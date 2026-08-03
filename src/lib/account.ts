import { getApiUrl } from './api-config';
import { requireBearerHeaders } from './auth-token';

export interface LiveJob {
  id: string;
  title: string;
  company: string;
  location: string;
  salary: string;
  url: string;
  category: string;
  tags: string[];
  publishedAt: string;
  remote: boolean;
  source: string;
  matchedBlueprintId?: string | null;
  matchedBlueprintTitle?: string | null;
  matchScore?: number;
}

async function authHeaders(): Promise<HeadersInit> {
  return requireBearerHeaders();
}

export async function fetchLiveJobs(params?: {
  q?: string;
  category?: string;
  limit?: number;
}): Promise<{ jobs: LiveJob[]; attribution: string; cached: boolean }> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set('q', params.q);
  if (params?.category) sp.set('category', params.category);
  if (params?.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  const res = await fetch(getApiUrl(`/api/jobs${qs ? `?${qs}` : ''}`), {
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load jobs');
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
