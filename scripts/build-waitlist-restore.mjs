import fs from "fs";

const wl = JSON.parse(fs.readFileSync("scripts/waitlist-firestore-export.json", "utf8"));
const extra = JSON.parse(fs.readFileSync("scripts/waitlist-email-logs-extra.json", "utf8"));

const all = [...wl];
for (const e of extra) {
  if (!all.some((x) => x.email === e.email)) {
    all.push({
      email: e.email,
      full_name: e.full_name,
      role: e.role || "seeker",
      target_role: e.target_role,
      target_company: e.target_company,
      created_at: e.created_at || new Date().toISOString(),
    });
  }
}

function esc(v) {
  if (v == null || v === "") return "NULL";
  return "'" + String(v).replace(/'/g, "''") + "'";
}

const statements = all.map((e) => {
  const created = e.created_at ? `${esc(e.created_at)}::timestamptz` : "now()";
  return `INSERT INTO waitlist (email, full_name, role, target_role, target_company, status, created_at)
VALUES (${esc(e.email)}, ${esc(e.full_name)}, ${esc(e.role || "seeker")}, ${esc(e.target_role)}, ${esc(e.target_company)}, 'pending', ${created})
ON CONFLICT (email) DO UPDATE SET
  full_name = COALESCE(EXCLUDED.full_name, waitlist.full_name),
  role = COALESCE(EXCLUDED.role, waitlist.role),
  target_role = COALESCE(EXCLUDED.target_role, waitlist.target_role),
  target_company = COALESCE(EXCLUDED.target_company, waitlist.target_company);`;
});

fs.writeFileSync(
  "scripts/waitlist-restore.sql.json",
  JSON.stringify({ count: all.length, emails: all.map((e) => e.email), statements }, null, 2)
);
console.log("ready", all.length);
