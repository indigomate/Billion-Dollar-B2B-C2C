import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cvToMarkdown } from "./cv-markdown";
import { emptyTailoredCv } from "./defaults";

describe("cv markdown", () => {
  it("keeps employers and dates in the exported document", () => {
    const cv = emptyTailoredCv({
      fullName: "Ada Example",
      headline: "Frontend Engineer",
      summary: "Ships product UI.",
      skills: ["React"],
      experience: [
        {
          company: "Nile Health",
          title: "Engineer",
          dates: "2022 — 2025",
          bullets: ["Shipped the patient dashboard used by 12 clinics."],
        },
      ],
    });
    const md = cvToMarkdown(cv);
    assert.match(md, /Ada Example/);
    assert.match(md, /Nile Health/);
    assert.match(md, /2022 — 2025/);
    assert.match(md, /must not invent/);
  });
});
