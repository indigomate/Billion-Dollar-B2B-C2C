import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { authActionCopy, isAuthActionMode, parseAuthActionSearch } from "./auth-action";

describe("parseAuthActionSearch", () => {
  it("reads Firebase oob links", () => {
    const parsed = parseAuthActionSearch(
      "?mode=resetPassword&oobCode=TOKEN&continueUrl=https://hidijobs.com/login"
    );
    assert.equal(parsed.mode, "resetPassword");
    assert.equal(parsed.oobCode, "TOKEN");
    assert.equal(parsed.continuePath, "/login");
  });

  it("rejects unknown modes and off-site continue URLs", () => {
    assert.equal(isAuthActionMode("resetPassword"), true);
    assert.equal(isAuthActionMode("signIn"), false);
    const parsed = parseAuthActionSearch("mode=nope&oobCode=x&continueUrl=https://evil.example/phish");
    assert.equal(parsed.mode, null);
    assert.equal(parsed.continuePath, "/login");
  });
});

describe("authActionCopy", () => {
  it("covers every Firebase email action HIDI hosts", () => {
    assert.match(authActionCopy("resetPassword").title, /password/i);
    assert.match(authActionCopy("verifyEmail").title, /email/i);
    assert.match(authActionCopy("recoverEmail").title, /Restore/);
    assert.match(authActionCopy("verifyAndChangeEmail").title, /new email/i);
    assert.match(authActionCopy("revertSecondFactorAddition").title, /2-step/);
  });
});
