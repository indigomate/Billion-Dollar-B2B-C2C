import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { REPORT_DISCLAIMER } from "./types";
import { sanitizeDeepReport, sanitizeTailoredCv } from "./sanitize-generated";

describe("sanitize generated placement payloads", () => {
  it("turns HTML dossier fields into readable text", () => {
    const report = sanitizeDeepReport({
      matchScore: 61,
      verdict: "maybe",
      verdictSummary: "<p>Strong overlap for this corridor listing.</p>",
      mustHaves: ["<li>Unterstützung bei Deal-Screening</li>", "<h2> </h2>"],
      disclaimer: "<em>Confirm the listing.</em>",
    });
    assert.equal(report.verdictSummary.includes("<"), false);
    assert.match(report.verdictSummary, /Strong overlap/);
    assert.deepEqual(report.mustHaves, ["Unterstützung bei Deal-Screening"]);
    assert.equal(report.disclaimer.includes("<em>"), false);
    assert.equal(report.generatedBy, "rules");
  });

  it("strips tags from tailored CV fields used in downloads", () => {
    const cv = sanitizeTailoredCv({
      fullName: "<b>Ada Example</b>",
      headline: "<h1>Frontend Engineer</h1>",
      summary: "<p>Ships product UI.</p>",
      skills: ["<strong>React</strong>"],
      experience: [
        {
          company: "Nile Health",
          title: "<em>Engineer</em>",
          dates: "2022 — 2025",
          bullets: ["<li>Shipped the patient dashboard used by 12 clinics.</li>"],
        },
      ],
      generatedBy: "gemini",
    });
    assert.equal(cv.fullName, "Ada Example");
    assert.equal(cv.headline, "Frontend Engineer");
    assert.equal(cv.summary, "Ships product UI.");
    assert.deepEqual(cv.skills, ["React"]);
    assert.equal(cv.experience[0]?.title, "Engineer");
    assert.equal(cv.experience[0]?.bullets[0]?.includes("<"), false);
    assert.equal(cv.generatedBy, "gemini");
    assert.equal(REPORT_DISCLAIMER.includes("HIDI"), true);
  });
});
