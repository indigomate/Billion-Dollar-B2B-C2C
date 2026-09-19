import React, { createContext, useContext, useEffect, useState } from "react";
import {
  isSupabaseConfigured,
  mapSupabaseUser,
  signOut as supabaseSignOut,
  auth,
  onAuthStateChanged,
} from "../lib/supabaseClient";
import { getApiUrl, hidiFetch, invalidateApiCache } from "../lib/api-config";
import { clearBearerTokenCache, getBearerToken } from "../lib/auth-token";
import { AUTH_PENDING_MAX_MS, PROFILE_CACHE_KEY, readCachedProfile } from "../lib/auth-flow";
import { readPathwayPrefs } from "../lib/referral";
import { wakeApi } from "../lib/wake-api";

export interface UserProfile {
  uid: string;
  email: string;
  role: "seeker" | "earner" | "legal_partner";
  fullName: string;
  isFirstTimeOnboarding: boolean;
  onboardingData?: any;
  unlocked_blueprints?: string[];
  subscription_status?: "free" | "plus_subscriber";
  [key: string]: any;
}

/** Fields clients must never overwrite — server owns entitlements. */
const CLIENT_FORBIDDEN_PROFILE_KEYS = new Set([
  "unlocked_blueprints",
  "subscription_status",
  "subscriptionStatus",
  "subscription_plan",
  "subscriptionPlan",
]);

