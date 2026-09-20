import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { withTimeout } from "./with-timeout";

describe("withTimeout", () => {
  it("resolves when the work finishes in time", async () => {
    const value = await withTimeout(Promise.resolve("ok"), 50, "fast");
    assert.equal(value, "ok");
  });

  it("rejects hung work so Gemini cannot pin a request forever", async () => {
    await assert.rejects(
      withTimeout(new Promise(() => undefined), 20, "gemini"),
      /gemini timed out after 20ms/
    );
  });
});
