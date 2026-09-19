import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import { navigate } from "../../App";
import {
  applyActionCode,
  auth,
  checkActionCode,
  confirmPasswordReset,
  verifyPasswordResetCode,
} from "../../lib/firebaseClient";
import { friendlyAuthError } from "../../lib/auth-flow";
import { authActionCopy, parseAuthActionSearch } from "../../lib/auth-action";
import { clearBearerTokenCache } from "../../lib/auth-token";
import { AuthLayout } from "./AuthLayout";

const fieldClass =
  "w-full bg-gray-50 border border-gray-200 focus:border-[#107A65] rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-900 focus:outline-hidden";

export function AuthActionScreen() {
  const location = useLocation();
  const parsed = parseAuthActionSearch(location.search);
  const [status, setStatus] = useState<"ready" | "working" | "success" | "error">(
    parsed.mode && parsed.oobCode ? "ready" : "error"
  );
  const [message, setMessage] = useState(
    parsed.mode && parsed.oobCode
      ? ""
      : "This HIDI link is missing or incomplete. Request a new email from sign-in."
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    if (!parsed.mode || !parsed.oobCode || parsed.mode === "resetPassword") return;
    let cancelled = false;
    (async () => {
      setStatus("working");
      try {
        const info = await checkActionCode(auth, parsed.oobCode);
        const accountEmail = info.data.email || "";
        if (!cancelled && accountEmail) setEmail(accountEmail);
        await applyActionCode(auth, parsed.oobCode);
        if (auth.currentUser) {
          await auth.currentUser.reload();
          clearBearerTokenCache();
          await auth.currentUser.getIdToken(true);
          clearBearerTokenCache();
          window.dispatchEvent(new Event("hidi_auth_change"));
        }
        if (!cancelled) setStatus("success");
      } catch (err: unknown) {
        if (!cancelled) {
          setStatus("error");
          setMessage(friendlyAuthError(err));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [parsed.mode, parsed.oobCode]);

  useEffect(() => {
    if (parsed.mode !== "resetPassword" || !parsed.oobCode) return;
    let cancelled = false;
    verifyPasswordResetCode(auth, parsed.oobCode)
      .then((accountEmail) => {
        if (!cancelled) setEmail(accountEmail);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setStatus("error");
          setMessage(friendlyAuthError(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [parsed.mode, parsed.oobCode]);

  if (!parsed.mode) {
    return (
      <AuthLayout title="Link not valid" subtitle={message}>
        <GoToLogin />
      </AuthLayout>
    );
  }

  const copy = authActionCopy(parsed.mode);

  if (status === "error") {
    return (
      <AuthLayout title="This link expired" subtitle={message}>
        <GoToLogin label="Back to sign in" />
      </AuthLayout>
    );
  }

  if (status === "success") {
    const verified = Boolean(auth.currentUser?.emailVerified);
    const next =
      parsed.mode === "verifyEmail" ? (verified ? "/onboarding" : "/login") : "/login";
    const label =
      parsed.mode === "verifyEmail" && verified ? "Continue setup" : "Sign in to HIDI";
    return (
      <AuthLayout title="Done" subtitle={copy.success}>
        {email ? <p className="text-xs text-gray-500 mb-3">Account: {email}</p> : null}
        <GoToLogin label={label} to={next} />
      </AuthLayout>
    );
  }

  if (parsed.mode === "resetPassword") {
    return (
      <AuthLayout title={copy.title} subtitle={email ? `Resetting ${email}` : copy.subtitle}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (password.length < 6) {
              setMessage("Password must be at least 6 characters.");
              return;
            }
            if (password !== confirm) {
              setMessage("Passwords do not match.");
              return;
            }
            setStatus("working");
            setMessage("");
            try {
              await confirmPasswordReset(auth, parsed.oobCode, password);
              setStatus("success");
            } catch (err: unknown) {
              setStatus("error");
              setMessage(friendlyAuthError(err));
            }
          }}
        >
          {message ? (
            <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-medium border border-red-100">
              {message}
            </div>
          ) : null}
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
            autoComplete="new-password"
            className={fieldClass}
          />
          <input
            type="password"
            required
            minLength={6}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Confirm password"
            autoComplete="new-password"
            className={fieldClass}
          />
          <button
            type="submit"
            disabled={status === "working"}
            className="w-full bg-[#0F2934] text-white py-3 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 disabled:bg-gray-400"
          >
            {status === "working" ? "Saving…" : "Save new password"}
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={copy.title} subtitle={copy.subtitle}>
      <div className="flex justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-[#107A65]" />
      </div>
    </AuthLayout>
  );
}

function GoToLogin({ label = "Sign in to HIDI", to = "/login" }: { label?: string; to?: string }) {
  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      className="w-full bg-[#0F2934] text-white py-3 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-gray-800 flex items-center justify-center gap-2"
    >
      <CheckCircle2 className="w-4 h-4" />
      {label}
    </button>
  );
}
