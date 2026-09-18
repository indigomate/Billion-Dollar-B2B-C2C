import { sanitizeGeneratedLines, sanitizeGeneratedText } from "../plain-text";
import type { DeepReport } from "./types";

export type ReportViewSection = {
  id: string;
  title: string;
  bullets: string[];
  tone?: "default" | "warn";
};

const SECTION_DEFS: {
  id: string;
  title: string;
  key: keyof DeepReport;
  tone?: "default" | "warn";
}[] = [
  { id: "role", title: "Role decoded", key: "roleDecoded" },
  { id: "must", title: "Must-haves", key: "mustHaves" },
  { id: "nice", title: "Nice-to-haves", key: "niceToHaves" },
  { id: "hits", title: "Where you already fit", key: "skillHits" },
  { id: "ats", title: "ATS keyword map", key: "atsKeywords" },
  { id: "kwgaps", title: "Keyword gaps", key: "keywordGaps", tone: "warn" },
  { id: "gaps", title: "Gaps to close", key: "gaps", tone: "warn" },
  { id: "cv", title: "CV rewrite brief", key: "cvRewriteBrief" },
  { id: "outreach", title: "Outreach angles", key: "outreachAngles" },
  { id: "company", title: "Company read", key: "companyRead" },
  { id: "comp", title: "Compensation & level", key: "compensation" },
  { id: "visa", title: "Visa & sponsorship", key: "visaAndSponsorship" },
  { id: "setup", title: "Work setup", key: "workSetup" },
  { id: "loop", title: "Likely interview loop", key: "interviewLoop" },
  { id: "flags", title: "Red flags", key: "redFlags", tone: "warn" },
  { id: "check", title: "Application checklist", key: "applicationChecklist" },
  { id: "next", title: "Insider next step", key: "insiderNextStep" },
];

export function reportViewSections(report: DeepReport): ReportViewSection[] {
  return SECTION_DEFS.flatMap((def) => {
    const value = report[def.key];
    const bullets = sanitizeGeneratedLines(value);
    if (bullets.length === 0) return [];
    return [
      {
        id: def.id,
        title: def.title,
        bullets,
        tone: def.tone,
      },
    ];
  });
}

export function reportViewSummary(report: DeepReport): string {
  return sanitizeGeneratedText(report.verdictSummary);
}
