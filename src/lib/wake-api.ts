import { getApiUrl } from "./api-config";

/** Fire-and-forget ping so Render is waking while Firebase auth still settles. */
export function wakeApi(): void {
  if (typeof fetch === "undefined") return;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  void fetch(getApiUrl("/api/ready"), {
    method: "GET",
    cache: "no-store",
    keepalive: true,
    signal: ctrl.signal,
  })
    .catch(() => undefined)
    .finally(() => clearTimeout(timer));
}
