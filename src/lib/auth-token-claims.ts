function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json =
      typeof atob === "function" ? atob(padded) : Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Firebase ID-token `email_verified` claim, or null when the JWT cannot be read. */
export function jwtEmailVerified(token: string): boolean | null {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.email_verified !== "boolean") return null;
  return payload.email_verified;
}

/**
 * After confirm-email, Firebase's client user is verified but a 50-minute
 * cached ID token can still say `email_verified: false`. PATCH /account/me
 * then 403s and onboarding looks like it reloaded with nothing saved.
 */
export function bearerNeedsVerifiedRefresh(
  token: string | null | undefined,
  clientEmailVerified: boolean
): boolean {
  if (!clientEmailVerified) return false;
  if (!token) return true;
  return jwtEmailVerified(token) === false;
}
