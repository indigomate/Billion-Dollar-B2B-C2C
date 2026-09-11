import {
  auth,
  getRedirectResult,
  googleProvider,
  signInWithPopup,
  signInWithRedirect,
} from "./supabaseClient";
import { prefersRedirectAuth } from "./auth-flow";

googleProvider.setCustomParameters({ prompt: "select_account" });

export async function consumeGoogleRedirect() {
  return getRedirectResult(auth);
}

export async function signInWithGoogle() {
  if (prefersRedirectAuth()) {
    await signInWithRedirect(auth, googleProvider);
    return null;
  }
  return signInWithPopup(auth, googleProvider);
}
