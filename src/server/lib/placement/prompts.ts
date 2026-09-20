import type { jobOpportunities } from "../../../db/schema";
import { htmlToPlainText } from "../../../lib/plain-text";
import type { DeepReport, ParsedCv } from "../../../lib/placement/types";
import type { SeekerJobProfile } from "../job-intelligence";

type JobRow = typeof jobOpportunities.$inferSelect;

export function buildDeepReportPrompt(
  profile: SeekerJobProfile,
  job: JobRow,
  base: DeepReport,
  sourceCv?: ParsedCv | null
): string {
  return [
    "Return JSON only. No markdown fences. No guarantee of jobs, visas, or interviews.",
    "You are writing a HIDI placement dossier for one job and one seeker.",
    "Never invent company facts, salary numbers, or visa rulings that are not in the posting, profile, or uploaded CV. Mark unknowns as unknown.",
    "If a source CV is present, score fit against that CV plus the profile — not against an imagined candidate.",
    JSON.stringify({
      profile: {
        origin: profile.originCountry,
        destination: profile.destinationCountry,
        targetRole: profile.targetRole,
        skills: profile.skills,
        visaRoute: profile.visaRoute,
        remotePreference: profile.remotePreference,
      },
      sourceCv: sourceCv
        ? {
            fullName: sourceCv.fullName,
            headline: sourceCv.headline,
            summary: sourceCv.summary.slice(0, 800),
            skills: sourceCv.skills,
            experience: sourceCv.experience.map((role) => ({
              title: role.title,
              company: role.company,
              dates: role.dates,
              bullets: role.bullets.slice(0, 6),
            })),
            education: sourceCv.education,
          }
        : null,
      job: {
        title: job.title,
        company: job.company,
        location: job.location,
        remote: job.remoteFlag,
        source: job.source,
        tags: job.tags,
        description: htmlToPlainText(job.description).slice(0, 6000),
      },
      heuristicSeed: {
        matchScore: base.matchScore,
        gaps: base.gaps,
        cvTips: base.cvRewriteBrief,
        skillHits: base.skillHits,
        keywordGaps: base.keywordGaps,
      },
      jsonShape: {
        matchScore: 0,
        verdict: "pursue | maybe | skip",
        verdictSummary: "string",
        roleDecoded: ["string"],
        mustHaves: ["string"],
        niceToHaves: ["string"],
        atsKeywords: ["string"],
        keywordGaps: ["string"],
        skillHits: ["string"],
        gaps: ["string"],
        cvRewriteBrief: ["string"],
        outreachAngles: ["string"],
        companyRead: ["string"],
        compensation: ["string"],
        visaAndSponsorship: ["string"],
        workSetup: ["string"],
        interviewLoop: ["string"],
        redFlags: ["string"],
        applicationChecklist: ["string"],
        insiderNextStep: ["string"],
      },
    }),
  ].join("\n");
}

export function buildTailoredCvJsonPrompt(opts: {
  profile: SeekerJobProfile;
  job: JobRow;
  parsed: ParsedCv;
  report: DeepReport;
}): string {
  return [
    "Return JSON only. No markdown fences.",
    "You are a senior CV writer for international professional hires (UK/EU/Canada/Gulf).",
    "Rewrite THIS person's uploaded CV for ONE job using the deep report as the brief.",
    "Industry-grade: ATS-safe single column, 1–2 pages, verb-led bullets, role title matching the posting in the headline.",
    "Truth: keep every employer, date, and degree from the source CV. Do not add roles. Do not invent metrics.",
    "If a number is not in the source CV, write [add metric] instead of guessing.",
    "Mirror posting keywords ONLY where they are evidenced on the source CV. Never add GraphQL/Python/etc. just because the JD asked.",
    "Use the deep report's must-haves, ATS keywords, skill hits, and cvRewriteBrief as the targeting plan.",
    JSON.stringify({
      profile: {
        origin: opts.profile.originCountry,
        destination: opts.profile.destinationCountry,
        targetRole: opts.profile.targetRole,
        visaRoute: opts.profile.visaRoute,
        skills: opts.profile.skills,
      },
      job: {
        title: opts.job.title,
        company: opts.job.company,
        location: opts.job.location,
        description: htmlToPlainText(opts.job.description).slice(0, 5000),
        tags: opts.job.tags,
      },
      deepReport: {
        verdict: opts.report.verdict,
        matchScore: opts.report.matchScore,
        roleDecoded: opts.report.roleDecoded,
        mustHaves: opts.report.mustHaves,
        atsKeywords: opts.report.atsKeywords,
        skillHits: opts.report.skillHits,
        keywordGaps: opts.report.keywordGaps,
        cvRewriteBrief: opts.report.cvRewriteBrief,
      },
      sourceCv: {
        fullName: opts.parsed.fullName,
        headline: opts.parsed.headline,
        summary: opts.parsed.summary,
        location: opts.parsed.location,
        contact: opts.parsed.contact,
        skills: opts.parsed.skills,
        experience: opts.parsed.experience,
        education: opts.parsed.education,
        extras: opts.parsed.extras,
        rawText: (opts.parsed.rawText || "").slice(0, 8000),
      },
      jsonShape: {
        fullName: "string",
        headline: "string",
        summary: "string",
        location: "string",
        contact: "string",
        skills: ["string"],
        experience: [{ company: "string", title: "string", dates: "string", bullets: ["string"] }],
        education: ["string"],
        extras: ["string"],
        truthfulnessNote: "string",
      },
    }),
  ].join("\n");
}
