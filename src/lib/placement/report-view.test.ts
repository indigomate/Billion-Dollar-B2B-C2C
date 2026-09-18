import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { reportToMarkdown } from "./report-markdown";
import { reportViewSections } from "./report-view";
import { REPORT_DISCLAIMER, type DeepReport } from "./types";

const sample: DeepReport = {
  matchScore: 72,
  verdict: "pursue",
  verdictSummary: "Strong stack overlap for this corridor listing.",
  roleDecoded: ["They want a frontend engineer who can ship product UI."],
  mustHaves: ["React"],
  niceToHaves: ["GraphQL"],
  atsKeywords: ["react", "typescript"],
  keywordGaps: ["graphql"],
  skillHits: ["javascript"],
  gaps: ["Add GraphQL evidence."],
  cvRewriteBrief: ["Mirror React and TypeScript in the headline."],
  outreachAngles: ["Lead with a shipped UI metric."],
  companyRead: ["Product-led remote team."],
  compensation: ["Band not listed — research corridor norms."],
  visaAndSponsorship: ["Confirm US hiring eligibility on the posting."],
  workSetup: ["Remote."],
  interviewLoop: ["Recruiter screen, then a practical UI exercise."],
  redFlags: [],
  applicationChecklist: ["Tailor CV", "Open listing"],
  insiderNextStep: ["Pair this with a corridor blueprint if you have one."],
  disclaimer: REPORT_DISCLAIMER,
  generatedBy: "rules",
};

describe("deep report view", () => {
  it("skips empty arrays and keeps warn tone on gaps", () => {
    const sections = reportViewSections(sample);
    assert.equal(sections.some((s) => s.id === "flags"), false);
    assert.equal(sections.find((s) => s.id === "gaps")?.tone, "warn");
  });

  it("strips leaked HTML from saved dossier bullets", () => {
    const sections = reportViewSections({
      ...sample,
      mustHaves: ["<p>Wir stehen ganz am Anfang. Deshalb suchen wir Talente.</p>", "<h2>Aufgaben</h2>"],
    });
    const must = sections.find((s) => s.id === "must");
    assert.ok(must);
    assert.equal(must?.bullets.some((b) => b.includes("<")), false);
    assert.ok(must?.bullets.some((b) => b.includes("Wir stehen ganz am Anfang")));
  });

  it("renders a downloadable markdown dossier", () => {
    const md = reportToMarkdown(sample, "Frontend at Acme");
    assert.match(md, /# Frontend at Acme/);
    assert.match(md, /\*\*Fit verdict:\*\* Pursue/);
    assert.match(md, /## CV rewrite brief/);
    assert.match(md, /Disclaimer/);
  });
});
