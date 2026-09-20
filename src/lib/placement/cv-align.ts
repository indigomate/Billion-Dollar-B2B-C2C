import { emptyTailoredCv } from "./defaults";
import type { CvExperience, DeepReport, ParsedCv, TailoredCvDocument } from "./types";

export type CvJdAlignment = {
  keywordHits: string[];
  keywordGaps: string[];
  mustHaveHits: string[];
  mustHaveGaps: string[];
};

const ACTION_VERBS = [
  "led",
  "built",
  "shipped",
  "designed",
  "delivered",
  "owned",
  "launched",
  "improved",
  "reduced",
  "grew",
  "managed",
  "implemented",
  "automated",
  "migrated",
  "supported",
  "trained",
  "negotiated",
  "secured",
];

export function sourceCorpus(parsed: ParsedCv): string {
  return [
    parsed.rawText,
    parsed.summary,
    parsed.headline,
    parsed.skills.join(" "),
    ...parsed.experience.flatMap((role) => [role.title, role.company, role.dates, ...role.bullets]),
    ...parsed.education,
    ...parsed.extras,
  ]
    .filter(Boolean)
    .join("\n")
    .toLowerCase();
}

function numberPattern(): RegExp {
  return /(?:[$£€]\s?)?\d[\d,]*(?:[.,]\d+)?(?:%|[kmb]|bn)?/gi;
}

export function extractNumbers(text: string): string[] {
  const matches = text.match(numberPattern()) || [];
  return matches.map((item) => item.replace(/\s/g, "").toLowerCase());
}

export function phraseInSource(phrase: string, corpus: string): boolean {
  const words = phrase
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((word) => word.length > 2);
  if (words.length === 0) return corpus.includes(phrase.toLowerCase().trim());
  const hits = words.filter((word) => corpus.includes(word));
  if (words.length === 1) return hits.length === 1;
  return hits.length >= Math.ceil(words.length * 0.6);
}

export function lockInventedNumbers(text: string, source: string): string {
  const allowed = new Set(extractNumbers(source));
  return text.replace(numberPattern(), (match) => {
    const key = match.replace(/\s/g, "").toLowerCase();
    if (allowed.has(key) || source.toLowerCase().includes(match.toLowerCase())) return match;
    return "[add metric]";
  });
}

export function evidencedSkills(parsed: ParsedCv, report: DeepReport): string[] {
  const corpus = sourceCorpus(parsed);
  const fromJd = [...report.skillHits, ...report.atsKeywords].filter((skill) => phraseInSource(skill, corpus));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const skill of [...fromJd, ...parsed.skills]) {
    const key = skill.trim().toLowerCase();
    if (!key || key.length < 2 || seen.has(key)) continue;
    if (!parsed.skills.some((s) => s.toLowerCase() === key) && !phraseInSource(skill, corpus)) continue;
    seen.add(key);
    out.push(skill.trim());
  }
  return out.slice(0, 18);
}

function polishBullet(bullet: string, roleSource: string, keywords: string[]): string {
  let next = bullet.replace(/^[-*•]\s*/, "").trim();
  next = lockInventedNumbers(next, roleSource);
  const lower = next.toLowerCase();
  const missing = keywords.find((kw) => phraseInSource(kw, roleSource) && !lower.includes(kw.toLowerCase()));
  if (missing && next.length < 220 && !next.includes("[add metric]")) {
    next = `${next.replace(/\.$/, "")} (${missing})`;
  }
  const startsWithVerb = ACTION_VERBS.some((verb) => lower.startsWith(verb));
  if (!startsWithVerb && /^[a-z]/.test(next)) {
    next = next.charAt(0).toUpperCase() + next.slice(1);
  }
  return next;
}

export function alignExperience(parsed: ParsedCv, report: DeepReport): CvExperience[] {
  const corpus = sourceCorpus(parsed);
  const keywords = report.atsKeywords.filter((kw) => phraseInSource(kw, corpus)).slice(0, 8);
  return parsed.experience.slice(0, 8).map((role) => {
    const roleSource = [role.title, role.company, role.dates, ...role.bullets, parsed.rawText].join(" ");
    const bullets = (role.bullets.length ? role.bullets : [`Owned work as ${role.title || "this role"} — add a result you can stand behind.`])
      .map((bullet) => polishBullet(bullet, roleSource, keywords))
      .filter(Boolean)
      .slice(0, 6);
    return {
      company: role.company,
      title: role.title,
      dates: role.dates,
      bullets,
    };
  });
}

export function industryHeadline(parsed: ParsedCv, jobTitle: string, report: DeepReport): string {
  const hits = evidencedSkills(parsed, report).slice(0, 2);
  const title = jobTitle.trim() || parsed.headline || parsed.experience[0]?.title || "Professional";
  return [title, ...hits].filter(Boolean).join(" · ").slice(0, 140);
}

