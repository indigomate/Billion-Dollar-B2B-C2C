/**
 * Shared admin email allowlist helpers.
 * Server: ADMIN_EMAILS / VITE_ADMIN_EMAILS from process.env
 * Client: pass VITE_ADMIN_EMAILS at build time via define, or fallback list
 */
const FALLBACK_ADMINS = "judymissi@gmail.com,tjsgamerspro1@gmail.com";

export function getAdminEmails(): string[] {
  const fromProcess =
    (typeof process !== "undefined" &&
      (process.env?.ADMIN_EMAILS || process.env?.VITE_ADMIN_EMAILS)) ||
    "";

  // Browser builds: Vite replaces this string literal when present in source of client modules.
  // Keep a soft fallback so local/dev still works without env.
  const raw = String(fromProcess || FALLBACK_ADMINS);

  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}
