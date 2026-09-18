import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareJobsByMatch, sortJobsByMatch, jobDedupeKey, dedupeJobsForFeed, jobCardDescription, plainJobText } from "./job-feed";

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

describe("dedupeJobsForFeed", () => {
  it("collapses the same title and company even when cities and sources differ", () => {
    const unique = dedupeJobsForFeed([
      { title: "Senior Backend Engineer (m/w/d)", company: "CarOnSale", url: "berlin" },
      { title: "Senior Backend Engineer (m/w/d)", company: "CarOnSale", url: "munich" },
      { title: "Senior Backend Engineer", company: "Other Co", url: "other" },
    ]);
    assert.deepEqual(
      unique.map((j) => j.url),
      ["berlin", "other"]
    );
    assert.equal(
      jobDedupeKey({ title: "Kalkulator (M/W/D)", company: "4Chain Consulting" }),
      jobDedupeKey({ title: "kalkulator m w d", company: "4chain consulting" })
    );
  });
});

describe("jobCardDescription", () => {
  it("keeps short copy and trims long listings for the feed", () => {
    assert.equal(jobCardDescription("  Remote React role  "), "Remote React role");
    const long = "x".repeat(400);
    const excerpt = jobCardDescription(long, 280);
    assert.ok(excerpt.endsWith("…"));
    assert.ok(excerpt.length <= 280);
  });

  it("turns job-board HTML and encoded tags into English", () => {
    assert.equal(
      plainJobText("<p>At Tended, we create first-of-a-kind safety systems.</p>"),
      "At Tended, we create first-of-a-kind safety systems."
    );
    assert.equal(
      jobCardDescription(
        "&lt;p&gt;Cambridge, UK | Full-time | Permanent | Hybrid&lt;/p&gt;&lt;p&gt;Salary: £61,500 to £80,000 DOE&lt;/p&gt;&amp;nbsp;",
        140
      ),
      "Cambridge, UK | Full-time | Permanent | Hybrid Salary: £61,500 to £80,000 DOE"
    );
    assert.doesNotMatch(
      jobCardDescription("<p>Hello &amp;nbsp; world</p>"),
      /<|>|&lt;|&amp;|&nbsp;/
    );
  });
});
