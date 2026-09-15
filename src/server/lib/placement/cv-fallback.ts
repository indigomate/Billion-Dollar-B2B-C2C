import { emptyTailoredCv } from "../../../lib/placement/defaults";
import type { ParsedCv, TailoredCvDocument } from "../../../lib/placement/types";
import type { DeepReport } from "../../../lib/placement/types";

export function buildRulesTailoredCv(
  parsed: ParsedCv,
  report: DeepReport,
  jobTitle: string,
  company: string
): TailoredCvDocument {
  const keywords = report.atsKeywords.slice(0, 8);
  const headline =
    parsed.headline ||
    [jobTitle, parsed.fullName ? "candidate" : ""].filter(Boolean).join(" · ");
  const summaryBits = [
    parsed.summary,
    keywords.length ? `Keywords to emphasize where true: ${keywords.join(", ")}.` : "",
    report.cvRewriteBrief[0] || "",
  ].filter(Boolean);

  const experience = parsed.experience.map((role) => ({
    ...role,
    bullets:
      role.bullets.length > 0
        ? role.bullets
        : [`Describe impact in this ${role.title || "role"} using a metric you actually have.`],
  }));

  if (report.keywordGaps.length && experience[0]) {
    experience[0] = {
      ...experience[0],
      bullets: [
        ...experience[0].bullets,
        `Where accurate, add evidence for: ${report.keywordGaps.slice(0, 3).join(", ")}.`,
      ],
    };
  }

  return {
    ...emptyTailoredCv(parsed),
    headline: headline.slice(0, 120),
    summary: summaryBits.join(" ").slice(0, 700),
    skills: Array.from(new Set([...parsed.skills, ...keywords.map((k) => k)])).slice(0, 18),
    experience,
    extras: [
      ...parsed.extras,
      `Tailored for ${jobTitle}${company ? ` at ${company}` : ""} — do not submit until you verify every line.`,
    ].slice(0, 8),
    generatedBy: "rules",
  };
}

export function mergeTailoredCv(
  base: TailoredCvDocument,
  llm: Partial<TailoredCvDocument> | null | undefined,
  parsed: ParsedCv
): TailoredCvDocument {
  const src = llm || {};
  const experience =
    Array.isArray(src.experience) && src.experience.length
      ? src.experience.map((role, index) => {
          const original = parsed.experience[index];
          return {
            company: String(role.company || original?.company || ""),
            title: String(role.title || original?.title || ""),
            dates: String(role.dates || original?.dates || ""),
            bullets: Array.isArray(role.bullets) ? role.bullets.map(String).filter(Boolean) : original?.bullets || [],
          };
        })
      : base.experience;

  return {
    fullName: String(src.fullName || base.fullName || parsed.fullName),
    headline: String(src.headline || base.headline),
    summary: String(src.summary || base.summary),
    location: String(src.location || base.location),
    contact: String(src.contact || base.contact || parsed.contact),
    skills: Array.isArray(src.skills) && src.skills.length ? src.skills.map(String) : base.skills,
    experience,
    education:
      Array.isArray(src.education) && src.education.length ? src.education.map(String) : base.education,
    extras: Array.isArray(src.extras) && src.extras.length ? src.extras.map(String) : base.extras,
    truthfulnessNote: String(
      src.truthfulnessNote ||
        base.truthfulnessNote ||
        "HIDI rewrites wording. Employers, dates, and degrees must stay true to your source CV."
    ),
    generatedBy: llm ? "gemini" : "rules",
  };
}
