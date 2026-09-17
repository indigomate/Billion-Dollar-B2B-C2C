/**
 * Public launch switches. Flip these when earner / legal signup is ready.
 * Existing accounts of those types keep working either way.
 */
export const PUBLIC_EARNER_SIGNUP = false;
export const PUBLIC_LEGAL_SIGNUP = false;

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
