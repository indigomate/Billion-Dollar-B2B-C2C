import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emptyTailoredCv } from "../placement/defaults";
import { cvHasContent, cvWordCount, scoreCvHealth } from "./health";

const bullets = [
  "Led migration of 14 services to Kubernetes, cutting deploy time 40%.",
  "Mentored 6 engineers; team shipped 3 releases per month.",
  "Reduced cloud spend by £120k a year through rightsizing.",
];

function strongCv() {
  return emptyTailoredCv({
    fullName: "Tendai Moyo",
    headline: "Senior Software Engineer · Cloud & DevOps",
    contact: "tendai@example.com · linkedin.com/in/tendai",
    summary:
      "Senior software engineer with eight years building cloud platforms for fintech and health teams. I lead migrations, own reliability, and coach engineers. Relocating from Zimbabwe to the United Kingdom on the Skilled Worker route.",
    skills: ["TypeScript", "Node.js", "Kubernetes", "AWS", "Terraform", "PostgreSQL", "React", "CI/CD", "DevOps", "Cloud"],
    experience: [
      { title: "Senior Software Engineer", company: "Econet", dates: "Mar 2020 — Present", bullets },
      { title: "Software Engineer", company: "Cassava", dates: "2016 — 2020", bullets },
      { title: "Junior Developer", company: "Startup", dates: "2014 — 2016", bullets },
    ],
    education: ["BSc Computer Science, University of Zimbabwe, 2014"],
    extras: ["AWS Solutions Architect Associate"],
  });
}

describe("cv health", () => {
  it("scores a complete, quantified CV as strong", () => {
    const health = scoreCvHealth(strongCv(), {
      targetRole: "Software Engineer",
      track: "it",
      destination: "United Kingdom",
    });
    assert.ok(health.score >= 80, `score ${health.score}`);
    assert.equal(health.band, "strong");
    assert.equal(health.priorities.filter((p) => p.id !== "length").length, 0, JSON.stringify(health.priorities));
  });

  it("flags missing dates, numbers and contact as the top priorities", () => {
    const cv = emptyTailoredCv({
      fullName: "Someone",
      summary: "Hard worker.",
      skills: ["Excel"],
      experience: [{ title: "Clerk", company: "Shop", dates: "", bullets: ["Did filing"] }],
    });
    const health = scoreCvHealth(cv, { destination: "Canada" });
    assert.ok(health.score < 35, `score ${health.score}`);
    assert.equal(health.band, "thin");
    const ids = health.priorities.map((p) => p.id);
    assert.ok(ids.includes("quantified"));
    assert.ok(ids.includes("dates"));
    assert.ok(ids.includes("contact"));
    assert.equal(ids[0], "quantified");
  });

  it("penalises personal data in bias-screened destinations", () => {
    const cv = strongCv();
    cv.extras.push("Date of birth: 12/04/1990, married");
    const uk = scoreCvHealth(cv, { destination: "United Kingdom" });
    const check = uk.checks.find((c) => c.id === "personal-data");
    assert.ok(check && !check.ok);
    assert.equal(check.weight, 6);
    assert.match(check.label, /United Kingdom/);
  });

  it("wants the target role named in the headline or summary", () => {
    const cv = strongCv();
    cv.headline = "Professional";
    cv.summary = "Eight years of experience delivering platforms and coaching teams across two companies and several markets.";
    const health = scoreCvHealth(cv, { targetRole: "Registered Nurse" });
    assert.ok(health.priorities.some((p) => p.id === "headline-role"));
  });

  it("counts words across every section", () => {
    assert.ok(cvWordCount(strongCv()) > 120);
    assert.equal(cvHasContent(emptyTailoredCv()), false);
    assert.equal(cvHasContent(strongCv()), true);
  });
});