interface AuthContextType {
  user: any | null;
  profile: UserProfile | null;
  loading: boolean;
  isReady: boolean;
  isAuthPending: boolean;
  setAuthPending: (pending: boolean) => void;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

let inflightProfile: Promise<UserProfile | null> | null = null;

async function fetchProfileFromApi(userObj: any): Promise<UserProfile | null> {
  if (inflightProfile) return inflightProfile;
  inflightProfile = (async () => {
    const token = await getBearerToken();
    if (!token) return null;
    const res = await hidiFetch(getApiUrl("/api/account/me"), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      uid: data.uid || userObj.uid,
      email: data.email || userObj.email || "",
      role: data.role || "seeker",
      fullName: data.fullName || userObj.displayName || "HIDI User",
      isFirstTimeOnboarding: Boolean(data.isFirstTimeOnboarding),
      onboardingData: data.onboardingData,
      unlocked_blueprints: data.unlocked_blueprints || [],
      subscription_status: data.subscription_status || "free",
      subscription_plan: data.subscription_plan || "free",
      cancel_at_period_end: Boolean(data.cancel_at_period_end),
      current_company: data.current_company,
      profile_verified: data.profile_verified,
      success_score: data.success_score,
      consultation_rate_cents: data.consultation_rate_cents ?? null,
      scheduling_url: data.scheduling_url ?? null,
      accepting_bookings: data.accepting_bookings !== false,
      stripe_connect_ready: Boolean(data.stripe_connect_ready),
      job_digest_opt_out: Boolean(data.job_digest_opt_out),
      education_opt_out: Boolean(data.education_opt_out),
    };
  })().finally(() => {
    inflightProfile = null;
  });
  return inflightProfile;
}

async function patchProfileApi(updates: Record<string, unknown>): Promise<UserProfile | null> {
  const token = await getBearerToken();
  if (!token) return null;
  const res = await hidiFetch(getApiUrl("/api/account/me"), {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(updates),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return {
    uid: data.uid,
    email: data.email,
    role: data.role || "seeker",
    fullName: data.fullName || "HIDI User",
    isFirstTimeOnboarding: Boolean(data.isFirstTimeOnboarding),
    onboardingData: data.onboardingData,
    unlocked_blueprints: data.unlocked_blueprints || [],
    subscription_status: data.subscription_status || "free",
    subscription_plan: data.subscription_plan || "free",
    cancel_at_period_end: Boolean(data.cancel_at_period_end),
    current_company: data.current_company,
    consultation_rate_cents: data.consultation_rate_cents ?? null,
    scheduling_url: data.scheduling_url ?? null,
    accepting_bookings: data.accepting_bookings !== false,
    stripe_connect_ready: Boolean(data.stripe_connect_ready),
    job_digest_opt_out: Boolean(data.job_digest_opt_out),
    education_opt_out: Boolean(data.education_opt_out),
  };
}

async function attachPendingReferral() {
  const code = readPathwayPrefs().ref;
  if (!code) return;
  await patchProfileApi({ referred_code: code });
}

function firstTimeStub(userObj: { uid: string; email?: string | null; displayName?: string | null }): UserProfile {
  return {
    uid: userObj.uid,
    email: userObj.email || "user@example.com",
    role: "seeker",
    fullName: userObj.displayName || "HIDI User",
    isFirstTimeOnboarding: true,
  };
}

function hydrateLocalProfile(userObj: { uid: string; email?: string | null; displayName?: string | null }): UserProfile {
  const cached = readCachedProfile();
  if (cached && cached.uid === userObj.uid) {
    return {
      ...firstTimeStub(userObj),
      ...cached,
      uid: userObj.uid,
      email: String(cached.email || userObj.email || ""),
      role: (cached.role as UserProfile["role"]) || "seeker",
      fullName: String(cached.fullName || userObj.displayName || "HIDI User"),
      isFirstTimeOnboarding: cached.isFirstTimeOnboarding !== false,
    };
  }
  return firstTimeStub(userObj);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isReady, setIsReady] = useState(false);
  const [isAuthPending, setAuthPending] = useState(false);

  useEffect(() => {
    if (!isAuthPending) return;
    const timer = window.setTimeout(() => setAuthPending(false), AUTH_PENDING_MAX_MS);
    return () => window.clearTimeout(timer);
  }, [isAuthPending]);

  const syncProfile = async (userObj: any) => {
    if (!userObj) {
      setUser(null);
      setProfile(null);
      localStorage.removeItem(PROFILE_CACHE_KEY);
      return;
    }

    setUser(userObj);

    // Offline admin sessions used to use admin_* mock uids; prefer API profile when available.
    if (
      userObj &&
      (userObj.uid === "admin_judy" ||
        userObj.uid === "admin_tj" ||
        String(userObj.uid || "").startsWith("admin_"))
    ) {
      const adminProfile: UserProfile = {
        uid: userObj.uid,
        email: userObj.email || (userObj.uid === "admin_tj" ? "tjsgamerspro1@gmail.com" : "judymissi@gmail.com"),
        role: "seeker",
        fullName: userObj.displayName || (userObj.uid === "admin_tj" ? "TJ Administrator" : "Judy Administrator"),
        isFirstTimeOnboarding: false,
      };
      // Prefer richer server profile when session token exists
      try {
        const apiProfile = await fetchProfileFromApi(userObj);
        if (apiProfile) {
          setProfile(apiProfile);
          localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(apiProfile));
          void attachPendingReferral();
          return;
        }
      } catch {
        // fall through to mock admin profile
      }
      setProfile(adminProfile);
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(adminProfile));
      return;
    }

    try {
      const apiProfile = await fetchProfileFromApi(userObj);
      if (apiProfile) {
        setProfile(apiProfile);
        localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(apiProfile));
        void attachPendingReferral();
        return;
      }
      const cached = readCachedProfile();
      if (cached && cached.uid === userObj.uid) {
        setProfile(hydrateLocalProfile(userObj));
        return;
      }
      const profileData = firstTimeStub(userObj);
      setProfile(profileData);
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profileData));
    } catch (err: unknown) {
      console.error("Failed to fetch profile", err);
      const cached = readCachedProfile();
      if (cached && cached.uid === userObj.uid) {
        setProfile({
          ...firstTimeStub(userObj),
          ...cached,
          uid: userObj.uid,
          email: String(cached.email || userObj.email || ""),
          role: (cached.role as UserProfile["role"]) || "seeker",
          fullName: String(cached.fullName || userObj.displayName || "HIDI User"),
          isFirstTimeOnboarding: cached.isFirstTimeOnboarding !== false,
        });
        return;
      }
      const tempProfile = firstTimeStub(userObj);
      setProfile(tempProfile);
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(tempProfile));
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await syncProfile(user);
    }
  };

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return;

    const safeUpdates: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (CLIENT_FORBIDDEN_PROFILE_KEYS.has(key)) continue;
      safeUpdates[key] = value;
    }

    const updatedProfile = {
      ...(profile || {}),
      ...safeUpdates,
      uid: user.uid,
      email: user.email || profile?.email || "",
      unlocked_blueprints: profile?.unlocked_blueprints,
      subscription_status: profile?.subscription_status,
    } as UserProfile;

    setProfile(updatedProfile);
    localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(updatedProfile));

    try {
      const saved = await patchProfileApi(safeUpdates);
      if (saved) {
        setProfile(saved);
        localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(saved));
        return;
      }
      throw new Error("Could not save profile");
    } catch (err) {
      console.error("Failed to update profile in database:", err);
      if (profile) {
        setProfile(profile);
        localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile));
      }
      throw err;
    }
  };

  const signOut = async () => {
    try {
      await supabaseSignOut(auth);
    } catch (e) {
      console.error("Failed to sign out from Firebase", e);
    }
    localStorage.removeItem("hidi_mock_user");
    localStorage.removeItem("hidi_user_profile");
    localStorage.removeItem("hidi_user_tier");
    localStorage.removeItem("hidi_api_token");
    invalidateApiCache();
    clearBearerTokenCache();

    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith("hidi_")) {
        localStorage.removeItem(key);
      }
    });

    setUser(null);
    setProfile(null);
    setLoading(false);
    setIsReady(true);
    window.dispatchEvent(new Event("hidi_auth_change"));
    if (typeof window !== "undefined") {
      window.location.assign("/");
    }
  };

  useEffect(() => {
    let unsubscribeFn = () => {};

    const initializeAuth = async () => {
      wakeApi();
      void isSupabaseConfigured;
      const unsubscribeFirebase = onAuthStateChanged(auth, async (fbUser) => {
        let activeUser: any = null;
        if (fbUser) {
          activeUser = mapSupabaseUser(fbUser);
        } else {
          const cachedMockStr = localStorage.getItem("hidi_mock_user");
          if (cachedMockStr) {
            try {
              activeUser = JSON.parse(cachedMockStr);
            } catch (e) {
              console.error("Failed to parse cached mock user", e);
            }
          }
        }

        setUser(activeUser);
        if (activeUser) {
          const hydrated = hydrateLocalProfile(activeUser);
          setProfile(hydrated);
          setLoading(false);
          // Cached finished profiles can route immediately; otherwise wait for /api/account/me
          // so returning users are not sent to onboarding while the API is still loading.
          // Once ready, do not flip back to false on token refresh — that unmounts
          // /onboarding and looks like a full reload that dropped the corridor.
          setIsReady((already) => already || hydrated.isFirstTimeOnboarding === false);
          if (hydrated.isFirstTimeOnboarding === false) {
            // Dynamic so AuthProvider does not pull the dashboard graph into the entry chunk.
            void import("../components/Dashboard/DashboardRoutes");
          }
          void syncProfile(activeUser).finally(() => setIsReady(true));
        } else {
          setProfile(null);
          setLoading(false);
          setIsReady(true);
        }
      });

      const handleMockAuthChange = async () => {
        let updatedUser: any = null;
        if (auth.currentUser) {
          updatedUser = mapSupabaseUser(auth.currentUser);
        } else {
          const cachedMockStr = localStorage.getItem("hidi_mock_user");
          if (cachedMockStr) {
            try {
              updatedUser = JSON.parse(cachedMockStr);
            } catch (e) {
              console.error("Failed to parse cached mock user", e);
            }
          }
        }
        await syncProfile(updatedUser);
      };

      window.addEventListener("hidi_auth_change", handleMockAuthChange);
      window.addEventListener("storage", handleMockAuthChange);

      unsubscribeFn = () => {
        unsubscribeFirebase();
        window.removeEventListener("hidi_auth_change", handleMockAuthChange);
        window.removeEventListener("storage", handleMockAuthChange);
      };
    };

    initializeAuth();

    return () => {
      unsubscribeFn();
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isReady,
        isAuthPending,
        setAuthPending,
        signOut,
        updateProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
