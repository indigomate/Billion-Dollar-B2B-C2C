/**
 * Shared admin allowlist.
 * - Server: ADMIN_EMAILS
 * - Client: VITE_ADMIN_EMAILS
 * Fail closed when unset.
 */
function readAdminEnv(): string {
  try {
    if (typeof process !== "undefined" && process.env?.ADMIN_EMAILS) {
      return process.env.ADMIN_EMAILS;
    }
  } catch {
    // ignore
  }
  try {
    if (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_ADMIN_EMAILS) {
      return (import.meta as any).env.VITE_ADMIN_EMAILS;
    }
  } catch {
    // ignore
  }
  return "";
}

export function getAdminEmails(): string[] {
  return String(readAdminEnv() || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const list = getAdminEmails();
  if (list.length === 0) return false;
  return list.includes(email.trim().toLowerCase());
}
