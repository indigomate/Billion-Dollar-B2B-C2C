export type AuthMode = "login" | "register";

export type PostAuthDestination =
  | { to: "/dashboard"; role: string }
  | { to: "/onboarding"; role?: string };

export function prefersRedirectAuth(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/Android|iPhone|iPad|iPod/i.test(ua)) return true;
  return Boolean(window.matchMedia?.("(pointer: coarse)").matches);
}

export function friendlyAuthError(err: unknown): string {
  const code = typeof err === "object" && err && "code" in err ? String((err as { code?: string }).code) : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
      return "Invalid email or password.";
    case "auth/user-not-found":
      return "No account found for this email. Register first or check the address.";
    case "auth/email-already-in-use":
      return "That email already has an account. Sign in, or use Continue with Google.";
    case "auth/weak-password":
      return "Password must be at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a minute and try again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Google sign-in was cancelled.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google window. Try again, or use Continue with Google on this page.";
    case "auth/operation-not-allowed":
      return "This sign-in method is disabled. Contact support.";
    case "auth/unauthorized-domain":
      return "This domain is not authorized for Google sign-in.";
    case "auth/account-exists-with-different-credential":
      return "An account already exists with this email. Sign in with email and password, then link Google.";
    default: {
      const message =
        err instanceof Error ? err.message : typeof err === "object" && err && "message" in err
          ? String((err as { message?: string }).message)
          : "";
      return message || "Authentication failed. Try again.";
    }
  }
}

export const PROFILE_CACHE_KEY = "hidi_user_profile";
export const SIGNUP_POLICY_CACHE_KEY = "hidi_signup_policy";
/** Cap how long login waits on /api/account/me before sending the user onward. */
export const AUTH_PROFILE_TIMEOUT_MS = 1800;
/** Full-screen auth overlay must never stick on the next page. */
export const AUTH_PENDING_MAX_MS = 6000;

export type ProfileHint = {
  uid?: string;
  email?: string | null;
  fullName?: string | null;
  isFirstTimeOnboarding?: boolean;
  role?: string | null;
  account_type?: string | null;
} | null;

export function destinationAfterProfile(profile: {
  isFirstTimeOnboarding?: boolean;
  role?: string | null;
} | null): PostAuthDestination {
  if (profile && profile.isFirstTimeOnboarding === false) {
    return { to: "/dashboard", role: profile.role || "seeker" };
  }
  return { to: "/onboarding", role: profile?.role || undefined };
}

/** Ignore a cached profile that belongs to a different Firebase user. */
export function destinationForUid(uid: string, profile: ProfileHint): PostAuthDestination {
  if (profile?.uid && profile.uid !== uid) {
    return { to: "/onboarding", role: undefined };
  }
  return destinationAfterProfile(profile);
}

export function readCachedProfile(): ProfileHint {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProfileHint;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readCachedOpenSignup(): boolean | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(SIGNUP_POLICY_CACHE_KEY);
    if (raw === "1") return true;
    if (raw === "0") return false;
    return null;
  } catch {
    return null;
  }
}

export function writeCachedOpenSignup(open: boolean): void {
  try {
    sessionStorage.setItem(SIGNUP_POLICY_CACHE_KEY, open ? "1" : "0");
  } catch {
    /* ignore quota / private mode */
  }
}

export function isLikelyNewFirebaseUser(user: {
  metadata?: { creationTime?: string | null; lastSignInTime?: string | null };
}): boolean {
  const created = user.metadata?.creationTime;
  const last = user.metadata?.lastSignInTime;
  return Boolean(created && last && created === last);
}

export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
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

export function postAuthPath(dest: PostAuthDestination, extra?: URLSearchParams): string {
  const params = extra ? new URLSearchParams(extra) : new URLSearchParams();
  if (dest.to === "/dashboard") {
    if (dest.role) params.set("role", dest.role);
    const q = params.toString();
    return q ? `/dashboard?${q}` : "/dashboard";
  }
  if (dest.role) params.set("role", dest.role);
  const q = params.toString();
  return q ? `/onboarding?${q}` : "/onboarding";
}

/** Keep a typed user shape so UI code does not import Firebase in every screen. */
