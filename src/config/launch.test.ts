import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  EARNER_SIGNUP_LOCK_COPY,
  LEGAL_SIGNUP_LOCK_COPY,
  SIGNUP_LOCK_BADGE,
  isPublicSignupRole,
  publicSignupRole,
  resolveInsertAccountType,
  resolveWritableAccountType,
} from "./launch";

describe("launch account types", () => {
  it("blocks public earner and legal signup", () => {
    assert.equal(isPublicSignupRole("seeker"), true);
    assert.equal(isPublicSignupRole("earner"), false);
    assert.equal(isPublicSignupRole("legal_partner"), false);
    assert.equal(publicSignupRole("earner"), null);
    assert.equal(publicSignupRole("seeker"), "seeker");
  });

  it("creates new accounts as seekers even if the client asks for earner", () => {
    assert.equal(resolveInsertAccountType("earner"), "seeker");
    assert.equal(resolveInsertAccountType("legal_partner"), "seeker");
    assert.equal(resolveInsertAccountType("seeker"), "seeker");
  });

  it("lets an existing earner keep that type", () => {
    assert.equal(resolveWritableAccountType("earner", "earner"), "earner");
    assert.equal(resolveWritableAccountType("earner", "seeker"), "seeker");
    assert.equal(resolveWritableAccountType("seeker", "earner"), "seeker");
    assert.equal(resolveWritableAccountType("legal_partner", "legal_partner"), "legal_partner");
    assert.equal(resolveWritableAccountType("seeker", "legal_partner"), "seeker");
  });

  it("describes a temporary lock, not a deleted desk", () => {
    assert.equal(SIGNUP_LOCK_BADGE, "Temporarily locked");
    assert.match(EARNER_SIGNUP_LOCK_COPY, /temporarily locked/i);
    assert.match(EARNER_SIGNUP_LOCK_COPY, /onboards earners ourselves/);
    assert.match(EARNER_SIGNUP_LOCK_COPY, /keep their workspace/);
    assert.match(LEGAL_SIGNUP_LOCK_COPY, /temporarily locked/i);
    assert.match(LEGAL_SIGNUP_LOCK_COPY, /onboards licensed partners ourselves/);
    assert.match(LEGAL_SIGNUP_LOCK_COPY, /keep their desk/);
  });
});
