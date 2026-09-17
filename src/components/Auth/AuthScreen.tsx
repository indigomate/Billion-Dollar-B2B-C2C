import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import type { User } from "firebase/auth";
import { CheckCircle2, Loader2 } from "lucide-react";
import { navigate } from "../../App";
import {
  auth,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "../../lib/supabaseClient";
import { useAuth } from "../../hooks/useAuth";
import { enforceRateLimit } from "../../lib/rateLimiter";
import { getApiUrl } from "../../lib/api-config";
import { isAdminEmail } from "../../lib/admin";
import { AuthLayout } from "./AuthLayout";
import { publicSignupRole } from "../../config/launch";
import {
  AUTH_PROFILE_TIMEOUT_MS,
  destinationForUid,
  friendlyAuthError,
  isLikelyNewFirebaseUser,
  postAuthPath,
  readCachedProfile,
  withTimeout,
  type AuthMode,
} from "../../lib/auth-flow";

function persistPathwayPrefs(search: string) {
  const params = new URLSearchParams(search);
  const origin = params.get("origin");
  const destination = params.get("destination");
  const track = params.get("track");
  if (!origin && !destination && !track) return;
  try {
    const existing = JSON.parse(sessionStorage.getItem("hidi_pathway_prefs") || "{}");
    sessionStorage.setItem(
      "hidi_pathway_prefs",
      JSON.stringify({
        ...existing,
        ...(origin ? { origin } : {}),
        ...(destination ? { destination } : {}),
        ...(track ? { track } : {}),
      })
    );
  } catch {
    /* ignore */
  }
}

function pickedRole(search: string) {
  return publicSignupRole(new URLSearchParams(search).get("role")) ?? undefined;
}

async function sendHidiVerification(user: User) {
  try {
    const token = await user.getIdToken();
    const res = await fetch(getApiUrl("/api/auth/verify-email"), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) return;
    await sendEmailVerification(user, {
      url: `${window.location.origin}/login`,
      handleCodeInApp: true,
    });
  } catch {
    /* Signup continues even if the confirmation email cannot send. */
  }
}

function carrySearch(from: string): URLSearchParams {
  const params = new URLSearchParams(from);
  params.delete("role");
  return params;
}

const fieldClass =
  "w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-900 focus:outline-hidden";

export function AuthScreen() {
  const { user, profile, isReady } = useAuth();
  const location = useLocation();
  const path = location.pathname.replace(/\/$/, "");
  const mode: AuthMode = path === "/signup" ? "register" : "login";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [showResetForm, setShowResetForm] = useState(false);

  useEffect(() => {
    persistPathwayPrefs(location.search);
    const emailParam = new URLSearchParams(location.search).get("email");
    if (emailParam) setEmail(emailParam);
  }, [location.search]);

  useEffect(() => {
    if (!isReady || !user || isProcessing) return;
    const dest = destinationForUid(user.uid, profile);
    const role = dest.role ?? pickedRole(location.search);
    navigate(postAuthPath({ ...dest, role }, carrySearch(location.search)));
  }, [isReady, user, profile, location.search, isProcessing]);

  const finishSession = async (
    firebaseUser: {
      uid: string;
      email: string | null;
      getIdToken: () => Promise<string>;
      metadata?: { creationTime?: string | null; lastSignInTime?: string | null };
    },
    isNewAccount: boolean
  ) => {
    localStorage.removeItem("hidi_api_token");
    localStorage.removeItem("hidi_mock_user");

    const picked = pickedRole(location.search);

    const treatAsNew = isNewAccount || isLikelyNewFirebaseUser(firebaseUser);
    if (treatAsNew) {
      localStorage.removeItem("hidi_user_profile");
      window.dispatchEvent(new Event("hidi_auth_change"));
      navigate(postAuthPath({ to: "/onboarding", role: picked }, carrySearch(location.search)));
      return;
    }

    const cached = readCachedProfile();
    let hint = cached && cached.uid === firebaseUser.uid ? cached : null;

    if (!hint || hint.isFirstTimeOnboarding !== false) {
      try {
        const token = await firebaseUser.getIdToken();
        const meRes = await withTimeout(
          fetch(getApiUrl("/api/account/me"), {
            headers: { Authorization: `Bearer ${token}` },
          }),
          AUTH_PROFILE_TIMEOUT_MS
        );
        if (meRes?.ok) {
          hint = await meRes.json();
        }
      } catch {
        /* continue with cache / onboarding */
      }
    }

    if (hint && hint.isFirstTimeOnboarding === false) {
      localStorage.setItem("hidi_user_profile", JSON.stringify(hint));
    }
    window.dispatchEvent(new Event("hidi_auth_change"));
    const dest = destinationForUid(firebaseUser.uid, hint);
    if (dest.to === "/dashboard") {
      navigate(postAuthPath(dest, carrySearch(location.search)));
    }
    // Returning user without a confirmed profile stays on login until useAuth syncs.
  };

  const setMode = (next: AuthMode) => {
    setErrorMessage("");
    const search = location.search;
    navigate(next === "register" ? `/signup${search}` : `/login${search}`);
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setErrorMessage("Enter your email to request recovery.");
      return;
    }
    try {
      enforceRateLimit("auth_attempt", 5, 60 * 1000);
    } catch (limitErr: unknown) {
      setErrorMessage(limitErr instanceof Error ? limitErr.message : "Too many attempts.");
      return;
    }
    setIsProcessing(true);
    setErrorMessage("");
    try {
      const resetRes = await fetch(getApiUrl("/api/auth/password-reset"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      if (!resetRes.ok) {
        const data = (await resetRes.json().catch(() => ({}))) as { fallback?: boolean };
        if (data.fallback || resetRes.status >= 500) {
          await sendPasswordResetEmail(auth, email, {
            url: `${window.location.origin}/login`,
            handleCodeInApp: true,
          });
        } else {
          setErrorMessage("Enter a valid email.");
          return;
        }
      }
      setResetSent(true);
    } catch (err: unknown) {
      try {
        await sendPasswordResetEmail(auth, email, {
          url: `${window.location.origin}/login`,
          handleCodeInApp: true,
        });
        setResetSent(true);
      } catch (fallbackErr: unknown) {
        setErrorMessage(friendlyAuthError(fallbackErr || err));
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    try {
      enforceRateLimit("auth_attempt", 5, 60 * 1000);
    } catch (limitErr: unknown) {
      setErrorMessage(limitErr instanceof Error ? limitErr.message : "Too many attempts.");
      return;
    }

    setIsProcessing(true);
    try {
      const lowerEmail = email.trim().toLowerCase();
      if (isAdminEmail(lowerEmail)) {
        const loginRes = await fetch(getApiUrl("/api/account/admin-login"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: lowerEmail, password }),
        });
        const loginData = await loginRes.json().catch(() => ({}));
        if (!loginRes.ok || !loginData?.token) {
          setErrorMessage(loginData?.error || "Invalid password for admin account.");
          return;
        }
        localStorage.setItem("hidi_api_token", loginData.token);
        localStorage.setItem("hidi_mock_user", JSON.stringify(loginData.user));
        localStorage.setItem("hidi_user_profile", JSON.stringify(loginData.profile));
        window.dispatchEvent(new Event("hidi_auth_change"));
        navigate("/admin");
        return;
      }

      if (mode === "register") {
        const creds = await createUserWithEmailAndPassword(auth, email, password);
        await sendHidiVerification(creds.user);
        await finishSession(creds.user, true);
        return;
      }

      const creds = await signInWithEmailAndPassword(auth, email, password);
      await finishSession(creds.user, false);
    } catch (err: unknown) {
      setErrorMessage(friendlyAuthError(err));
    } finally {
      setIsProcessing(false);
    }
  };

  const title = showResetForm
    ? "Reset password"
    : mode === "login"
      ? "Welcome back"
      : "Create your account";
  const subtitle = showResetForm
    ? "We’ll email you a link to choose a new password."
    : mode === "login"
      ? "Sign in to continue your corridor journey."
      : "Takes a few seconds. Then tell us your corridor."

  const busy = isProcessing;

  if (user && !isReady) {
    return (
      <AuthLayout title="Signing you in" subtitle="Loading your HIDI profile…">
        <div className="flex justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-[#107A65]" />
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={title} subtitle={subtitle}>
      {!showResetForm ? (
        <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-bold text-gray-600 mb-4">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex-1 py-2 rounded-lg transition-all ${
              mode === "login" ? "bg-white text-[#0F2934] shadow-xs font-extrabold" : "hover:text-gray-900"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`flex-1 py-2 rounded-lg transition-all ${
              mode === "register" ? "bg-white text-[#0F2934] shadow-xs font-extrabold" : "hover:text-gray-900"
            }`}
          >
            Register
          </button>
        </div>
      ) : null}

      {showResetForm ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await handleForgotPassword();
          }}
          className="space-y-3"
        >
          {resetSent ? (
            <div className="p-5 bg-emerald-50 rounded-2xl border border-emerald-100 flex flex-col items-center text-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-emerald-600" />
              <div className="space-y-1">
                <h4 className="font-bold text-emerald-900 uppercase tracking-wider text-xs">
                  Reset link sent
                </h4>
                <p className="text-xs text-emerald-700 leading-relaxed">
                  Check <strong>{email}</strong> (and spam) for the recovery email.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowResetForm(false);
                  setResetSent(false);
                }}
                className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-xs uppercase hover:bg-emerald-700 transition-all"
              >
                Back to Sign In
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block text-left">
                  Your Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. name@domain.com"
                  className={fieldClass}
                />
              </div>
              {errorMessage ? (
                <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-medium border border-red-100 text-left">
                  {errorMessage}
                </div>
              ) : null}
              <button
                type="submit"
                disabled={busy}
                className="w-full bg-[#0F2934] text-white py-3 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition-all disabled:bg-gray-400"
              >
                {isProcessing ? "Sending…" : "Send Reset Link"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetForm(false);
                  setErrorMessage("");
                }}
                className="w-full text-center text-xs font-bold text-gray-400 hover:text-gray-900 uppercase tracking-widest pt-1 cursor-pointer"
              >
                Cancel
              </button>
            </>
          )}
        </form>
      ) : (
        <form onSubmit={handleCredentialSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block text-left">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. name@domain.com"
              autoComplete="email"
              className={fieldClass}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block text-left">
                Password
              </label>
              {mode === "login" ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowResetForm(true);
                    setErrorMessage("");
                  }}
                  className="text-[11px] font-bold text-[#107A65] hover:underline uppercase tracking-wider"
                >
                  Forgot?
                </button>
              ) : null}
            </div>
            <input
              type="password"
              required
              minLength={mode === "register" ? 6 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              className={fieldClass}
            />
          </div>
          {errorMessage ? (
            <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-medium border border-red-100 text-left">
              {errorMessage}
            </div>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-[#0F2934] text-white hover:bg-gray-800 py-3 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors disabled:bg-gray-400 cursor-pointer shadow-md flex items-center justify-center gap-2"
          >
            {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {isProcessing
              ? mode === "login"
                ? "Signing in…"
                : "Creating account…"
              : mode === "login"
                ? "Sign In"
                : "Create free account"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
