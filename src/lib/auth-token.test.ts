import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bearerNeedsVerifiedRefresh, jwtEmailVerified } from "./auth-token-claims";

function fakeJwt(payload: Record<string, unknown>): string {
  const json = JSON.stringify(payload);
  const b64 = Buffer.from(json).toString("base64url");
  return `hdr.${b64}.sig`;
}

describe("jwtEmailVerified", () => {
  it("reads the Firebase email_verified claim", () => {
    assert.equal(jwtEmailVerified(fakeJwt({ email_verified: false })), false);
    assert.equal(jwtEmailVerified(fakeJwt({ email_verified: true })), true);
    assert.equal(jwtEmailVerified(fakeJwt({ sub: "u1" })), null);
    assert.equal(jwtEmailVerified("not-a-jwt"), null);
  });
});

describe("bearerNeedsVerifiedRefresh", () => {
  it("refreshes a stale unverified token after the client user is verified", () => {
    const stale = fakeJwt({ email_verified: false });
    assert.equal(bearerNeedsVerifiedRefresh(stale, true), true);
    assert.equal(bearerNeedsVerifiedRefresh(fakeJwt({ email_verified: true }), true), false);
    assert.equal(bearerNeedsVerifiedRefresh(stale, false), false);
    assert.equal(bearerNeedsVerifiedRefresh(null, true), true);
    assert.equal(bearerNeedsVerifiedRefresh(null, false), false);
  });
});
