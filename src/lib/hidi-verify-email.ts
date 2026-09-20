import type { User } from "firebase/auth";
import { getApiUrl } from "./api-config";
import { confirmEmailContinueUrl } from "./auth-flow";
import { sendEmailVerification } from "./firebaseClient";

/** Prefer HIDI-branded mail; fall back to Firebase SMTP if the API cannot send. */
export async function sendHidiVerification(user: User): Promise<boolean> {
  try {
    const token = await user.getIdToken();
    const res = await fetch(getApiUrl("/api/auth/verify-email"), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) return true;
    await sendEmailVerification(user, {
      url: confirmEmailContinueUrl(window.location.origin),
      handleCodeInApp: true,
    });
    return true;
  } catch {
    return false;
  }
}
