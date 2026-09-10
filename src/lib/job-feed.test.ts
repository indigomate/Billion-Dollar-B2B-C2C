import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareJobsByMatch, sortJobsByMatch } from "./job-feed";

describe("sortJobsByMatch", () => {
  it("ranks higher match first, then remote over on-site", () => {
    const ranked = sortJobsByMatch([
      { matchScore: 20, remote: true, title: "low remote" },
      { matchScore: 55, remote: false, title: "high onsite" },
      { matchScore: 55, remote: true, title: "high remote" },
      { matchScore: 40, remoteFlag: true, title: "mid" },
    ]);
    assert.deepEqual(
      ranked.map((j) => j.title),
      ["high remote", "high onsite", "mid", "low remote"]
    );
  });

  it("treats missing scores as lowest", () => {
    assert.ok(compareJobsByMatch({ matchScore: 10 }, {}) < 0);
    assert.ok(compareJobsByMatch({}, { matchScore: 10 }) > 0);
  });
});
