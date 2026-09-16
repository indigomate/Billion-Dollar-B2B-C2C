import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blueprintStatusLabel,
  hasBlueprintErrors,
  isEditableBlueprintStatus,
  normalizeWhatsInside,
  validateBlueprintSubmission,
  type BlueprintSubmissionInput,
} from "./blueprint-submission";

const year = new Date().getFullYear();

const valid: BlueprintSubmissionInput = {
  role_title: "Junior Software Engineer",
  company_name: "Allegro",
  destination_country: "Poland",
  industry_track: "Software & IT",
  description_text: "x".repeat(220),
  token_price: "49",
  blueprint_document_url: "https://files.hidijobs.com/bp.pdf",
  submission: {
    origin_country: "Nigeria",
    visa_route: "Poland Type A work permit",
    year_placed: year - 1,
    experience_level: "Entry / graduate (0–2 yrs)",
    work_mode: "Hybrid",
    salary_band: "PLN 9k–12k gross",
    timeline_weeks: 12,
    whats_inside: ["ATS CV template", "Recruiter outreach script", "Interview loop breakdown"],
    proof_url: "https://linkedin.com/in/someone",
    proof_note: "",
    sponsorship_required: true,
  },
};

test("a complete submission passes and is normalised", () => {
  const { errors, submission, price } = validateBlueprintSubmission(valid);
  assert.deepEqual(errors, {});
  assert.equal(hasBlueprintErrors(errors), false);
  assert.equal(price, 49);
  assert.equal(submission.whats_inside.length, 3);
  assert.equal(submission.sponsorship_required, true);
});

test("thin listings are rejected field by field", () => {
  const { errors } = validateBlueprintSubmission({
    role_title: "",
    company_name: "",
    destination_country: "",
    industry_track: "",
    description_text: "short",
    token_price: "5",
    blueprint_document_url: "",
    submission: {},
  });
  for (const key of [
    "role_title",
    "company_name",
    "destination_country",
    "industry_track",
    "description_text",
    "token_price",
    "blueprint_document_url",
    "origin_country",
    "visa_route",
    "year_placed",
    "experience_level",
    "work_mode",
    "salary_band",
    "timeline_weeks",
    "whats_inside",
    "proof_url",
  ] as const) {
    assert.ok(errors[key], `${key} should error`);
  }
});

test("proof and document must be real https links", () => {
  const { errors } = validateBlueprintSubmission({
    ...valid,
    blueprint_document_url: "#",
    submission: { ...valid.submission, proof_url: "not a url" },
  });
  assert.ok(errors.blueprint_document_url);
  assert.ok(errors.proof_url);
});

test("placement year must be recent and not in the future", () => {
  assert.ok(validateBlueprintSubmission({ ...valid, submission: { ...valid.submission, year_placed: year + 1 } }).errors.year_placed);
  assert.ok(validateBlueprintSubmission({ ...valid, submission: { ...valid.submission, year_placed: year - 11 } }).errors.year_placed);
});

test("whats_inside accepts newline text, strips bullets, dedupes", () => {
  assert.deepEqual(normalizeWhatsInside("- CV template\n• CV template\n* Outreach script\n\n"), [
    "CV template",
    "Outreach script",
  ]);
});

test("status labels and editability", () => {
  assert.equal(blueprintStatusLabel("pending").label, "Under review");
  assert.equal(blueprintStatusLabel("active").label, "Live in marketplace");
  assert.equal(blueprintStatusLabel("rejected").label, "Needs changes");
  assert.equal(isEditableBlueprintStatus("rejected"), true);
  assert.equal(isEditableBlueprintStatus("pending"), true);
  assert.equal(isEditableBlueprintStatus("active"), false);
  assert.equal(isEditableBlueprintStatus("archived"), false);
});
