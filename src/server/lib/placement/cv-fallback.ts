import { buildIndustryCv, lockTailoredCvToSource } from "../../../lib/placement/cv-align";
import { sanitizeGeneratedLines, sanitizeGeneratedText } from "../../../lib/plain-text";
import { sanitizeTailoredCv } from "../../../lib/placement/sanitize-generated";
import type { ParsedCv, TailoredCvDocument } from "../../../lib/placement/types";
import type { DeepReport } from "../../../lib/placement/types";

export function buildRulesTailoredCv(
  parsed: ParsedCv,
  report: DeepReport,
  jobTitle: string,
  company: string
): TailoredCvDocument {
  return buildIndustryCv(parsed, report, jobTitle, company);
}

export function mergeTailoredCv(
  base: TailoredCvDocument,
  llm: Partial<TailoredCvDocument> | null | undefined,
  parsed: ParsedCv,
  report: DeepReport
): TailoredCvDocument {
  const src = llm || {};
  const draft: TailoredCvDocument = {
    ...base,
    fullName: sanitizeGeneratedText(src.fullName || base.fullName || parsed.fullName),
    headline: sanitizeGeneratedText(src.headline || base.headline),
    summary: sanitizeGeneratedText(src.summary || base.summary),
    location: sanitizeGeneratedText(src.location || base.location),
    contact: sanitizeGeneratedText(src.contact || base.contact || parsed.contact),
    skills: Array.isArray(src.skills) && src.skills.length ? sanitizeGeneratedLines(src.skills) : base.skills,
    experience: Array.isArray(src.experience) && src.experience.length ? src.experience : base.experience,
    education: Array.isArray(src.education) && src.education.length ? sanitizeGeneratedLines(src.education) : base.education,
    extras: Array.isArray(src.extras) && src.extras.length ? sanitizeGeneratedLines(src.extras) : base.extras,
    truthfulnessNote: base.truthfulnessNote,
    generatedBy: llm ? "gemini" : "rules",
  };
  return sanitizeTailoredCv(lockTailoredCvToSource(draft, parsed, report, llm ? "gemini" : "rules"));
}
