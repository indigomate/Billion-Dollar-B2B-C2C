/** Shown when account delete fails for any server/DB reason. Never include SQL or UIDs. */
export const ACCOUNT_DELETE_FAILED_MESSAGE =
  "We could not delete your account. Please try again. If it keeps failing, contact support.";

const LEAK_RE =
  /failed\s*query|delete\s*from|insert\s*into|params:|postgres|constraint|foreign key|violat|relation |syntax error/i;

/** Confirmation copy from POST /api/account/delete — safe to show. */
const CONFIRM_RE = /type delete/i;

/**
 * Map unknown delete errors to user-facing copy.
 * Drizzle surfaces `Failed query: delete from "profiles" … params: <uid>` — never forward that.
 */
export function sanitizeAccountDeleteError(message: unknown): string {
  const raw = String(message ?? "").trim();
  if (!raw) return ACCOUNT_DELETE_FAILED_MESSAGE;
  if (CONFIRM_RE.test(raw) && !LEAK_RE.test(raw)) return raw;
  if (LEAK_RE.test(raw)) return ACCOUNT_DELETE_FAILED_MESSAGE;
  if (raw.length > 180) return ACCOUNT_DELETE_FAILED_MESSAGE;
  return raw;
}
