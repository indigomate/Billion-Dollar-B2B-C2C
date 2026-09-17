import { buildIndustryCv, lockTailoredCvToSource } from "../../../lib/placement/cv-align";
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
    fullName: String(src.fullName || base.fullName || parsed.fullName),
    headline: String(src.headline || base.headline),
    summary: String(src.summary || base.summary),
    location: String(src.location || base.location),
    contact: String(src.contact || base.contact || parsed.contact),
    skills: Array.isArray(src.skills) && src.skills.length ? src.skills.map(String) : base.skills,
    experience: Array.isArray(src.experience) && src.experience.length ? src.experience : base.experience,
    education: Array.isArray(src.education) && src.education.length ? src.education.map(String) : base.education,
    extras: Array.isArray(src.extras) && src.extras.length ? src.extras.map(String) : base.extras,
    truthfulnessNote: base.truthfulnessNote,
    generatedBy: llm ? "gemini" : "rules",
  };
  return lockTailoredCvToSource(draft, parsed, report, llm ? "gemini" : "rules");
}
