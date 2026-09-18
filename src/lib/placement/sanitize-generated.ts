import { sanitizeGeneratedLines, sanitizeGeneratedText } from "../plain-text";
import { asStringArray, clampScore, defaultDisclaimer } from "./defaults";
import { normalizeFitVerdict } from "./fit-verdict";
import type { CvExperience, DeepReport, GenerationSource, ParsedCv, TailoredCvDocument } from "./types";

function generationSource(value: unknown): GenerationSource {
  return value === "gemini" ? "gemini" : "rules";
}

function sanitizeExperience(value: unknown): CvExperience[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((role) => {
      const item = role && typeof role === "object" ? (role as Partial<CvExperience>) : {};
      return {
        company: sanitizeGeneratedText(item.company),
        title: sanitizeGeneratedText(item.title),
        dates: sanitizeGeneratedText(item.dates),
        bullets: sanitizeGeneratedLines(item.bullets),
      };
    })
    .filter((role) => role.title || role.company || role.bullets.length);
}

/** Strip leaked HTML from a dossier so UI, markdown, and emails only show text. */
export function sanitizeDeepReport(input: Partial<DeepReport> | null | undefined): DeepReport {
  const report = input || {};
  const matchScore = clampScore(typeof report.matchScore === "number" ? report.matchScore : 0);
  return {
    matchScore,
    verdict: normalizeFitVerdict(report.verdict, matchScore),
    verdictSummary: sanitizeGeneratedText(report.verdictSummary),
    roleDecoded: asStringArray(report.roleDecoded),
    mustHaves: asStringArray(report.mustHaves),
    niceToHaves: asStringArray(report.niceToHaves),
    atsKeywords: asStringArray(report.atsKeywords),
    keywordGaps: asStringArray(report.keywordGaps),
    skillHits: asStringArray(report.skillHits),
    gaps: asStringArray(report.gaps),
    cvRewriteBrief: asStringArray(report.cvRewriteBrief),
    outreachAngles: asStringArray(report.outreachAngles),
    companyRead: asStringArray(report.companyRead),
    compensation: asStringArray(report.compensation),
    visaAndSponsorship: asStringArray(report.visaAndSponsorship),
    workSetup: asStringArray(report.workSetup),
    interviewLoop: asStringArray(report.interviewLoop),
    redFlags: asStringArray(report.redFlags),
    applicationChecklist: asStringArray(report.applicationChecklist),
    insiderNextStep: asStringArray(report.insiderNextStep),
    disclaimer: defaultDisclaimer(report.disclaimer),
    generatedBy: generationSource(report.generatedBy),
  };
}

export function sanitizeParsedCv(input: Partial<ParsedCv> | null | undefined): ParsedCv {
  const parsed = input || {};
  return {
    fullName: sanitizeGeneratedText(parsed.fullName),
    headline: sanitizeGeneratedText(parsed.headline),
    summary: sanitizeGeneratedText(parsed.summary),
    location: sanitizeGeneratedText(parsed.location),
    contact: sanitizeGeneratedText(parsed.contact),
    skills: sanitizeGeneratedLines(parsed.skills),
    experience: sanitizeExperience(parsed.experience),
    education: sanitizeGeneratedLines(parsed.education),
    extras: sanitizeGeneratedLines(parsed.extras),
    rawText: sanitizeGeneratedText(parsed.rawText),
  };
}

export function sanitizeTailoredCv(input: Partial<TailoredCvDocument> | null | undefined): TailoredCvDocument {
  const cv = input || {};
  return {
    fullName: sanitizeGeneratedText(cv.fullName),
    headline: sanitizeGeneratedText(cv.headline),
    summary: sanitizeGeneratedText(cv.summary),
    location: sanitizeGeneratedText(cv.location),
    contact: sanitizeGeneratedText(cv.contact),
    skills: sanitizeGeneratedLines(cv.skills),
    experience: sanitizeExperience(cv.experience),
    education: sanitizeGeneratedLines(cv.education),
    extras: sanitizeGeneratedLines(cv.extras),
    truthfulnessNote: sanitizeGeneratedText(cv.truthfulnessNote),
    generatedBy: generationSource(cv.generatedBy),
  };
}
