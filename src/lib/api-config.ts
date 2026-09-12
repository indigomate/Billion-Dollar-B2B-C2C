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

/** Dashboard pages hang forever if the API never answers — cap every HIDI fetch. */
export const API_FETCH_TIMEOUT_MS = 18000;

export async function hidiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const userSignal = init?.signal;
  if (userSignal?.aborted) {
    ctrl.abort();
  } else {
    userSignal?.addEventListener("abort", () => ctrl.abort(), { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), API_FETCH_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: ctrl.signal });
  } catch (err) {
    if (ctrl.signal.aborted && !userSignal?.aborted) {
      throw new Error("HIDI is taking too long to respond. Try again in a moment.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
