const base = process.env.SEO_BASE_URL || "http://127.0.0.1:3050";

const paths = [
  "/",
  "/blueprints",
  "/blueprints/software-engineer-amazon",
  "/blog",
  "/blog/mock-interview-practice-online",
  "/pricing",
  "/waitlist",
  "/login",
];

for (const p of paths) {
  const res = await fetch(base + p);
  const html = await res.text();
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1] ?? "NONE";
  const robots = html.match(/name="robots"[^>]*content="([^"]+)"/i)?.[1] ?? "NONE";
  const canonical = html.match(/rel="canonical"[^>]*href="([^"]+)"/i)?.[1] ?? "NONE";
  console.log([p, res.status, title, robots.slice(0, 28), canonical].join(" | "));
}
