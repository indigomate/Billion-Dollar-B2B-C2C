/**
 * Shared admin email allowlist helpers.
 * Server: ADMIN_EMAILS from process.env
 * Client: VITE_ADMIN_EMAILS via import.meta.env (Vite build)
 * Falls back to built-in ops emails when env is unset (password still verified server-side).
 */
const FALLBACK_ADMINS = "judymissi@gmail.com,tjsgamerspro1@gmail.com";

function adminEmailsRaw(): string {
  if (typeof process !== "undefined") {
    const fromProcess = process.env?.ADMIN_EMAILS || process.env?.VITE_ADMIN_EMAILS;
    if (fromProcess) return String(fromProcess);
  }
  if (typeof import.meta !== "undefined" && import.meta.env?.VITE_ADMIN_EMAILS) {
    return String(import.meta.env.VITE_ADMIN_EMAILS);
  }
  return FALLBACK_ADMINS;
}

export function getAdminEmails(): string[] {
  return adminEmailsRaw()
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}
