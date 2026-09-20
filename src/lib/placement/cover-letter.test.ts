import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCoverLetter } from "./cover-letter";

describe("cover letter", () => {
  it("mentions the role and destination corridor", () => {
    const text = buildCoverLetter({
      profile: { targetRole: "Software Engineer", destinationCountry: "Germany", skills: ["react"] },
      title: "Frontend Engineer",
      company: "Acme",
      location: "Berlin",
    });
    assert.match(text, /Frontend Engineer/);
    assert.match(text, /Germany/);
    assert.match(text, /Acme/);
  });

  it("strips HTML from a pasted insight line", () => {
    const text = buildCoverLetter({
      profile: { targetRole: "Software Engineer", destinationCountry: "Germany" },
      title: "Frontend Engineer",
      company: "Acme",
      insights: ["<p>Location aligns with your Germany target corridor.</p>"],
    });
    assert.equal(text.includes("<p>"), false);
    assert.match(text, /Location aligns with your Germany target corridor/);
  });
});
