export type AuthMode = "login" | "register";

export type PostAuthDestination =
  | { to: "/dashboard"; role: string }
  | { to: "/onboarding"; role?: string }
  | { to: "/confirm-email" };

export const CONFIRM_EMAIL_PATH = "/confirm-email";

export function confirmEmailContinueUrl(origin: string): string {
  return `${origin.replace(/\/$/, "")}${CONFIRM_EMAIL_PATH}`;
}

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
      return "That email already has an account. Sign in instead.";
    case "auth/weak-password":
      return "Password must be at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a minute and try again.";
    case "auth/expired-action-code":
    case "auth/invalid-action-code":
      return "This HIDI link has expired or was already used. Request a new email from sign-in.";
    case "auth/operation-not-allowed":
      return "This sign-in method is not available. Use your email and password.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/popup-blocked":
    case "auth/unauthorized-domain":
    case "auth/account-exists-with-different-credential":
      return "This sign-in method is not available. Use your email and password.";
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
/** Cap how long login waits on /api/account/me before sending the user onward. */
export const AUTH_PROFILE_TIMEOUT_MS = 8000;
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

export function isEmailVerified(user: { emailVerified?: boolean } | null | undefined): boolean {
  return Boolean(user?.emailVerified);
}

/**
 * New accounts must confirm email before onboarding. People who already finished
 * setup stay in the product even if Firebase still has them unverified.
 */
export function needsEmailConfirmation(
  user: { emailVerified?: boolean } | null | undefined,
  profile: { isFirstTimeOnboarding?: boolean } | null | undefined
): boolean {
  if (!user) return false;
  if (isEmailVerified(user)) return false;
  if (profile && profile.isFirstTimeOnboarding === false) return false;
  return true;
}

export function destinationAfterAuth(
  user: { uid: string; emailVerified?: boolean },
  profile: ProfileHint
): PostAuthDestination {
  if (needsEmailConfirmation(user, profile)) return { to: "/confirm-email" };
  return destinationForUid(user.uid, profile);
}

export function mayCompleteOnboarding(opts: { emailVerified: boolean; isAdmin?: boolean }): boolean {
  return Boolean(opts.isAdmin || opts.emailVerified);
}

/**
 * Completing onboarding requires a verified email. Corridor drafts still
 * persist when that check fails — only the `isFirstTimeOnboarding: false`
 * write is omitted.
 */
export function resolveOnboardingCompleteWrite(opts: {
  requestedFirstTime: boolean | undefined;
  emailVerified: boolean;
  isAdmin?: boolean;
}): { isFirstTimeOnboarding?: boolean; refuseComplete: boolean } {
  if (opts.requestedFirstTime === undefined) {
    return { refuseComplete: false };
  }
  if (opts.requestedFirstTime !== false) {
    return { isFirstTimeOnboarding: opts.requestedFirstTime, refuseComplete: false };
  }
  if (mayCompleteOnboarding({ emailVerified: opts.emailVerified, isAdmin: opts.isAdmin })) {
    return { isFirstTimeOnboarding: false, refuseComplete: false };
  }
  return { refuseComplete: true };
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
  switch (dest.to) {
    case "/dashboard": {
      if (dest.role) params.set("role", dest.role);
      const q = params.toString();
      return q ? `/dashboard?${q}` : "/dashboard";
    }
    case "/onboarding": {
      if (dest.role) params.set("role", dest.role);
      const q = params.toString();
      return q ? `/onboarding?${q}` : "/onboarding";
    }
    case "/confirm-email": {
      const q = params.toString();
      return q ? `/confirm-email?${q}` : "/confirm-email";
    }
    default: {
      const _never: never = dest;
      return _never;
    }
  }
}
