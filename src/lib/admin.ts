/**
 * Shared admin email allowlist helpers.
 * Server: ADMIN_EMAILS / VITE_ADMIN_EMAILS from process.env
 * Client: VITE_ADMIN_EMAILS injected at build time via Vite define
 */
const FALLBACK_ADMINS = "judymissi@gmail.com,tjsgamerspro1@gmail.com";

function isProductionBuild(): boolean {
  return typeof process !== "undefined" && process.env?.NODE_ENV === "production";
}

export function getAdminEmails(): string[] {
  const raw =
    (typeof process !== "undefined" &&
      (process.env?.ADMIN_EMAILS || process.env?.VITE_ADMIN_EMAILS)) ||
    (isProductionBuild() ? "" : FALLBACK_ADMINS);

  return String(raw)
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}
