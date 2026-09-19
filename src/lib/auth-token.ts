import { bearerNeedsVerifiedRefresh } from "./auth-token-claims";
import { auth } from "./supabaseClient";

export { bearerNeedsVerifiedRefresh, jwtEmailVerified } from "./auth-token-claims";

/** Prefer Firebase ID token when signed in; fall back to HIDI admin session token. */
const TOKEN_TIMEOUT_MS = 8000;
const TOKEN_CACHE_MS = 50 * 60 * 1000;

let cachedBearer: { token: string; until: number } | null = null;

export function clearBearerTokenCache(): void {
  cachedBearer = null;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      }
    );
  });
}

export async function getBearerToken(): Promise<string | null> {
  try {
    const current = auth.currentUser;
    const clientVerified = Boolean(current?.emailVerified);
    if (cachedBearer && cachedBearer.until > Date.now()) {
      if (!bearerNeedsVerifiedRefresh(cachedBearer.token, clientVerified)) {
        return cachedBearer.token;
      }
      cachedBearer = null;
    }
    const forceRefresh = Boolean(current && bearerNeedsVerifiedRefresh(null, clientVerified));
    const firebaseToken = current
      ? await withTimeout(current.getIdToken(forceRefresh), TOKEN_TIMEOUT_MS)
      : null;
    if (firebaseToken) {
      if (current && !forceRefresh && bearerNeedsVerifiedRefresh(firebaseToken, clientVerified)) {
        const fresh = await withTimeout(current.getIdToken(true), TOKEN_TIMEOUT_MS);
        if (fresh) {
          cachedBearer = { token: fresh, until: Date.now() + TOKEN_CACHE_MS };
          return fresh;
        }
      }
      cachedBearer = { token: firebaseToken, until: Date.now() + TOKEN_CACHE_MS };
      return firebaseToken;
    }
    if (typeof localStorage !== "undefined") {
      const session = localStorage.getItem("hidi_api_token");
      if (session) return session;
    }
    return null;
  } catch {
    return null;
  }
}

export async function authBearerHeaders(
  json = true
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (json) headers["Content-Type"] = "application/json";
  const token = await getBearerToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function requireBearerHeaders(
  json = true
): Promise<Record<string, string>> {
  const headers = await authBearerHeaders(json);
  if (!headers.Authorization) {
    throw new Error("Sign in required to continue.");
  }
  return headers;
}
