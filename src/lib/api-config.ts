/**
 * Frontend API base URL.
 * Set VITE_API_URL at build time (Vercel) to the Render API, e.g. https://hidi-api.onrender.com
 * Empty string = same-origin (only valid when API and SPA share a host).
 */

export const API_BASE_URL = String(
  (import.meta as any).env?.VITE_API_URL || ""
).replace(/\/$/, "");

/**
 * Returns the fully qualified URL for a given API endpoint path.
 */
export function getApiUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  if (!API_BASE_URL) {
    return cleanPath;
  }
  return `${API_BASE_URL}${cleanPath}`;
}
