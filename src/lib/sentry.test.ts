import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fireSentryTestError, sentryDsn } from "./sentry";

describe("sentry client helpers", () => {
  it("reads an empty DSN when Vite env is unset", () => {
    assert.equal(sentryDsn(), "");
  });

  it("throws the Sentry verification error after logging", () => {
    assert.throws(() => fireSentryTestError(), (err: unknown) => {
      assert.ok(err instanceof Error);
      assert.equal(err.message, "This is your first error!");
      return true;
    });
  });
});
