import { getApiUrl, hidiFetch } from "../api-config";
import { requireBearerHeaders } from "../auth-token";
import { TokenPaywallError } from "../account";
import type {
  ApplyKit,
  ApplicationStatus,
  CvVault,
  JobApplicationRecord,
  ParsedCv,
  SavedJobCv,
  SavedJobReport,
  TailoredCvDocument,
} from "./types";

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

async function authHeaders(): Promise<HeadersInit> {
  return requireBearerHeaders();
}

export async function fetchSavedReport(jobId: string): Promise<SavedJobReport | null> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/insights`), {
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(String(data.error || "Failed to load report"));
  return (data.report as SavedJobReport | null) ?? null;
}

export async function generateDeepReport(jobId: string): Promise<SavedJobReport & { reused?: boolean }> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/insights`), {
    method: "POST",
    headers: await authHeaders(),
  });
  const data = await res.json();
  await throwIfPaywall(res, data, "Deep report failed");
  if (!data.report) throw new Error("Deep report failed");
  return data.report as SavedJobReport & { reused?: boolean };
}

export async function fetchJobCv(
  jobId: string
): Promise<{ cv: SavedJobCv | null; vault: CvVault | null; report: SavedJobReport | null }> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/cv`), {
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(String(data.error || "Failed to load CV"));
  return data;
}

export async function parseJobCv(jobId: string, sourceText: string): Promise<{ parsed: ParsedCv; vault: CvVault }> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/cv/parse`), {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ sourceText }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(String(data.error || "Could not scan CV"));
  return data;
}

export async function generateJobCv(
  jobId: string,
  sourceText?: string
): Promise<{ cv: SavedJobCv; reused?: boolean; report?: SavedJobReport | null; reportReused?: boolean; tokenCost?: number }> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/cv/generate`), {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(sourceText ? { sourceText } : {}),
  });
  const data = await res.json();
  await throwIfPaywall(res, data, "Tailored CV failed");
  return data;
}

export async function saveJobCv(jobId: string, document: TailoredCvDocument): Promise<SavedJobCv> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/cv`), {
    method: "PUT",
    headers: await authHeaders(),
    body: JSON.stringify({ document }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(String(data.error || "Failed to save CV"));
  return data.cv;
}

export async function fetchApplyKit(jobId: string): Promise<ApplyKit> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/apply-kit`), {
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(String(data.error || "Failed to load apply kit"));
  return data.kit;
}

export async function confirmJobApply(jobId: string): Promise<{
  application: JobApplicationRecord;
  applyUrl?: string;
  message?: string;
  reused?: boolean;
}> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/apply`), {
    method: "POST",
    headers: await authHeaders(),
  });
  const data = await res.json();
  await throwIfPaywall(res, data, "Apply failed");
  return data;
}

export async function fetchJobApplications(): Promise<JobApplicationRecord[]> {
  const res = await hidiFetch(getApiUrl("/api/jobs/applications"), {
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(String(data.error || "Failed to load applications"));
  return data.applications || [];
}

export async function updateJobApplicationStatus(
  applicationId: string,
  status: ApplicationStatus
): Promise<JobApplicationRecord> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/applications/${applicationId}`), {
    method: "PATCH",
    headers: await authHeaders(),
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(String(data.error || "Failed to update status"));
  return data.application;
}

export async function saveLiveJob(jobId: string): Promise<{ application: JobApplicationRecord; created: boolean }> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/save`), {
    method: "POST",
    headers: await authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(String(data.error || "Failed to save job"));
  return data;
}

export async function requestApplicationPackage(jobId: string): Promise<{
  coverLetter: string;
  cv?: SavedJobCv | null;
  reused?: boolean;
}> {
  const res = await hidiFetch(getApiUrl(`/api/jobs/${jobId}/application-package`), {
    method: "POST",
    headers: await authHeaders(),
  });
  const data = await res.json();
  await throwIfPaywall(res, data, "Application package failed");
  return data;
}
