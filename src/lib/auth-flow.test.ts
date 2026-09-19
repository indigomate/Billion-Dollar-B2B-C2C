import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AUTH_PROFILE_TIMEOUT_MS,
  confirmEmailContinueUrl,
  destinationAfterAuth,
  destinationAfterProfile,
  destinationForUid,
  friendlyAuthError,
  postAuthPath,
  prefersRedirectAuth,
  isLikelyNewFirebaseUser,
  mayCompleteOnboarding,
  needsEmailConfirmation,
  resolveOnboardingCompleteWrite,
  withTimeout,
} from "./auth-flow";

describe("friendlyAuthError", () => {
  it("maps common Firebase codes to short copy", () => {
    assert.equal(friendlyAuthError({ code: "auth/invalid-credential" }), "Invalid email or password.");
    assert.equal(friendlyAuthError({ code: "auth/email-already-in-use" }).includes("already"), true);
    assert.equal(friendlyAuthError({ code: "auth/popup-blocked" }).includes("email"), true);
    assert.match(friendlyAuthError({ code: "auth/expired-action-code" }), /expired/);
  });

  it("falls back to a generic message", () => {
    assert.match(friendlyAuthError({}), /Authentication failed/);
  });
});

describe("destinationAfterProfile", () => {
  it("sends finished profiles to the dashboard", () => {
    assert.deepEqual(destinationAfterProfile({ isFirstTimeOnboarding: false, role: "earner" }), {
      to: "/dashboard",
      role: "earner",
    });
  });

  it("sends first-time users to onboarding, not a second login", () => {
    assert.deepEqual(destinationAfterProfile({ isFirstTimeOnboarding: true, role: "seeker" }), {
      to: "/onboarding",
      role: "seeker",
    });
    assert.deepEqual(destinationAfterProfile(null), { to: "/onboarding", role: undefined });
  });
});

describe("postAuthPath", () => {
  it("preserves extra query params on onboarding", () => {
    const extra = new URLSearchParams("plan=pro&origin=Nigeria");
    assert.equal(
      postAuthPath({ to: "/onboarding", role: "seeker" }, extra),
      "/onboarding?plan=pro&origin=Nigeria&role=seeker"
    );
  });

  it("sends unverified new accounts to confirm-email", () => {
    assert.equal(confirmEmailContinueUrl("https://hidijobs.com"), "https://hidijobs.com/confirm-email");
    assert.equal(confirmEmailContinueUrl("https://hidijobs.com/"), "https://hidijobs.com/confirm-email");
  });
});

describe("needsEmailConfirmation", () => {
  it("blocks new unverified accounts from onboarding", () => {
    assert.equal(needsEmailConfirmation({ emailVerified: false }, { isFirstTimeOnboarding: true }), true);
    assert.equal(needsEmailConfirmation({ emailVerified: false }, null), true);
    assert.deepEqual(
      destinationAfterAuth({ uid: "u1", emailVerified: false }, { uid: "u1", isFirstTimeOnboarding: true, role: "seeker" }),
      { to: "/confirm-email" }
    );
  });

  it("lets verified and already-onboarded accounts through", () => {
    assert.equal(needsEmailConfirmation({ emailVerified: true }, { isFirstTimeOnboarding: true }), false);
    assert.equal(needsEmailConfirmation({ emailVerified: false }, { isFirstTimeOnboarding: false }), false);
    assert.deepEqual(
      destinationAfterAuth({ uid: "u1", emailVerified: true }, { uid: "u1", isFirstTimeOnboarding: true, role: "seeker" }),
      { to: "/onboarding", role: "seeker" }
    );
  });
});

describe("mayCompleteOnboarding", () => {
  it("requires a verified email unless the actor is an admin", () => {
    assert.equal(mayCompleteOnboarding({ emailVerified: false }), false);
    assert.equal(mayCompleteOnboarding({ emailVerified: true }), true);
    assert.equal(mayCompleteOnboarding({ emailVerified: false, isAdmin: true }), true);
  });
});

describe("resolveOnboardingCompleteWrite", () => {
  it("omits the complete flag so a corridor draft can still persist", () => {
    assert.deepEqual(
      resolveOnboardingCompleteWrite({ requestedFirstTime: false, emailVerified: false }),
      { refuseComplete: true }
    );
    assert.deepEqual(
      resolveOnboardingCompleteWrite({ requestedFirstTime: false, emailVerified: true }),
      { isFirstTimeOnboarding: false, refuseComplete: false }
    );
    assert.deepEqual(
      resolveOnboardingCompleteWrite({ requestedFirstTime: undefined, emailVerified: false }),
      { refuseComplete: false }
    );
  });
});

describe("destinationForUid", () => {
  it("ignores a cached profile from a different user", () => {
    assert.deepEqual(
      destinationForUid("new-uid", { uid: "old-uid", isFirstTimeOnboarding: false, role: "earner" }),
      { to: "/onboarding", role: undefined }
    );
  });

  it("uses a matching cached profile", () => {
    assert.deepEqual(
      destinationForUid("same", { uid: "same", isFirstTimeOnboarding: false, role: "seeker" }),
      { to: "/dashboard", role: "seeker" }
    );
  });
});

describe("withTimeout", () => {
  it("returns the value when the promise wins", async () => {
    const value = await withTimeout(Promise.resolve("ok"), 50);
    assert.equal(value, "ok");
  });

  it("returns null when the timer wins", async () => {
    const value = await withTimeout(new Promise<string>(() => undefined), 20);
    assert.equal(value, null);
  });
});

describe("AUTH_PROFILE_TIMEOUT_MS", () => {
  it("waits long enough for a cold Render API before assuming a returning user is new", () => {
    assert.ok(AUTH_PROFILE_TIMEOUT_MS >= 8000);
  });
});

describe("isLikelyNewFirebaseUser", () => {
  it("treats matching creation and last-sign-in times as a new account", () => {
    assert.equal(
      isLikelyNewFirebaseUser({
        metadata: { creationTime: "t1", lastSignInTime: "t1" },
      }),
      true
    );
    assert.equal(
      isLikelyNewFirebaseUser({
        metadata: { creationTime: "t1", lastSignInTime: "t2" },
      }),
      false
    );
  });
});

describe("prefersRedirectAuth", () => {
  it("returns a boolean in Node (no window)", () => {
    assert.equal(typeof prefersRedirectAuth(), "boolean");
  });
});
