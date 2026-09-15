/**
 * QA accounts that never hit the token paywall.
 * Server: UNLIMITED_TOKEN_EMAILS (comma-separated). Falls back to the built-in
 * ops testers when unset. Only affects job-tool tokens — blueprint unlocks and
 * Insider Sessions still follow the plan allotment.
 */
const FALLBACK_UNLIMITED = "judymissi@gmail.com,indianamisi@gmail.com";

export function getUnlimitedTokenEmails(raw = process.env.UNLIMITED_TOKEN_EMAILS): string[] {
  return String(raw || FALLBACK_UNLIMITED)
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isUnlimitedTokenEmail(email?: string | null, raw?: string): boolean {
  if (!email) return false;
  return getUnlimitedTokenEmails(raw).includes(email.trim().toLowerCase());
}
