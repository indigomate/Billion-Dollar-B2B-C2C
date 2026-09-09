/* HIDI offline shell — cache static assets; network-first for navigations */
const CACHE = "hidi-shell-v6";
const PRECACHE = [
  "/",
  "/index.html",
  "/favicon.ico",
  "/favicon.svg",
  "/favicon-16x16.png",
  "/favicon-32x32.png",
  "/favicon-48x48.png",
  "/favicon-96x96.png",
  "/apple-touch-icon.png",
  "/android-chrome-192x192.png",
  "/android-chrome-512x512.png",
  "/site.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fallbackResponse() {
  return caches.match("/index.html").then((cached) => {
    if (cached) return cached;
    return new Response("<!doctype html><title>HIDI</title><p>Offline</p>", {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  });
}

function asResponse(value) {
  if (value instanceof Response) return value;
  return fallbackResponse();
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api")) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put("/index.html", copy)).catch(() => {});
          }
          return asResponse(res);
        })
        .catch(() => fallbackResponse())
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return asResponse(res);
        })
        .catch(() => (cached instanceof Response ? cached : fallbackResponse()));
      return cached instanceof Response ? cached : network;
    })
  );
});
