import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  destinationAfterProfile,
  friendlyAuthError,
  postAuthPath,
  prefersRedirectAuth,
} from "./auth-flow";

describe("friendlyAuthError", () => {
  it("maps common Firebase codes to short copy", () => {
    assert.equal(friendlyAuthError({ code: "auth/invalid-credential" }), "Invalid email or password.");
    assert.equal(friendlyAuthError({ code: "auth/email-already-in-use" }).includes("already"), true);
    assert.equal(friendlyAuthError({ code: "auth/popup-blocked" }).includes("blocked"), true);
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
});

describe("prefersRedirectAuth", () => {
  it("returns a boolean in Node (no window)", () => {
    assert.equal(typeof prefersRedirectAuth(), "boolean");
  });
});
