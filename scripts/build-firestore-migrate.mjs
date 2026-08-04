import fs from "fs";

const users = JSON.parse(fs.readFileSync("scripts/firestore-users-export.json", "utf8"));
const logs = JSON.parse(fs.readFileSync("scripts/firestore-email-logs-export.json", "utf8"));

function esc(v) {
  if (v == null || v === "") return "NULL";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "object") {
    return "'" + JSON.stringify(v).replace(/'/g, "''") + "'::jsonb";
  }
  return "'" + String(v).replace(/'/g, "''") + "'";
}

// Real Firebase Auth users only (skip mock docs)
const real = users.filter((u) => u.id === u.uid || (u.uid && !String(u.id).startsWith("mock_") && !String(u.id).startsWith("admin_")));
// Prefer docs keyed by Firebase uid
const byUid = new Map();
for (const u of users) {
  const uid = u.uid || u.id;
  if (!uid || String(uid).startsWith("mock_")) continue;
  if (String(uid).startsWith("admin_")) continue;
  byUid.set(uid, u);
}

const stmts = [];

// Free admin placeholder emails so real Firebase profiles can own them
stmts.push(`UPDATE profiles SET email = 'admin_judy@hidijobs.internal' WHERE id = 'admin_judy' AND email = 'judymissi@gmail.com'`);
stmts.push(`UPDATE profiles SET email = 'admin_tj@hidijobs.internal' WHERE id = 'admin_tj' AND email = 'tjsgamerspro1@gmail.com'`);

for (const [uid, u] of byUid) {
  const email = String(u.email || "").trim().toLowerCase();
  if (!email) continue;
  const fullName = u.fullName || u.onboardingData?.fullName || email.split("@")[0];
  const role = u.accountType || u.role || "seeker";
  const company = u.currentCompany || u.company || u.onboardingData?.employer || null;
  const onboarding = {
    ...(u.onboardingData || {}),
    skills: u.skills || u.onboardingData?.skills || undefined,
    bio: u.bio || u.onboardingData?.bio || undefined,
    location: u.location || u.onboardingData?.location || undefined,
    socials: u.socials || undefined,
    calendly: u.calendly || undefined,
  };
  const created = u.created_at || null;

  stmts.push(`INSERT INTO profiles (
    id, email, full_name, account_type, current_company,
    is_first_time_onboarding, onboarding_data, created_at, updated_at
  ) VALUES (
    ${esc(uid)}, ${esc(email)}, ${esc(fullName)}, ${esc(role)}, ${esc(company)},
    ${esc(Boolean(u.isFirstTimeOnboarding))}, ${esc(onboarding)},
    ${created ? esc(created) + "::timestamptz" : "now()"}, now()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    account_type = COALESCE(EXCLUDED.account_type, profiles.account_type),
    current_company = COALESCE(EXCLUDED.current_company, profiles.current_company),
    is_first_time_onboarding = EXCLUDED.is_first_time_onboarding,
    onboarding_data = COALESCE(EXCLUDED.onboarding_data, profiles.onboarding_data),
    updated_at = now()`);
}

// Mark waitlist invited where priority invite was attempted
const invitedEmails = [
  ...new Set(
    logs
      .filter((l) => l.type === "priority_invite" && l.email)
      .map((l) => String(l.email).toLowerCase())
  ),
];
for (const email of invitedEmails) {
  stmts.push(
    `UPDATE waitlist SET status = 'invited', invited_at = COALESCE(invited_at, now()) WHERE lower(email) = ${esc(email)} AND status = 'pending'`
  );
}

// Email logs archive table
stmts.push(`CREATE TABLE IF NOT EXISTS email_logs (
  id text PRIMARY KEY,
  email text NOT NULL,
  full_name text,
  type text,
  status text,
  subject text,
  invited_by text,
  sent_at timestamptz,
  created_at timestamptz DEFAULT now()
)`);

for (const l of logs) {
  const id = l.id || `EML-${Math.random().toString(36).slice(2, 10)}`;
  const sent = l.sentAt ? `${esc(l.sentAt)}::timestamptz` : "NULL";
  stmts.push(`INSERT INTO email_logs (id, email, full_name, type, status, subject, invited_by, sent_at)
VALUES (${esc(id)}, ${esc(String(l.email || "").toLowerCase())}, ${esc(l.fullName)}, ${esc(l.type)}, ${esc(l.status)}, ${esc(l.subject)}, ${esc(l.invited_by)}, ${sent})
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  subject = COALESCE(EXCLUDED.subject, email_logs.subject)`);
}

fs.writeFileSync(
  "scripts/firestore-to-neon-stmts.json",
  JSON.stringify({ count: stmts.length, uids: [...byUid.keys()], invitedEmails, statements: stmts }, null, 2)
);
console.log("stmts", stmts.length, "profiles", byUid.size, "invited", invitedEmails);
