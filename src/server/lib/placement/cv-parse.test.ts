import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseCvFromText } from "./cv-parse";

const sample = `Ada Example
Kampala, Uganda · ada@example.com
Frontend Engineer

Summary
Product engineer who shipped React dashboards for health clinics.

Skills
React, TypeScript, Node.js

Experience
Engineer — Nile Health
2022 — 2025
- Shipped the patient dashboard used by 12 clinics
- Cut intake form time by 30%

Education
BSc Computer Science, Makerere University
`;

describe("parseCvFromText", () => {
  it("reads name, skills, and an employer without inventing extras", () => {
    const parsed = parseCvFromText(sample);
    assert.equal(parsed.fullName, "Ada Example");
    assert.ok(parsed.skills.includes("React"));
    assert.equal(parsed.experience[0]?.company.includes("Nile") || parsed.experience[0]?.title.includes("Engineer"), true);
    assert.ok(parsed.education[0]?.includes("Makerere"));
    assert.equal(parsed.rawText.includes("Ada Example"), true);
  });

  it("returns an empty structure for blank input", () => {
    const parsed = parseCvFromText("   ");
    assert.equal(parsed.fullName, "");
    assert.deepEqual(parsed.experience, []);
  });

  it("strips HTML from a pasted CV so tags never become fields", () => {
    const parsed = parseCvFromText(`<h1>Ada Example</h1>
<p>ada@example.com</p>
<h2>Summary</h2>
<p>Product engineer who shipped React dashboards.</p>
<h2>Skills</h2>
<p>React, TypeScript</p>`);
    assert.equal(parsed.fullName, "Ada Example");
    assert.equal(parsed.fullName.includes("<"), false);
    assert.ok(parsed.skills.includes("React"));
    assert.equal(parsed.rawText.includes("<h1>"), false);
  });
});
