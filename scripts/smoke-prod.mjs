const base = "https://hidi-api.onrender.com";

(async () => {
  const out = [];
  const add = (n, ok, d) => out.push({ n, ok, d });

  const h = await fetch(base + "/api/health");
  add("health", h.ok, h.status);

  const a = await fetch(base + "/api/account/admin-login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "x@y.com", password: "bad" }),
  });
  add("admin_login_route", a.status === 401 || a.status === 400, a.status);

  const t = await fetch(base + "/api/wallet/topup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pack: "starter" }),
  });
  add("topup_unauth", t.status === 401, t.status);

  const p = await fetch(base + "/api/wallet/purchase", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  add("purchase_unauth", p.status === 401, p.status);

  const e = await fetch(base + "/api/marketplace/engagements?role=seeker");
  add("engagements_unauth", e.status === 401, e.status);

  const m = await fetch(base + "/api/jobs/match", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  add("match_unauth", m.status === 401, m.status);

  const icon = await fetch("https://hidijobs.com/apple-touch-icon.png");
  const buf = Buffer.from(await icon.arrayBuffer());
  add(
    "icon_png",
    icon.ok && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e,
    "len=" + buf.length + " hex=" + buf.slice(0, 4).toString("hex")
  );

  const sw = await fetch("https://hidijobs.com/sw.js");
  const swt = await sw.text();
  add(
    "sw_v4",
    sw.ok && swt.includes("hidi-shell-v4") && swt.includes("asResponse"),
    sw.status
  );

  const b = await fetch(base + "/api/marketplace/blueprints?limit=2");
  add("blueprints", b.ok, b.status);

  const bill = await fetch(base + "/api/billing/status");
  add("billing", bill.ok, bill.status);

  const wait = await fetch(base + "/api/waitlist/entries");
  add("waitlist_unauth", wait.status === 401 || wait.status === 403, wait.status);

  const payouts = await fetch(base + "/api/payouts/admin/pending");
  add("payouts_unauth", payouts.status === 401 || payouts.status === 403, payouts.status);

  console.log(JSON.stringify(out, null, 2));
  console.log("PASS", out.filter((x) => x.ok).length, "/", out.length);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
