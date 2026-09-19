/**
 * API base URL. Empty string = same-origin (colocated Express + SPA).
 * Set VITE_API_URL when the API is a separate service (Phase 3 split).
 */

import {
  apiCacheKey,
  clearInflight,
  getInflight,
  hasNoStore,
  headerValue,
  invalidateApiCache,
  packedToResponse,
  packResponse,
  readApiCache,
  requestUrl,
  setInflight,
  writeApiCache,
} from "./api-cache";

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

/** Transient API states worth one quiet retry: rate-limited, or the host is waking from idle. */
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const RETRY_DELAY_MS = 1500;
const MAX_RETRY_AFTER_MS = 5000;

function isReadMethod(init?: RequestInit): boolean {
  const method = (init?.method || "GET").toUpperCase();
  return method === "GET" || method === "HEAD";
}

function retryDelayFor(res: Response): number {
  const header = Number(res.headers.get("retry-after"));
  if (Number.isFinite(header) && header > 0) return Math.min(header * 1000, MAX_RETRY_AFTER_MS);
  return RETRY_DELAY_MS;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function fetchWithTimeoutAndRetry(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const userSignal = init?.signal;
  if (userSignal?.aborted) {
    ctrl.abort();
  } else {
    userSignal?.addEventListener("abort", () => ctrl.abort(), { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), API_FETCH_TIMEOUT_MS);
  try {
    const first = await fetch(input, { ...init, signal: ctrl.signal });
    if (!RETRYABLE_STATUS.has(first.status) || !isReadMethod(init) || ctrl.signal.aborted) {
      return first;
    }
    await sleep(retryDelayFor(first));
    if (ctrl.signal.aborted) return first;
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

export { invalidateApiCache };

export async function hidiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const read = isReadMethod(init);
  if (read && !hasNoStore(init)) {
    const key = apiCacheKey(requestUrl(input), headerValue(init?.headers, "authorization"));
    const cached = readApiCache(key);
    if (cached) return packedToResponse(cached);
    const pending = getInflight(key);
    if (pending) return pending.then(packedToResponse);
    const run = (async () => {
      const res = await fetchWithTimeoutAndRetry(input, init);
      const packed = await packResponse(res);
      if (res.ok) writeApiCache(key, packed);
      return packed;
    })().finally(() => clearInflight(key));
    setInflight(key, run);
    return run.then(packedToResponse);
  }

  const res = await fetchWithTimeoutAndRetry(input, init);
  if (res.ok && !read) invalidateApiCache();
  return res;
}
