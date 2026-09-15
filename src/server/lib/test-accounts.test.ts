import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getUnlimitedTokenEmails, isUnlimitedTokenEmail } from "./test-accounts";

describe("unlimited token test accounts", () => {
  it("includes the ops testers by default, case-insensitively", () => {
    assert.equal(isUnlimitedTokenEmail("judymissi@gmail.com", ""), true);
    assert.equal(isUnlimitedTokenEmail("Indianamisi@gmail.com", ""), true);
    assert.equal(isUnlimitedTokenEmail(" INDIANAMISI@GMAIL.COM ", ""), true);
  });

  it("does not exempt other seekers", () => {
    assert.equal(isUnlimitedTokenEmail("seeker@example.com", ""), false);
    assert.equal(isUnlimitedTokenEmail(null, ""), false);
    assert.equal(isUnlimitedTokenEmail("", ""), false);
  });

  it("lets the env var replace the list", () => {
    assert.deepEqual(getUnlimitedTokenEmails("qa@hidi.io, Second@Hidi.io"), ["qa@hidi.io", "second@hidi.io"]);
    assert.equal(isUnlimitedTokenEmail("judymissi@gmail.com", "qa@hidi.io"), false);
  });
});
