import { getAuth } from "firebase-admin/auth";
import { getFirebaseAdmin } from "../../lib/firebaseAdmin";
import { CONFIRM_EMAIL_PATH } from "../../lib/auth-flow";
import {
  passwordResetEmailBodies,
  publicAppOrigin,
  rewriteFirebaseActionLink,
  verifyEmailBodies,
} from "../../lib/hidi-email";
import { dispatchTransactionalEmail } from "./email";

function actionCodeSettings(continuePath = "/login") {
  return {
    url: `${publicAppOrigin()}${continuePath}`,
    handleCodeInApp: true,
  };
}

export type AuthEmailSendResult = "delivered" | "missing_user" | "fallback";

export async function sendHidiPasswordResetEmail(email: string): Promise<AuthEmailSendResult> {
  const admin = getFirebaseAdmin();
  if (!admin) return "fallback";
  try {
    const generated = await getAuth(admin).generatePasswordResetLink(email, actionCodeSettings());
    const bodies = passwordResetEmailBodies(rewriteFirebaseActionLink(generated));
    const emailLog = await dispatchTransactionalEmail({
      to: email,
      subject: bodies.subject,
      body: bodies.text,
      html: bodies.html,
      type: "password_reset",
    });
    return emailLog.status === "delivered" ? "delivered" : "fallback";
  } catch (err: unknown) {
    const code = typeof err === "object" && err && "code" in err ? String((err as { code?: string }).code) : "";
    if (code.includes("user-not-found") || code.includes("USER_NOT_FOUND")) return "missing_user";
    console.error("[AUTH_EMAIL] password reset failed:", err);
    return "fallback";
  }
}

export async function sendHidiVerifyEmail(email: string): Promise<AuthEmailSendResult> {
  const admin = getFirebaseAdmin();
  if (!admin) return "fallback";
  try {
    const generated = await getAuth(admin).generateEmailVerificationLink(email, actionCodeSettings(CONFIRM_EMAIL_PATH));
    const bodies = verifyEmailBodies(rewriteFirebaseActionLink(generated));
    const emailLog = await dispatchTransactionalEmail({
      to: email,
      subject: bodies.subject,
      body: bodies.text,
      html: bodies.html,
      type: "verify_email",
    });
    return emailLog.status === "delivered" ? "delivered" : "fallback";
  } catch (err: unknown) {
    const code = typeof err === "object" && err && "code" in err ? String((err as { code?: string }).code) : "";
    if (code.includes("user-not-found") || code.includes("USER_NOT_FOUND")) return "missing_user";
    console.error("[AUTH_EMAIL] verify email failed:", err);
    return "fallback";
  }
}
