import { asStringArray, clampScore, defaultDisclaimer } from "../../../lib/placement/defaults";
import { htmlToPlainText, sanitizeGeneratedText } from "../../../lib/plain-text";
import { sanitizeDeepReport } from "../../../lib/placement/sanitize-generated";
import { normalizeFitVerdict } from "../../../lib/placement/fit-verdict";
import { REPORT_DISCLAIMER, type DeepReport, type FitVerdict, type ParsedCv } from "../../../lib/placement/types";
import type { jobOpportunities } from "../../../db/schema";
import { scoreJobForSeeker, type SeekerJobProfile } from "../job-intelligence";
import { CORRIDOR_GUIDES } from "../../../data/corridor-education";
import { matchCorridorGuide, visaBulletsFromGuide } from "../../../lib/corridor-education";

type JobRow = typeof jobOpportunities.$inferSelect;

const STOP = new Set([
  "and",
  "the",
  "for",
  "with",
  "you",
  "your",
  "our",
  "are",
  "this",
  "that",
  "from",
  "will",
  "have",
  "has",
  "job",
  "role",
  "team",
  "work",
  "ability",
  "experience",
  "years",
  "plus",
  "including",
]);

function keywordsFrom(text: string, limit: number): string[] {
  const counts = new Map<string, number>();
  for (const raw of text.toLowerCase().split(/[^a-z0-9+#]+/)) {
    if (raw.length < 3 || STOP.has(raw)) continue;
    counts.set(raw, (counts.get(raw) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

function splitRequirements(description: string): { must: string[]; nice: string[] } {
  const lines = htmlToPlainText(description)
    .split(/\n/)
    .map((l) => l.replace(/^[-*•]\s+/, "").trim())
    .filter((l) => l.length > 12 && l.length < 220);
  const must = lines.filter((l) => /required|must|need|minimum/i.test(l)).slice(0, 6);
  const nice = lines.filter((l) => /nice|plus|preferred|bonus/i.test(l)).slice(0, 5);
  const rest = lines.filter((l) => !must.includes(l) && !nice.includes(l));
  return {
    must: must.length ? must : rest.slice(0, 5),
    nice: nice.length ? nice : rest.slice(5, 8),
  };
}

export function buildFallbackReport(profile: SeekerJobProfile, job: JobRow, sourceCv?: ParsedCv | null): DeepReport {
  const scored = scoreJobForSeeker(profile, job);
  const jobText = `${job.title} ${htmlToPlainText(job.description)} ${(job.tags ?? []).join(" ")}`;
  const ats = keywordsFrom(jobText, 10);
  const seekerSkills = [
    ...(profile.skills ?? []),
    ...(sourceCv?.skills ?? []),
    ...(sourceCv?.experience.flatMap((role) => [role.title, ...role.bullets]) ?? []),
  ];
  const skillHits = (profile.skills ?? []).filter((skill) =>
    jobText.toLowerCase().includes(skill.toLowerCase())
  );
  const cvHits = ats.filter((kw) =>
    seekerSkills.some((s) => s.toLowerCase().includes(kw) || kw.includes(s.toLowerCase()))
  );
  const mergedHits = Array.from(new Set([...skillHits, ...cvHits]));
  const keywordGaps = ats
    .filter((kw) => !seekerSkills.some((s) => s.toLowerCase().includes(kw) || kw.includes(s.toLowerCase())))
    .slice(0, 6);
  const req = splitRequirements(job.description || "");
  const postedDays = job.postedAt
    ? Math.round((Date.now() - job.postedAt.getTime()) / (1000 * 60 * 60 * 24))
    : null;
  const remote = job.remoteFlag;

  const redFlags: string[] = [];
  if (postedDays != null && postedDays > 45) {
    redFlags.push(`Listing is about ${postedDays} days old — confirm it is still open before spending an apply.`);
  }
  if (!job.applyUrl) redFlags.push("No employer apply URL on file.");
  if (!job.description) redFlags.push("Job description is thin — treat inferred requirements as unverified.");

  return sanitizeDeepReport({
    matchScore: scored.matchScore,
    verdict: normalizeFitVerdict(null, scored.matchScore),
    verdictSummary:
      scored.insights[0] ||
      `Heuristic fit is ${scored.matchScore}% against your HIDI profile and this ${job.company || "employer"} listing.`,
    roleDecoded: [
      `${job.title} at ${job.company || "the employer"}${job.location ? ` (${job.location})` : ""}.`,
      remote
        ? "Posted as remote — still confirm which countries they hire from."
        : "On-site or hybrid signals — check relocation and visa language on the listing.",
    ],
    mustHaves: req.must.length ? req.must : scored.gaps.slice(0, 3),
    niceToHaves: req.nice,
    atsKeywords: ats,
    keywordGaps,
    skillHits: mergedHits.length ? mergedHits : scored.insights,
    gaps: scored.gaps,
    cvRewriteBrief: sourceCv
      ? [
          `Rewrite the uploaded CV for ${job.title}${job.company ? ` at ${job.company}` : ""} using only employers and metrics already on it.`,
          mergedHits.length ? `Lead with evidenced keywords: ${mergedHits.slice(0, 6).join(", ")}.` : scored.cvTips[0] || "",
          keywordGaps.length
            ? `Do not invent proof for missing keywords (${keywordGaps.slice(0, 4).join(", ")}); leave [add metric] if the source has no number.`
            : "",
          ...scored.cvTips,
        ].filter(Boolean)
      : scored.cvTips,
    outreachAngles: [
      `Lead with a result that matches ${job.title}.`,
      job.company
        ? `Name ${job.company}'s product or corridor in the first two lines of a note.`
        : "Name the team's domain in the first two lines of a note.",
      "Ask one specific question from the posting — do not send a generic intro.",
    ],
    companyRead: [
      job.company ? `${job.company} is hiring for ${job.title}.` : "Employer name is incomplete on this listing.",
      job.source ? `Sourced from ${job.source}. Always verify on the original posting.` : "Verify the original posting.",
    ],
    compensation: [
      "Compensation is not structured in HIDI's job row — extract any band from the listing text yourself before applying.",
    ],
    visaAndSponsorship: visaBulletsFromGuide(
      matchCorridorGuide(CORRIDOR_GUIDES, {
        origin: profile.originCountry,
        destination: profile.destinationCountry,
        visaRoute: profile.visaRoute,
        track: profile.industryTrack,
      }),
      profile.visaRoute
    ),
    workSetup: [
      remote ? "Remote flag is on." : "Remote flag is off — expect location constraints.",
      job.location ? `Posted location: ${job.location}.` : "Location is unspecified.",
    ],
    interviewLoop: [
      "Expect a recruiter or hiring-manager screen, then a practical or case round typical for this title.",
      "Use a corridor blueprint or insider session if you have one — that is HIDI's interview edge.",
    ],
    redFlags,
    applicationChecklist: [
      "Open the listing and confirm the role is still live.",
      "Generate or refresh the tailored CV using this rewrite brief.",
      "State work authorization in one line if the posting asks.",
      "Apply through HIDI only when the kit is ready so the 100-token apply is tracking a real submission.",
    ],
    insiderNextStep: [
      "If you unlocked a corridor blueprint, copy its keyword and interview pattern into this CV before you apply.",
      "If not, a verified earner session is the next paid lever after the report and CV.",
    ],
    disclaimer: REPORT_DISCLAIMER,
    generatedBy: "rules",
  });
}

export function mergeDeepReport(base: DeepReport, llm: Partial<DeepReport> | null | undefined): DeepReport {
  const src = llm || {};
  const pick = (key: keyof DeepReport, fallback: string[]): string[] => {
    const value = src[key];
    return Array.isArray(value) && value.length ? asStringArray(value) : fallback;
  };
  const matchScore = clampScore(typeof src.matchScore === "number" ? src.matchScore : base.matchScore);
  const verdict = normalizeFitVerdict(src.verdict as FitVerdict | undefined, matchScore);

  return sanitizeDeepReport({
    matchScore,
    verdict,
    verdictSummary: sanitizeGeneratedText(src.verdictSummary || base.verdictSummary),
    roleDecoded: pick("roleDecoded", base.roleDecoded),
    mustHaves: pick("mustHaves", base.mustHaves),
    niceToHaves: pick("niceToHaves", base.niceToHaves),
    atsKeywords: pick("atsKeywords", base.atsKeywords),
    keywordGaps: pick("keywordGaps", base.keywordGaps),
    skillHits: pick("skillHits", base.skillHits),
    gaps: pick("gaps", base.gaps),
    cvRewriteBrief: pick("cvRewriteBrief", base.cvRewriteBrief),
    outreachAngles: pick("outreachAngles", base.outreachAngles),
    companyRead: pick("companyRead", base.companyRead),
    compensation: pick("compensation", base.compensation),
    visaAndSponsorship: pick("visaAndSponsorship", base.visaAndSponsorship),
    workSetup: pick("workSetup", base.workSetup),
    interviewLoop: pick("interviewLoop", base.interviewLoop),
    redFlags: pick("redFlags", base.redFlags),
    applicationChecklist: pick("applicationChecklist", base.applicationChecklist),
    insiderNextStep: pick("insiderNextStep", base.insiderNextStep),
    disclaimer: defaultDisclaimer(src.disclaimer),
    generatedBy: src.generatedBy === "gemini" || src.roleDecoded?.length ? "gemini" : base.generatedBy,
  });
}
