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

  it("shows English job copy instead of HTML tags or entities", () => {
    const messy = [
      {
        id: "job-html",
        title: "Project Controller",
        company: "Tended",
        location: "Lincoln",
        matchScore: 61,
        description: "<p>At Tended, we create first-of-a-kind safety systems using advanced technologies.</p>",
      },
      {
        id: "job-encoded",
        title: "Senior Product Marketing Manager",
        company: "Riverlane",
        location: "Cambridge",
        matchScore: 45,
        description:
          "&lt;p&gt;Cambridge, UK | Full-time | Permanent | Hybrid&lt;/p&gt;&lt;p&gt;Salary: £61,500 to £80,000 DOE&lt;/p&gt;&amp;nbsp;",
      },
    ];
    const html = buildJobDigestHtml({ jobs: messy, seeker, origin: "https://hidijobs.com" });
    const text = buildJobDigestText({ jobs: messy, seeker, origin: "https://hidijobs.com" });
    assert.match(html, /At Tended, we create first-of-a-kind safety systems/);
    assert.match(html, /Salary: £61,500 to £80,000 DOE/);
    assert.doesNotMatch(html, /&lt;p&gt;/);
    assert.doesNotMatch(html, /&amp;nbsp;/);
    assert.doesNotMatch(html, /<p>At Tended/);
    assert.match(text, /At Tended, we create first-of-a-kind safety systems/);
    assert.doesNotMatch(text, /<p>/);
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
