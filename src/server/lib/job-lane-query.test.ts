import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { corridorIlikeNeedles } from "./job-lane-query";

describe("job lane SQL needles", () => {
  it("expands the UK corridor so city listings still match", () => {
    const needles = corridorIlikeNeedles("United Kingdom").map((n) => n.toLowerCase());
    assert.ok(needles.includes("united kingdom"));
    assert.ok(needles.includes("london"));
    assert.ok(needles.includes("lincoln"));
    assert.ok(needles.includes("cambridge"));
  });

  it("returns nothing without a destination", () => {
    assert.deepEqual(corridorIlikeNeedles(""), []);
    assert.deepEqual(corridorIlikeNeedles(null), []);
  });
});
