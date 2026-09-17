import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  APPLY_TOKEN_COST,
  DIGEST_MIN_MATCH_SCORE,
  JOB_DIGEST_INTERVAL_MS,
  buildJobDigestHtml,
  buildJobDigestText,
  digestNeedsUpgrade,
  digestSubject,
  isDigestEmailAddress,
  jobDigestIsDue,
  jobDigestPath,
  pickDigestJobs,
} from "./job-digest";

describe("job digest cadence", () => {
  it("is due when nothing has been sent yet", () => {
    assert.equal(jobDigestIsDue(null), true);
  });

  it("waits three days after a send", () => {
    const now = Date.parse("2026-09-17T12:00:00Z");
    assert.equal(jobDigestIsDue(new Date(now - JOB_DIGEST_INTERVAL_MS + 60_000), now), false);
    assert.equal(jobDigestIsDue(new Date(now - JOB_DIGEST_INTERVAL_MS - 1), now), true);
  });
});

describe("pickDigestJobs", () => {
  it("skips already emailed jobs and weak matches", () => {
    const picked = pickDigestJobs(
      [
        { id: "a", title: "Nurse", matchScore: 12 },
        { id: "b", title: "Staff Nurse", matchScore: 70 },
        { id: "c", title: "RN", matchScore: 55 },
        { id: "d", title: "Carer", matchScore: 40 },
      ],
      ["b"]
    );
    assert.deepEqual(
      picked.map((j) => j.id),
      ["c", "d"]
    );
    assert.ok(DIGEST_MIN_MATCH_SCORE > 12);
  });
});

describe("digest copy", () => {
  const jobs = [
    {
      id: "job-1",
      title: "Registered Nurse",
      company: "NHS Trust",
      location: "London",
      matchScore: 72,
      description: "Band 5 adult nursing on a sponsored Skilled Worker visa.",
    },
  ];
  const seeker = {
    fullName: "Ada Okonkwo",
    origin: "Nigeria",
    destination: "United Kingdom",
    targetRole: "Registered Nurse",
    spendableTokens: 8,
  };

  it("names the corridor and deep-links into a paid report", () => {
    const subject = digestSubject(jobs, seeker);
    assert.match(subject, /Nigeria → United Kingdom/);
    const text = buildJobDigestText({ jobs, seeker, origin: "https://hidijobs.com" });
    assert.match(text, /Hi Ada/);
    assert.ok(text.includes(jobDigestPath("job-1")));
    assert.match(text, /panel=report/);
    assert.match(text, /from=digest/);
    assert.match(text, /Starter/);
    const html = buildJobDigestHtml({ jobs, seeker, origin: "https://hidijobs.com" });
    assert.match(html, /clicktracking="off"/);
    assert.match(html, /72% match/);
    assert.match(html, /Open \+ report/);
  });

  it("only asks for an upgrade when an apply no longer fits the grant", () => {
    assert.equal(digestNeedsUpgrade(APPLY_TOKEN_COST), false);
    assert.equal(digestNeedsUpgrade(APPLY_TOKEN_COST - 1), true);
    assert.equal(digestNeedsUpgrade(null), false);
  });

  it("drops stub and example inboxes", () => {
    assert.equal(isDigestEmailAddress("ada@hidijobs.com"), true);
    assert.equal(isDigestEmailAddress("uid@hidijobs.local"), false);
    assert.equal(isDigestEmailAddress("qa@example.com"), false);
  });
});
