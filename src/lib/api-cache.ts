/** In-memory GET cache + in-flight dedupe for dashboard reads. */

export const GET_CACHE_TTL_MS = 25_000;

export type PackedResponse = {
  status: number;
  body: string;
  contentType: string;
};

type CacheEntry = {
  at: number;
  packed: PackedResponse;
};

const memory = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<PackedResponse>>();

export function apiCacheKey(url: string, authorization: string): string {
  const tokenHint = authorization ? authorization.slice(-12) : "";
  return `${tokenHint}:${url}`;
}

export function readApiCache(key: string, now = Date.now()): PackedResponse | null {
  const hit = memory.get(key);
  if (!hit) return null;
  if (now - hit.at >= GET_CACHE_TTL_MS) {
    memory.delete(key);
    return null;
  }
  return hit.packed;
}

export function writeApiCache(key: string, packed: PackedResponse, now = Date.now()): void {
  memory.set(key, { at: now, packed });
}

export function packedToResponse(packed: PackedResponse): Response {
  return new Response(packed.body, {
    status: packed.status,
    headers: { "content-type": packed.contentType || "application/json" },
  });
}

export async function packResponse(res: Response): Promise<PackedResponse> {
  return {
    status: res.status,
    body: await res.text(),
    contentType: res.headers.get("content-type") || "application/json",
  };
}

export function invalidateApiCache(): void {
  memory.clear();
  inflight.clear();
}

export function getInflight(key: string): Promise<PackedResponse> | undefined {
  return inflight.get(key);
}

export function setInflight(key: string, pending: Promise<PackedResponse>): void {
  inflight.set(key, pending);
}

export function clearInflight(key: string): void {
  inflight.delete(key);
}

export function headerValue(headers: HeadersInit | undefined, name: string): string {
  if (!headers) return "";
  if (headers instanceof Headers) return headers.get(name) || "";
  if (Array.isArray(headers)) {
    const row = headers.find(([key]) => key.toLowerCase() === name.toLowerCase());
    return row?.[1] || "";
  }
  const found = Object.entries(headers).find(([key]) => key.toLowerCase() === name.toLowerCase());
  return found?.[1] ? String(found[1]) : "";
}

export function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

export function hasNoStore(init?: RequestInit): boolean {
  const value = headerValue(init?.headers, "cache-control").toLowerCase();
  return value.includes("no-store") || value.includes("no-cache");
}
