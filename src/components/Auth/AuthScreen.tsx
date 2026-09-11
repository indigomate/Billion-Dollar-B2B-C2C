import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { ShieldCheck, CheckCircle2 } from "lucide-react";
import { navigate } from "../../App";
import {
  auth,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "../../lib/supabaseClient";
import { useAuth } from "../../hooks/useAuth";
import { enforceRateLimit } from "../../lib/rateLimiter";
import { getApiUrl } from "../../lib/api-config";
import { isAdminEmail } from "../../lib/admin";
import { HidiLogo } from "../ui/HidiLogo";
import { GoogleMark } from "./GoogleMark";
import {
  destinationAfterProfile,
  friendlyAuthError,
  postAuthPath,
  type AuthMode,
} from "../../lib/auth-flow";
import { consumeGoogleRedirect, signInWithGoogle } from "../../lib/auth-google";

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

function carrySearch(from: string): URLSearchParams {
  const params = new URLSearchParams(from);
  params.delete("role");
  return params;
}

export function AuthScreen() {
  const { user, profile, isReady, setAuthPending } = useAuth();
  const location = useLocation();
  const path = location.pathname.replace(/\/$/, "");
  const mode: AuthMode = path === "/signup" ? "register" : "login";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [showResetForm, setShowResetForm] = useState(false);
  const [openSignup, setOpenSignup] = useState(true);
  const [inviteCode, setInviteCode] = useState("");
  const [inviteHint, setInviteHint] = useState("");

  useEffect(() => {
    persistPathwayPrefs(location.search);
    const params = new URLSearchParams(location.search);
    const code = params.get("code");
    const emailParam = params.get("email");
    if (code) setInviteCode(code.toUpperCase());
    if (emailParam) setEmail(emailParam);
    fetch(getApiUrl("/api/waitlist/signup-policy"))
      .then((r) => r.json())
      .then((d) => setOpenSignup(Boolean(d?.openSignup)))
      .catch(() => setOpenSignup(true));
    if (code) {
      fetch(getApiUrl(`/api/waitlist/invite/validate?code=${encodeURIComponent(code)}`))
        .then((r) => r.json())
        .then((d) => {
          if (d?.valid) {
            setInviteHint(`Invite verified for ${d.email}`);
            if (d.email) setEmail(d.email);
          } else {
            setInviteHint("Invite code not found");
          }
        })
        .catch(() => undefined);
    }
  }, [location.search]);

  useEffect(() => {
    if (!isReady || !user) return;
    const dest = destinationAfterProfile(profile);
    navigate(postAuthPath(dest, carrySearch(location.search)));
  }, [isReady, user, profile, location.search]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await consumeGoogleRedirect();
        if (cancelled || !result?.user) return;
        await finishSession(result.user);
      } catch (err: unknown) {
        if (!cancelled) setErrorMessage(friendlyAuthError(err));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishSession = async (firebaseUser: {
    uid: string;
    email: string | null;
    getIdToken: () => Promise<string>;
  }) => {
    const token = await firebaseUser.getIdToken();
    let profileData: { isFirstTimeOnboarding?: boolean; role?: string } | null = null;
    try {
      const meRes = await fetch(getApiUrl("/api/account/me"), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (meRes.ok) profileData = await meRes.json();
    } catch {
      /* new user — onboarding */
    }
    const roleParam = new URLSearchParams(location.search).get("role");
    const picked =
      roleParam === "seeker" || roleParam === "earner" || roleParam === "legal_partner"
        ? roleParam
        : undefined;
    const dest = destinationAfterProfile(profileData);
    const next =
      dest.to === "/dashboard" ? dest : { to: "/onboarding" as const, role: dest.role || picked };
    if (profileData && profileData.isFirstTimeOnboarding === false) {
      localStorage.setItem("hidi_user_profile", JSON.stringify(profileData));
    }
    window.dispatchEvent(new Event("hidi_auth_change"));
    navigate(postAuthPath(next, carrySearch(location.search)));
  };

  const setMode = (next: AuthMode) => {
    setErrorMessage("");
    const search = location.search;
    navigate(next === "register" ? `/signup${search}` : `/login${search}`);
  };

  const handleGoogle = async () => {
    try {
      enforceRateLimit("auth_attempt", 5, 60 * 1000);
    } catch (limitErr: unknown) {
      const msg = limitErr instanceof Error ? limitErr.message : "Too many attempts.";
      setErrorMessage(msg);
      return;
    }
    setIsProcessing(true);
    setAuthPending(true);
    setErrorMessage("");
    try {
      const result = await signInWithGoogle();
      if (!result?.user) return;
      await finishSession(result.user);
    } catch (err: unknown) {
      setErrorMessage(friendlyAuthError(err));
    } finally {
      setIsProcessing(false);
      setAuthPending(false);
    }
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
      await sendPasswordResetEmail(auth, email);
      setResetSent(true);
    } catch (err: unknown) {
      setErrorMessage(friendlyAuthError(err));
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
    setAuthPending(true);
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
        navigate("/admin/waitlist");
        return;
      }

      if (mode === "register") {
        const needsInvite = !openSignup;
        if (needsInvite && !inviteCode.trim()) {
          setErrorMessage("An invite code is required. Join the waitlist or use your invitation link.");
          return;
        }
        if (inviteCode.trim()) {
          const redeemRes = await fetch(getApiUrl("/api/waitlist/invite/redeem"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: inviteCode.trim(), email: lowerEmail }),
          });
          const redeemData = await redeemRes.json().catch(() => ({}));
          if (!redeemRes.ok || !redeemData?.ok) {
            setErrorMessage(
              redeemData?.error === "email_mismatch"
                ? "Invite email does not match this address."
                : "Invalid or expired invite code."
            );
            return;
          }
        }
        const creds = await createUserWithEmailAndPassword(auth, email, password);
        localStorage.removeItem("hidi_api_token");
        localStorage.removeItem("hidi_mock_user");
        await finishSession(creds.user);
        return;
      }

      const creds = await signInWithEmailAndPassword(auth, email, password);
      localStorage.removeItem("hidi_api_token");
      localStorage.removeItem("hidi_mock_user");
      await finishSession(creds.user);
    } catch (err: unknown) {
      setErrorMessage(friendlyAuthError(err));
    } finally {
      setIsProcessing(false);
      setAuthPending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <button type="button" className="mb-8 cursor-pointer" onClick={() => navigate("/")}>
        <HidiLogo size="lg" />
      </button>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-xl w-full bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden"
      >
        <div className="p-7 sm:p-10">
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#0F2934] font-display">
                {showResetForm
                  ? "Reset Password"
                  : mode === "login"
                    ? "Welcome Back to HIDI"
                    : "Create Your HIDI Account"}
              </h1>
              <p className="text-xs sm:text-sm font-medium text-gray-500">
                {showResetForm
                  ? "We'll send you a link to reset your password"
                  : "Get hired abroad and get your visa right with verified guidance."}
              </p>
            </div>

            <div className="p-4 bg-[#107A65]/5 border border-[#107A65]/15 rounded-2xl flex items-start gap-3 text-left">
              <ShieldCheck className="w-5 h-5 text-[#107A65] shrink-0 mt-0.5" />
              <p className="text-xs text-gray-700 leading-relaxed font-medium">
                <strong>Strict Boundary:</strong> Earners share real career experience. Licensed Legal
                Partners provide official legal counsel & visa filing.
              </p>
            </div>

            {!showResetForm ? (
              <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-bold text-gray-600">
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
                className="space-y-4"
              >
                {resetSent ? (
                  <div className="p-6 bg-emerald-50 rounded-2xl border border-emerald-100 flex flex-col items-center text-center gap-4">
                    <CheckCircle2 className="w-10 h-10 text-emerald-600" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-emerald-900 uppercase tracking-wider text-xs">
                        Reset Link Dispatched
                      </h4>
                      <p className="text-xs text-emerald-700 leading-relaxed">
                        A password recovery email has been sent to <strong>{email}</strong>.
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
                        className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                      />
                    </div>
                    {errorMessage ? (
                      <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-medium border border-red-100 text-left">
                        {errorMessage}
                      </div>
                    ) : null}
                    <button
                      type="submit"
                      disabled={isProcessing}
                      className="w-full bg-[#0F2934] text-white py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 transition-all"
                    >
                      {isProcessing ? "Processing..." : "Send Reset Link"}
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
              <form onSubmit={handleCredentialSubmit} className="space-y-4">
                {mode === "register" && !openSignup ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block text-left">
                      Invite code
                    </label>
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="ABCD1234"
                      className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-bold tracking-widest text-gray-900 focus:outline-hidden uppercase"
                    />
                    {inviteHint ? <p className="text-[11px] text-emerald-700 font-medium">{inviteHint}</p> : null}
                    <p className="text-[11px] text-gray-500">
                      No invite?{" "}
                      <button type="button" className="font-bold text-[#107A65]" onClick={() => navigate("/waitlist")}>
                        Join the waitlist
                      </button>
                    </p>
                  </div>
                ) : null}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block text-left">
                    Work or Personal Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. name@domain.com"
                    autoComplete="email"
                    className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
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
                    className="w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-4 py-3 text-xs font-medium text-gray-900 focus:outline-hidden"
                  />
                </div>
                {errorMessage ? (
                  <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-medium border border-red-100 text-left">
                    {errorMessage}
                  </div>
                ) : null}
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full bg-[#0F2934] text-white hover:bg-gray-800 py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors disabled:bg-gray-400 cursor-pointer shadow-md"
                >
                  {isProcessing ? "Processing..." : mode === "login" ? "Sign In to Account" : "Create Free Account"}
                </button>
              </form>
            )}

            {!showResetForm ? (
              <>
                <div className="relative flex py-1 items-center">
                  <div className="flex-grow border-t border-gray-200" />
                  <span className="flex-shrink mx-4 text-gray-400 text-xs font-bold uppercase tracking-widest">or</span>
                  <div className="flex-grow border-t border-gray-200" />
                </div>

                <button
                  type="button"
                  onClick={() => void handleGoogle()}
                  disabled={isProcessing}
                  className="w-full flex items-center justify-center gap-3 bg-white border border-gray-200 hover:border-gray-300 py-3 rounded-xl font-semibold text-sm text-[#3c4043] transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <GoogleMark className="w-5 h-5 shrink-0" />
                  <span>{mode === "register" ? "Sign up with Google" : "Continue with Google"}</span>
                </button>
              </>
            ) : null}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
