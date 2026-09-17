import { getApiUrl, hidiFetch } from "../api-config";
import { requireBearerHeaders } from "../auth-token";
import type { TailoredCvDocument } from "../placement/types";
import { CV_ACCEPTED_EXTENSIONS, CV_MAX_FILE_BYTES, type CvExportFormat, type CvHealth, type CvVersion, type MasterCv } from "./types";

async function json<T>(res: Response, fallback: string): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown> & T;
  if (!res.ok) throw new Error(String(data.error || data.message || fallback));
  return data;
}

export async function fetchMasterCv(): Promise<{ master: MasterCv | null; versionsCount: number }> {
  const res = await hidiFetch(getApiUrl("/api/cv"), { headers: await requireBearerHeaders() });
  return json(res, "Failed to load your CV");
}

export function isAcceptedCvFile(file: File): string | null {
  const name = file.name.toLowerCase();
  if (!CV_ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext))) {
    return name.endsWith(".doc")
      ? "Legacy .doc files are not supported — save as .docx or PDF first."
      : "Upload a PDF, Word (.docx), .txt or .md file.";
  }
  if (file.size > CV_MAX_FILE_BYTES) return "That file is over 8 MB. Export a smaller PDF.";
  return null;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the file"));
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.includes(",") ? result.slice(result.indexOf(",") + 1) : result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadMasterCv(file: File): Promise<MasterCv> {
  const rejection = isAcceptedCvFile(file);
  if (rejection) throw new Error(rejection);
  const contentBase64 = await fileToBase64(file);
  const res = await hidiFetch(getApiUrl("/api/cv/upload"), {
    method: "POST",
    headers: await requireBearerHeaders(),
    body: JSON.stringify({ fileName: file.name, mimeType: file.type, contentBase64 }),
  });
  const data = await json<{ master: MasterCv }>(res, "Failed to read your CV");
  return data.master;
}

export async function pasteMasterCv(text: string): Promise<MasterCv> {
  const res = await hidiFetch(getApiUrl("/api/cv/text"), {
    method: "POST",
    headers: await requireBearerHeaders(),
    body: JSON.stringify({ text }),
  });
  const data = await json<{ master: MasterCv }>(res, "Failed to read your CV");
  return data.master;
}

export async function saveMasterCvDocument(document: TailoredCvDocument): Promise<MasterCv> {
  const res = await hidiFetch(getApiUrl("/api/cv"), {
    method: "PUT",
    headers: await requireBearerHeaders(),
    body: JSON.stringify({ document }),
  });
  const data = await json<{ master: MasterCv }>(res, "Failed to save your CV");
  return data.master;
}

export async function refreshCvHealth(): Promise<CvHealth | null> {
  const res = await hidiFetch(getApiUrl("/api/cv/health"), { headers: await requireBearerHeaders() });
  const data = await json<{ health: CvHealth | null }>(res, "Failed to score your CV");
  return data.health;
}

export async function fetchCvVersions(): Promise<CvVersion[]> {
  const res = await hidiFetch(getApiUrl("/api/cv/versions"), { headers: await requireBearerHeaders() });
  const data = await json<{ versions: CvVersion[] }>(res, "Failed to list tailored CVs");
  return data.versions;
}

/** Streams the export through fetch (auth header) and triggers a browser download. */
export async function downloadCvExport(format: CvExportFormat, cvId?: string): Promise<void> {
  const params = new URLSearchParams({ format });
  if (cvId) params.set("cvId", cvId);
  const res = await hidiFetch(getApiUrl(`/api/cv/export?${params.toString()}`), {
    headers: await requireBearerHeaders(),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || "Export failed");
  }
  const disposition = res.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="([^"]+)"/);
  const fileName = match?.[1] || `cv.${format}`;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
