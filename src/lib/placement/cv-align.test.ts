import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildIndustryCv,
  evidencedSkills,
  jdAlignment,
  lockInventedNumbers,
  lockTailoredCvToSource,
  phraseInSource,
} from "./cv-align";
import { emptyParsedCv } from "./defaults";
import type { DeepReport } from "./types";

const parsed = emptyParsedCv(`Ada Example
ada@example.com
Frontend Engineer

Summary
Product engineer who shipped React dashboards for 12 clinics.

Skills
React, TypeScript, Node.js

Experience
Engineer — Nile Health
2022 — 2025
- Shipped the patient dashboard used by 12 clinics
- Cut intake form time by 30%
`);
parsed.fullName = "Ada Example";
parsed.contact = "ada@example.com";
parsed.headline = "Frontend Engineer";
parsed.summary = "Product engineer who shipped React dashboards for 12 clinics.";
parsed.skills = ["React", "TypeScript", "Node.js"];
parsed.experience = [
  {
    title: "Engineer",
    company: "Nile Health",
    dates: "2022 — 2025",
    bullets: ["Shipped the patient dashboard used by 12 clinics", "Cut intake form time by 30%"],
  },
];
parsed.education = ["BSc Computer Science, Makerere University"];

const report: DeepReport = {
  matchScore: 72,
  verdict: "pursue",
  verdictSummary: "Strong frontend overlap.",
  roleDecoded: ["Frontend Engineer at Acme building patient tooling."],
  mustHaves: ["React production experience", "TypeScript"],
  niceToHaves: ["GraphQL"],
  atsKeywords: ["React", "TypeScript", "GraphQL", "accessibility"],
  keywordGaps: ["GraphQL", "accessibility"],
  skillHits: ["React", "TypeScript"],
  gaps: ["GraphQL not listed"],
  cvRewriteBrief: ["Lead with React clinic dashboards."],
  outreachAngles: [],
  companyRead: [],
  compensation: [],
  visaAndSponsorship: [],
  workSetup: [],
  interviewLoop: [],
  redFlags: [],
  applicationChecklist: [],
  insiderNextStep: [],
  disclaimer: "",
  generatedBy: "rules",
};

describe("cv alignment", () => {
  it("treats JD keywords as evidenced only when they appear on the source CV", () => {
    assert.equal(phraseInSource("React", "react typescript"), true);
    assert.equal(phraseInSource("GraphQL", parsed.rawText), false);
    const skills = evidencedSkills(parsed, report);
    assert.ok(skills.includes("React"));
    assert.equal(skills.includes("GraphQL"), false);
  });

  it("strips numbers that are not on the source CV", () => {
    assert.equal(lockInventedNumbers("Grew revenue 400% to $9m", parsed.rawText), "Grew revenue [add metric] to [add metric]");
    assert.equal(lockInventedNumbers("Used by 12 clinics", parsed.rawText).includes("12"), true);
  });

  it("builds an industry CV that keeps Nile Health and the 12-clinic metric", () => {
    const cv = buildIndustryCv(parsed, report, "Frontend Engineer", "Acme");
    assert.equal(cv.experience[0]?.company, "Nile Health");
    assert.equal(cv.experience[0]?.dates, "2022 — 2025");
    assert.match(cv.experience[0]?.bullets.join(" ") || "", /12 clinics/);
    assert.match(cv.headline, /Frontend Engineer/);
    assert.equal(cv.skills.includes("GraphQL"), false);
    assert.match(cv.summary, /React/);
  });

  it("drops invented employers and fake metrics from an LLM draft", () => {
    const locked = lockTailoredCvToSource(
      {
        ...buildIndustryCv(parsed, report, "Frontend Engineer", "Acme"),
        experience: [
          {
            company: "Google",
            title: "Staff Engineer",
            dates: "2018 — 2024",
            bullets: ["Scaled ads revenue $40m", "Shipped the patient dashboard used by 12 clinics"],
          },
          {
            company: "Invented Corp",
            title: "VP",
            dates: "2016 — 2018",
            bullets: ["Led 200 people"],
          },
        ],
        skills: ["React", "GraphQL", "Kubernetes"],
      },
      parsed,
      report,
      "gemini"
    );
    assert.equal(locked.experience.length, 1);
    assert.equal(locked.experience[0]?.company, "Nile Health");
    assert.equal(locked.experience[0]?.dates, "2022 — 2025");
    assert.equal(locked.experience[0]?.bullets.some((b) => b.includes("$40m")), false);
    assert.equal(locked.skills.includes("Kubernetes"), false);
    assert.equal(locked.education[0]?.includes("Makerere"), true);
    const align = jdAlignment(locked, parsed, report);
    assert.ok(align.keywordHits.includes("React"));
    assert.ok(align.keywordGaps.includes("GraphQL"));
  });
});
