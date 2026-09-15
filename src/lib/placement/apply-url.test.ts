import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isUsableApplyUrl, usableApplyUrl } from "./apply-url";

describe("isUsableApplyUrl", () => {
  it("accepts http(s) employer listings", () => {
    assert.equal(isUsableApplyUrl("https://example.com/jobs/1"), true);
    assert.equal(isUsableApplyUrl("http://jobs.example.org/apply"), true);
  });

  it("rejects missing, hash, and non-http values", () => {
    assert.equal(isUsableApplyUrl(""), false);
    assert.equal(isUsableApplyUrl("#"), false);
    assert.equal(isUsableApplyUrl("#apply"), false);
    assert.equal(isUsableApplyUrl("javascript:alert(1)"), false);
    assert.equal(isUsableApplyUrl("/relative"), false);
    assert.equal(usableApplyUrl("#"), null);
    assert.equal(usableApplyUrl(" https://arbeitnow.com/job/x "), "https://arbeitnow.com/job/x");
  });
});
