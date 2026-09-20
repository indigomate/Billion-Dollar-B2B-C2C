import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { jobOpportunities } from "../../../db/schema";
import { REPORT_DISCLAIMER } from "../../../lib/placement/types";
import { buildFallbackReport, mergeDeepReport } from "./report-fallback";
import type { SeekerJobProfile } from "../job-intelligence";

type JobRow = typeof jobOpportunities.$inferSelect;

function job(partial: Partial<JobRow> & Pick<JobRow, "title">): JobRow {
  return {
    id: "job-1",
    source: "remotive",
    externalId: "ext-1",
    company: "Acme",
    location: "USA",
    remoteFlag: true,
    applyUrl: "https://example.com/apply",
    description: "Required: React. Preferred: GraphQL. Software engineer role.",
    tags: ["javascript", "react"],
    postedAt: new Date(),
    createdAt: new Date(),
    occupationFamily: partial.occupationFamily ?? null,
    ...partial,
  };
}

const profile: SeekerJobProfile = {
  originCountry: "Uganda",
  destinationCountry: "United States",
  targetRole: "Software Engineer",
  skills: ["javascript", "react"],
  visaRoute: "H-1B",
  remotePreference: "any",
};

describe("fallback deep report", () => {
  it("fills every dossier section from the listing and profile", () => {
    const report = buildFallbackReport(profile, job({ title: "Frontend Engineer" }));
    assert.equal(report.generatedBy, "rules");
    assert.ok(report.matchScore > 0);
    assert.ok(report.atsKeywords.includes("react"));
    assert.ok(report.visaAndSponsorship.some((line) => line.includes("H-1B")));
    assert.ok(report.cvRewriteBrief.length > 0);
    assert.ok(report.applicationChecklist.length > 0);
    assert.equal(report.disclaimer, REPORT_DISCLAIMER);
  });

  it("uses corridor guide visa copy for Nigeria → UK instead of a generic H-1B line", () => {
    const report = buildFallbackReport(
      {
        ...profile,
        originCountry: "Nigeria",
        destinationCountry: "United Kingdom",
        visaRoute: "Health & Care Worker",
        industryTrack: "healthcare",
      },
      job({ title: "Staff Nurse" })
    );
    assert.equal(report.visaAndSponsorship.some((line) => /H-1B/.test(line)), false);
    assert.ok(report.visaAndSponsorship.some((line) => /Nigeria/.test(line) && /United Kingdom/.test(line)));
    assert.ok(report.visaAndSponsorship.some((line) => /not your immigration lawyer/.test(line)));
  });

  it("keeps heuristic visa copy when the model omits that section", () => {
    const base = buildFallbackReport(profile, job({ title: "Frontend Engineer" }));
    const merged = mergeDeepReport(base, {
      verdictSummary: "LLM summary",
      visaAndSponsorship: [],
    });
    assert.equal(merged.verdictSummary, "LLM summary");
    assert.deepEqual(merged.visaAndSponsorship, base.visaAndSponsorship);
  });

  it("copies listing requirements as text, not HTML tags", () => {
    const html = `<p>Wir stehen ganz am Anfang. Deshalb suchen wir Talente, die mitgestalten statt verwalten wollen.</p>
<h2>Aufgaben</h2>
<p>Als Founders Associate arbeitest du direkt mit den Gründern.</p>
<li>Unterstützung bei Deal-Screening, Markt- und Wettbewerbsanalysen</li>
<p> <strong>Ein Plus, aber kein Muss:</strong> </p>`;
    const report = buildFallbackReport(profile, job({ title: "Founders Associate Intern", description: html }));
    const joined = [...report.mustHaves, ...report.niceToHaves, report.verdictSummary].join("\n");
    assert.equal(joined.includes("<p>"), false);
    assert.equal(joined.includes("<h2>"), false);
    assert.equal(joined.includes("<li>"), false);
    assert.equal(joined.includes("<strong>"), false);
    assert.ok(report.mustHaves.some((line) => /Founders Associate|Deal-Screening|mitgestalten/.test(line)));
  });
});
