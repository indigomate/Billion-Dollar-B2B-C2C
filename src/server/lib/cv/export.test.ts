import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emptyTailoredCv } from "../../../lib/placement/defaults";
import { cvToDocx, cvToPdf } from "./export";
import { extractCvText } from "./extract-text";

const cv = emptyTailoredCv({
  fullName: "Rudo Chikwanha",
  headline: "Registered Nurse · NMC-registered",
  contact: "rudo@example.com · linkedin.com/in/rudo",
  location: "Bulawayo, Zimbabwe",
  summary:
    "Registered nurse with seven years of acute care experience across two regional hospitals, moving to the United Kingdom on the Health and Care Worker visa.",
  skills: ["Acute care", "Triage", "IV therapy", "Wound care", "Patient education", "EPR systems"],
  experience: [
    {
      title: "Senior Staff Nurse",
      company: "Mpilo Central Hospital",
      dates: "Jan 2019 — Present",
      bullets: ["Led a 12-bed acute ward, cutting pressure-injury incidents 35% in a year.", "Trained 20 new nurses on triage protocols."],
    },
  ],
  education: ["Diploma in General Nursing, Mpilo School of Nursing, 2016"],
  extras: ["Languages: English, Ndebele, Shona"],
});

describe("cv export", () => {
  it("writes a PDF whose text round-trips through the extractor", async () => {
    const pdf = await cvToPdf(cv);
    assert.ok(pdf.length > 1000);
    assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
    const back = await extractCvText({ fileName: "cv.pdf", buffer: pdf });
    assert.match(back.text, /Rudo Chikwanha/);
    assert.match(back.text, /Mpilo Central Hospital/);
    assert.match(back.text, /Jan 2019 — Present/);
    assert.match(back.text, /35%/);
  });

  it("writes a .docx the extractor can read back", async () => {
    const docx = await cvToDocx(cv);
    assert.equal(docx.subarray(0, 2).toString(), "PK");
    const back = await extractCvText({ fileName: "cv.docx", buffer: docx });
    assert.match(back.text, /Senior Staff Nurse/);
    assert.match(back.text, /Diploma in General Nursing/);
  });
});
