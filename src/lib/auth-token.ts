import { auth } from "./supabaseClient";

/** Prefer HIDI session token (admin / offline), else Firebase ID token. */
export async function getBearerToken(): Promise<string | null> {
  try {
    if (typeof localStorage !== "undefined") {
      const session = localStorage.getItem("hidi_api_token");
      if (session) return session;
    }
    const firebaseToken = await auth.currentUser?.getIdToken();
    return firebaseToken || null;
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
