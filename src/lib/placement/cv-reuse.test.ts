import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldReuseSavedCv } from "./cv-reuse";

describe("shouldReuseSavedCv", () => {
  it("reuses when the seeker reopens without new source text", () => {
    assert.equal(shouldReuseSavedCv("Jane Doe\nEngineer at Acme"), true);
    assert.equal(shouldReuseSavedCv("Jane Doe\nEngineer at Acme", "   "), true);
  });

  it("reuses when the pasted CV is unchanged (UI always sends sourceText)", () => {
    const source = "Jane Doe\nEngineer at Acme 2019-2024";
    assert.equal(shouldReuseSavedCv(source, source), true);
  });

  it("does not reuse when the source CV changed or nothing is saved", () => {
    assert.equal(shouldReuseSavedCv(undefined, "enough text to generate"), false);
    assert.equal(shouldReuseSavedCv("", "enough text to generate"), false);
    assert.equal(shouldReuseSavedCv("old cv text here", "new cv text here"), false);
  });
});
