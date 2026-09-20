import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareJobsByMatch, sortJobsByMatch, jobDedupeKey, dedupeJobsForFeed, jobCardDescription } from "./job-feed";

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

  it("strips job-board HTML so feed cards never show tags", () => {
    const excerpt = jobCardDescription("<p>Remote <strong>React</strong> role</p>", 280);
    assert.equal(excerpt.includes("<"), false);
    assert.equal(excerpt.includes(">"), false);
    assert.match(excerpt, /Remote React role/);
  });

  it("strips Camunda and iCIMS listing HTML from card excerpts", () => {
    const camunda = jobCardDescription(
      `<p style="min-height:1.5em"> Camunda is <strong>the enterprise platform for agentic orchestration</strong>, enabling organizations to coordi`,
      140
    );
    assert.equal(camunda.includes("<"), false);
    assert.match(camunda, /Camunda is the enterprise platform/);

    const icims = jobCardDescription(
      `&lt;div class=&quot;iCIMS_InfoMsg iCIMS_InfoMsg_Job&quot;&gt; &lt;div class=&quot;iCIMS_Expandable_Container&quot;&gt; &lt;div`,
      140
    );
    assert.equal(icims.includes("<"), false);
    assert.equal(icims.includes("&lt;"), false);
    assert.equal(icims.includes("iCIMS"), false);
  });
});
