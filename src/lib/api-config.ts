/**
 * API base URL. Empty string = same-origin (colocated Express + SPA).
 * Set VITE_API_URL when the API is a separate service (Phase 3 split).
 */

const envUrl = (import.meta as any).env?.VITE_API_URL as string | undefined;

export const API_BASE_URL =
  envUrl && String(envUrl).trim().length > 0
    ? String(envUrl).replace(/\/$/, "")
    : "";

/**
 * Returns the fully qualified URL for a given API endpoint path.
 */
export function getApiUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  if (!API_BASE_URL) return cleanPath;
  return `${API_BASE_URL}${cleanPath}`;
}
