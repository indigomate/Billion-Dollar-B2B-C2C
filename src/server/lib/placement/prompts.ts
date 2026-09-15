import type { jobOpportunities } from "../../../db/schema";
import type { DeepReport } from "../../../lib/placement/types";
import type { SeekerJobProfile } from "../job-intelligence";

type JobRow = typeof jobOpportunities.$inferSelect;

export function buildDeepReportPrompt(profile: SeekerJobProfile, job: JobRow, base: DeepReport): string {
  return [
    "Return JSON only. No markdown fences. No guarantee of jobs, visas, or interviews.",
    "You are writing a HIDI placement dossier for one job and one seeker.",
    "Never invent company facts, salary numbers, or visa rulings that are not in the posting or profile. Mark unknowns as unknown.",
    JSON.stringify({
      profile: {
        origin: profile.originCountry,
        destination: profile.destinationCountry,
        targetRole: profile.targetRole,
        skills: profile.skills,
        visaRoute: profile.visaRoute,
        remotePreference: profile.remotePreference,
      },
      job: {
        title: job.title,
        company: job.company,
        location: job.location,
        remote: job.remoteFlag,
        source: job.source,
        tags: job.tags,
        description: (job.description || "").slice(0, 6000),
      },
      heuristicSeed: {
        matchScore: base.matchScore,
        gaps: base.gaps,
        cvTips: base.cvRewriteBrief,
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
  sourceCv: string;
  rewriteBrief: string[];
}): string {
  return [
    "Return JSON only. No markdown fences.",
    "Rewrite this person's existing CV for one job. Keep every employer, date, and degree from the source CV.",
    "Do not invent metrics. If a number is missing, write [add metric] instead.",
    "Use ATS-safe single-column headings: Summary, Skills, Experience, Education.",
    "Mirror posting keywords only where they are true for this person.",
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
        description: (opts.job.description || "").slice(0, 4000),
        tags: opts.job.tags,
      },
      cvRewriteBrief: opts.rewriteBrief,
      sourceCv: opts.sourceCv.slice(0, 8000),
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