export function industrySummary(
  parsed: ParsedCv,
  report: DeepReport,
  jobTitle: string,
  company: string
): string {
  const corpus = sourceCorpus(parsed);
  const hits = evidencedSkills(parsed, report).slice(0, 5);
  const must = report.mustHaves.filter((item) => phraseInSource(item, corpus)).slice(0, 2);
  const who = parsed.summary || parsed.headline || `${parsed.experience[0]?.title || "Professional"} with proven delivery.`;
  const target = company ? `${jobTitle} at ${company}` : jobTitle;
  const parts = [
    who.replace(/\s+/g, " ").trim(),
    hits.length ? `Evidence that maps to this ${target} brief: ${hits.join(", ")}.` : `Written against the ${target} listing using only facts already on the source CV.`,
    must.length ? `Requirements covered from real experience: ${must.join("; ")}.` : "",
  ];
  return lockInventedNumbers(parts.filter(Boolean).join(" "), parsed.rawText || who).slice(0, 780);
}

export function jdAlignment(document: TailoredCvDocument, parsed: ParsedCv, report: DeepReport): CvJdAlignment {
  const corpus = `${sourceCorpus(parsed)}\n${[
    document.summary,
    document.headline,
    document.skills.join(" "),
    ...document.experience.flatMap((role) => role.bullets),
  ].join(" ")}`.toLowerCase();

  const split = (items: string[]) => {
    const hits: string[] = [];
    const gaps: string[] = [];
    for (const item of items) {
      if (phraseInSource(item, corpus)) hits.push(item);
      else gaps.push(item);
    }
    return { hits, gaps };
  };

  const keywords = split(report.atsKeywords.slice(0, 12));
  const must = split(report.mustHaves.slice(0, 8));
  return {
    keywordHits: keywords.hits,
    keywordGaps: keywords.gaps,
    mustHaveHits: must.hits,
    mustHaveGaps: must.gaps,
  };
}

export function buildIndustryCv(
  parsed: ParsedCv,
  report: DeepReport,
  jobTitle: string,
  company: string
): TailoredCvDocument {
  const skills = evidencedSkills(parsed, report);
  const experience = alignExperience(parsed, report);
  return {
    ...emptyTailoredCv(parsed),
    headline: industryHeadline(parsed, jobTitle, report),
    summary: industrySummary(parsed, report, jobTitle, company),
    skills,
    experience,
    extras: parsed.extras.slice(0, 8),
    truthfulnessNote:
      "HIDI rewrote wording and keyword emphasis from your uploaded CV and this job’s deep report. Employers, dates, degrees, and metrics must stay true to the source. Gaps stay as [add metric] — they are not invented.",
    generatedBy: "rules",
  };
}

export function lockTailoredCvToSource(
  candidate: TailoredCvDocument,
  parsed: ParsedCv,
  report: DeepReport,
  generatedBy: TailoredCvDocument["generatedBy"]
): TailoredCvDocument {
  const corpus = sourceCorpus(parsed);
  const experience = parsed.experience.map((original, index) => {
    const llm = candidate.experience[index];
    const roleSource = [original.title, original.company, original.dates, ...original.bullets, parsed.rawText].join(" ");
    const bullets = (llm?.bullets?.length ? llm.bullets : original.bullets)
      .map((bullet) => lockInventedNumbers(String(bullet), roleSource))
      .filter(Boolean)
      .slice(0, 6);
    return {
      company: original.company || String(llm?.company || ""),
      title: original.title || String(llm?.title || ""),
      dates: original.dates || String(llm?.dates || ""),
      bullets: bullets.length ? bullets : original.bullets,
    };
  });

  const skills = evidencedSkills(
    {
      ...parsed,
      skills: Array.isArray(candidate.skills) && candidate.skills.length ? candidate.skills.map(String) : parsed.skills,
    },
    report
  ).filter((skill) => phraseInSource(skill, corpus) || parsed.skills.some((s) => s.toLowerCase() === skill.toLowerCase()));

  const summary = lockInventedNumbers(String(candidate.summary || ""), parsed.rawText || parsed.summary || "");
  const education = parsed.education.length
    ? parsed.education
    : Array.isArray(candidate.education)
      ? candidate.education.map(String).filter((item) => phraseInSource(item, corpus))
      : [];

  return {
    fullName: parsed.fullName || String(candidate.fullName || ""),
    headline: String(candidate.headline || industryHeadline(parsed, "", report)).slice(0, 160),
    summary: summary.slice(0, 900),
    location: parsed.location || String(candidate.location || ""),
    contact: parsed.contact || String(candidate.contact || ""),
    skills: skills.length ? skills : parsed.skills.slice(0, 18),
    experience,
    education,
    extras: parsed.extras.slice(0, 8),
    truthfulnessNote:
      "HIDI rewrote wording and keyword emphasis from your uploaded CV and this job’s deep report. Employers, dates, degrees, and metrics must stay true to the source. Gaps stay as [add metric] — they are not invented.",
    generatedBy,
  };
}
