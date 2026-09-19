import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { signJobDigestUnsubscribeToken, verifyJobDigestUnsubscribeToken } from "./job-digest-token";

describe("job digest unsubscribe token", () => {
  it("round-trips a seeker id", () => {
    const token = signJobDigestUnsubscribeToken("uid-ada");
    assert.deepEqual(verifyJobDigestUnsubscribeToken(token), { uid: "uid-ada", purpose: "job_digest" });
  });

  it("round-trips an education opt-out", () => {
    const token = signJobDigestUnsubscribeToken("uid-ada", undefined, "education");
    assert.deepEqual(verifyJobDigestUnsubscribeToken(token), { uid: "uid-ada", purpose: "education" });
  });

  it("rejects a tampered token", () => {
    const token = signJobDigestUnsubscribeToken("uid-ada");
    assert.equal(verifyJobDigestUnsubscribeToken(`${token}x`), null);
    assert.equal(verifyJobDigestUnsubscribeToken(""), null);
  });
});
