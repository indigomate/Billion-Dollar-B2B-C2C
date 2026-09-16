import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseJobPostedAt } from "./job-posted-at";

describe("parseJobPostedAt", () => {
  it("accepts ISO strings and unix seconds", () => {
    const iso = parseJobPostedAt("2026-09-01T12:00:00.000Z");
    assert.ok(iso);
    assert.equal(iso.toISOString(), "2026-09-01T12:00:00.000Z");
    const unix = parseJobPostedAt(1693569600);
    assert.ok(unix);
    assert.equal(unix.getUTCFullYear(), 2023);
  });

  it("returns null for unusable values", () => {
    assert.equal(parseJobPostedAt("not-a-date"), null);
    assert.equal(parseJobPostedAt(""), null);
    assert.equal(parseJobPostedAt(undefined), null);
  });
});
