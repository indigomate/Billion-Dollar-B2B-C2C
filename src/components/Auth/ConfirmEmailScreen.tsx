import React, { useEffect, useState } from "react";
import { Loader2, Mail } from "lucide-react";
import { navigate } from "../../App";
import { auth } from "../../lib/supabaseClient";
import { useAuth } from "../../hooks/useAuth";
import { enforceRateLimit } from "../../lib/rateLimiter";
import { sendHidiVerification } from "../../lib/hidi-verify-email";
import {
  destinationAfterAuth,
  needsEmailConfirmation,
  postAuthPath,
} from "../../lib/auth-flow";
import { clearBearerTokenCache } from "../../lib/auth-token";
import { AuthLayout } from "./AuthLayout";

async function refreshVerifiedSession(): Promise<boolean> {
  const current = auth.currentUser;
  if (!current) return false;
  await current.reload();
  if (!current.emailVerified) return false;
  clearBearerTokenCache();
  await current.getIdToken(true);
  clearBearerTokenCache();
  window.dispatchEvent(new Event("hidi_auth_change"));
  return true;
}

export function ConfirmEmailScreen() {
  const { user, profile, isReady, signOut } = useAuth();
  const [sending, setSending] = useState(false);
  const [sentNote, setSentNote] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!isReady) return;
    if (!user) {
      navigate("/login");
      return;
    }
    if (!needsEmailConfirmation(user, profile)) {
      navigate(postAuthPath(destinationAfterAuth(user, profile)));
    }
  }, [isReady, user, profile]);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const verified = await refreshVerifiedSession();
        if (cancelled || !verified) return;
      } catch {
        /* keep waiting */
      }
    };
    const id = window.setInterval(tick, 4000);
    const onVis = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVis);
    void tick();
    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const resend = async () => {
    const current = auth.currentUser;
    if (!current) {
      navigate("/login");
      return;
    }
    try {
      enforceRateLimit("auth_attempt", 5, 60 * 1000);
    } catch (limitErr: unknown) {
      setErrorMessage(limitErr instanceof Error ? limitErr.message : "Too many attempts.");
      return;
    }
    setSending(true);
    setErrorMessage("");
    setSentNote("");
    const ok = await sendHidiVerification(current);
    setSending(false);
    if (ok) {
      setSentNote("Confirmation email sent. Check inbox and spam.");
      return;
    }
    setErrorMessage("Could not send the email. Wait a minute and try again.");
  };

  if (!isReady || !user) {
    return (
      <AuthLayout title="Confirm your email" subtitle="Checking your HIDI account…">
        <div className="flex justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-[#107A65]" />
        </div>
      </AuthLayout>
    );
  }

  const email = String(user.email || "");

  return (
    <AuthLayout
      title="Confirm your email"
      subtitle="We need to know this address is yours before you set up your corridor."
    >
      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 flex gap-3 mb-4">
        <Mail className="w-5 h-5 text-[#107A65] shrink-0 mt-0.5" />
        <p className="text-sm text-emerald-900 leading-relaxed">
          Open the HIDI email sent to <strong>{email || "your inbox"}</strong> and tap Confirm email. This page
          continues automatically once you do.
        </p>
      </div>
      {sentNote ? (
        <p className="text-xs font-medium text-[#107A65] mb-3">{sentNote}</p>
      ) : null}
      {errorMessage ? (
        <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-medium border border-red-100 mb-3">
          {errorMessage}
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => void resend()}
        disabled={sending}
        className="w-full bg-[#0F2934] text-white py-3 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 disabled:bg-gray-400 flex items-center justify-center gap-2"
      >
        {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        {sending ? "Sending…" : "Send again"}
      </button>
      <button
        type="button"
        onClick={() => void signOut()}
        className="w-full text-center text-xs font-bold text-gray-400 hover:text-gray-900 uppercase tracking-widest pt-3 cursor-pointer"
      >
        Use a different email
      </button>
    </AuthLayout>
  );
}
