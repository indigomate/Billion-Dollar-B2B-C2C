import { auth } from "./supabaseClient";

/** Prefer Firebase ID token when signed in; fall back to HIDI admin session token. */
const TOKEN_TIMEOUT_MS = 8000;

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
    const firebaseToken = current
      ? await withTimeout(current.getIdToken(), TOKEN_TIMEOUT_MS)
      : null;
    if (firebaseToken) return firebaseToken;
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
