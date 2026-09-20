/**
 * Public launch switches. Flip these when HIDI is ready to open self-serve
 * earner / legal signup. The desks themselves stay in the product either way —
 * existing earners and legal partners keep their dashboards, and HIDI onboards
 * new people on those sides itself while these flags are false.
 */
export const PUBLIC_EARNER_SIGNUP = false;
export const PUBLIC_LEGAL_SIGNUP = false;

/** Badge on marketing / onboarding CTAs while public signup is locked. */
export const SIGNUP_LOCK_BADGE = "Temporarily locked";

export const EARNER_SIGNUP_LOCK_COPY =
  "Public earner signup is temporarily locked until HIDI onboards earners ourselves. Existing earners keep their workspace.";

export const LEGAL_SIGNUP_LOCK_COPY =
  "Public legal signup is temporarily locked until HIDI onboards licensed partners ourselves. Existing legal partners keep their desk.";

export type AccountType = "seeker" | "earner" | "legal_partner";

export function isAccountType(value: unknown): value is AccountType {
  return value === "seeker" || value === "earner" || value === "legal_partner";
}

/** Roles a stranger can pick at signup / onboarding. */
export function isPublicSignupRole(value: unknown): value is AccountType {
  if (value === "earner") return PUBLIC_EARNER_SIGNUP;
  if (value === "legal_partner") return PUBLIC_LEGAL_SIGNUP;
  return value === "seeker";
}

export function publicSignupRole(value: unknown): AccountType | null {
  return isPublicSignupRole(value) ? value : null;
}

/**
 * New accounts are seekers. Existing earners/legal partners keep their type.
 * A client cannot promote itself to earner or lawyer.
 */
export function resolveWritableAccountType(
  existing: string | null | undefined,
  requested: string | null | undefined
): AccountType {
  const current: AccountType = isAccountType(existing) ? existing : "seeker";
  if (!requested || !isAccountType(requested)) return current;
  if (requested === current) return current;
  if (requested === "earner" && (current === "earner" || PUBLIC_EARNER_SIGNUP)) return "earner";
  if (requested === "legal_partner" && (current === "legal_partner" || PUBLIC_LEGAL_SIGNUP)) {
    return "legal_partner";
  }
  if (requested === "seeker") return "seeker";
  return current;
}

export function resolveInsertAccountType(requested: string | null | undefined): AccountType {
  return resolveWritableAccountType(undefined, requested);
}
