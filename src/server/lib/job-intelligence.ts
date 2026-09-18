import {
  classifyJobListing,
  classifySeekerProfile,
  familiesForIndustryTrack,
  feedFamiliesFor,
  jobFitsSeekerFamilies,
  parseOccupationFamily,
  type OccupationFamily,
} from "../../lib/occupation-families";
import { normalizeTrack } from "../../lib/route";
import type { jobOpportunities } from "../../db/schema";

export type SeekerJobProfile = {
  originCountry?: string;
  destinationCountry?: string;
  targetRole?: string;
  skills?: string[];
  visaRoute?: string;
  remotePreference?: string;
  industryTrack?: string;
};

export type JobIntelligenceResult = {
  matchScore: number;
  insights: string[];
  gaps: string[];
  cvTips: string[];
};

function tokenize(text: string): Set<string> {
  const tokens = new Set<string>();
  for (const raw of text.toLowerCase().split(/[^a-z0-9+#]+/)) {
    if (raw.length >= 2) tokens.add(raw);
  }
  return tokens;
}

function overlapRatio(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let hits = 0;
  for (const t of a) {
    if (b.has(t)) hits += 1;
  }
  return hits / Math.max(a.size, b.size);
}

export function corridorKeywords(destination?: string): string[] {
  if (!destination) return [];
  const d = destination.toLowerCase().trim();
  if (d.includes("germany") || d.includes("deutsch")) {
    return ["germany", "berlin", "munich", "hamburg", "frankfurt", "stuttgart", "cologne", "düsseldorf", "dusseldorf", "de"];
  }
  if (d.includes("uk") || d.includes("united kingdom") || d.includes("britain")) {
    return [
      "uk",
      "united kingdom",
      "london",
      "england",
      "britain",
      "sponsor",
      "manchester",
      "birmingham",
      "edinburgh",
      "glasgow",
      "cambridge",
      "oxford",
      "bristol",
      "leeds",
      "liverpool",
      "newcastle",
      "sheffield",
      "nottingham",
      "lincoln",
      "reading",
      "cardiff",
      "belfast",
      "remote uk",
    ];
  }
  if (d.includes("canada")) return ["canada", "toronto", "vancouver", "montreal", "ottawa", "calgary"];
  if (d.includes("netherlands") || d.includes("holland")) {
    return ["netherlands", "amsterdam", "rotterdam", "utrecht", "hague", "nl"];
  }
  if (d.includes("sweden")) return ["sweden", "stockholm", "gothenburg", "malmo", "malmö"];
  if (d.includes("ireland") && !d.includes("northern")) return ["ireland", "dublin", "cork", "galway"];
  if (d.includes("australia")) return ["australia", "sydney", "melbourne", "brisbane", "perth"];
  if (
    d.includes("united states") ||
    d === "usa" ||
    d === "us" ||
    d.includes("u.s.") ||
    d.endsWith(" usa")
  ) {
    return [
      "united states",
      "usa",
      "u.s",
      "u.s.a",
      "new york",
      "san francisco",
      "california",
      "texas",
      "seattle",
      "boston",
      "chicago",
      "washington",
      "remote us",
    ];
  }
  return [d];
}

/** Short codes like "us" / "de" must not match inside "business" or "developer". */
export function matchesCorridorKeyword(haystack: string, keyword: string): boolean {
  const k = keyword.toLowerCase();
  const hay = haystack.toLowerCase();
  if (k.length <= 3) {
    const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(hay);
  }
  return hay.includes(k);
}

/**
 * Expand a Jobs location filter (often the onboarding destination country)
 * into ILIKE terms so "United States" still matches listings labeled USA.
 */
export function locationFilterTerms(query: string): string[] {
  const q = query.trim();
  if (!q) return [];
  const terms = new Set<string>([q]);
  for (const key of corridorKeywords(q)) {
    if (key.length >= 3 && key !== "sponsor") terms.add(key);
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const term of terms) {
    const folded = term.toLowerCase();
    if (seen.has(folded)) continue;
    seen.add(folded);
    out.push(term);
  }
  return out.slice(0, 24);
}

export function jobLocationMatchesFilter(jobLocation: string | null | undefined, query: string): boolean {
  const terms = locationFilterTerms(query);
  if (terms.length === 0) return true;
  const hay = jobLocation || "";
  return terms.some((term) => matchesCorridorKeyword(hay, term));
}

export type CorridorJob = {
  title: string;
  description?: string | null;
  tags?: string[] | null;
  location?: string | null;
  remoteFlag?: boolean | null;
  occupationFamily?: string | null;
};

/** Destination country must appear in the listing. Remote worldwide with no destination signal is out. */
export function jobFitsSeekerCorridor(job: CorridorJob, destination?: string | null): boolean {
  const dest = String(destination || "").trim();
  if (!dest) return false;
  const hay = `${job.location ?? ""} ${job.title} ${(job.description ?? "").slice(0, 2500)} ${(job.tags ?? []).join(" ")}`;
  return corridorKeywords(dest).some((key) => matchesCorridorKeyword(hay, key));
}

export function resolveJobFamily(job: CorridorJob): OccupationFamily {
  return (
    parseOccupationFamily(job.occupationFamily) ||
    classifyJobListing({ title: job.title, description: job.description, tags: job.tags })
  );
}

/** Industry from settings/onboarding AND destination corridor. Both are required. */
export function jobFitsSeekerAccount(job: CorridorJob, profile: SeekerJobProfile, families: OccupationFamily[]): boolean {
  if (!jobFitsSeekerCorridor(job, profile.destinationCountry)) return false;
  if (families.length === 0) {
    // Other is an explicit catch-all. A missing industry must not open the whole board.
    return normalizeTrack(profile.industryTrack) === "other";
  }
  return jobFitsSeekerFamilies(resolveJobFamily(job), families);
}

export function scoreJobForSeeker(
  profile: SeekerJobProfile,
  job: typeof jobOpportunities.$inferSelect
): JobIntelligenceResult {
  const insights: string[] = [];
  const gaps: string[] = [];
  const cvTips: string[] = [];

  const skills = (profile.skills ?? []).map((s) => s.toLowerCase());
  const skillTokens = tokenize(skills.join(" "));
  const jobText = `${job.title} ${job.description ?? ""} ${(job.tags ?? []).join(" ")}`;
  const jobTokens = tokenize(jobText);
  const tagTokens = tokenize((job.tags ?? []).join(" "));

  const skillsScore = overlapRatio(skillTokens, jobTokens) * 35;
  if (skillsScore >= 15) {
    insights.push("Your tech stack overlaps with this role's requirements.");
  } else if (skills.length > 0) {
    gaps.push("Add missing stack keywords from the job description to your profile skills.");
  }

  let corridorScore = 0;
  const corridorKeys = corridorKeywords(profile.destinationCountry);
  const locationHay = `${job.location ?? ""} ${jobText}`.toLowerCase();
  if (corridorKeys.some((k) => matchesCorridorKeyword(locationHay, k))) {
    corridorScore = 25;
    insights.push(`Location aligns with your ${profile.destinationCountry} target corridor.`);
  } else if (job.remoteFlag && profile.destinationCountry) {
    corridorScore = 12;
    insights.push("Remote listing — confirm they hire from your corridor.");
  } else if (profile.destinationCountry) {
    gaps.push(
      `Role may not match your ${profile.destinationCountry} corridor — verify visa/sponsorship eligibility.`
    );
  }

  let remoteScore = 0;
  const pref = (profile.remotePreference ?? "any").toLowerCase();
  if (pref === "any") {
    remoteScore = 10;
  } else if (pref === "remote" && job.remoteFlag) {
    remoteScore = 15;
    insights.push("Remote preference matches this listing.");
  } else if (pref === "onsite" && !job.remoteFlag) {
    remoteScore = 12;
  } else if (pref !== "any") {
    gaps.push("Remote/on-site preference may not align with this role.");
  }

  const roleTokens = tokenize(profile.targetRole ?? "");
  const roleScore = overlapRatio(roleTokens, tokenize(job.title ?? "")) * 15;
  if (roleScore >= 8) {
    insights.push("Job title is close to your target role.");
  } else if (profile.targetRole) {
    gaps.push("Retitle your CV headline to mirror this role's title where accurate.");
  }

  let recencyScore = 5;
  if (job.postedAt) {
    const days = (Date.now() - job.postedAt.getTime()) / (1000 * 60 * 60 * 24);
    if (days <= 7) recencyScore = 10;
    else if (days <= 30) recencyScore = 7;
    else gaps.push("Listing may be stale — confirm the role is still open.");
  }

  const raw = skillsScore + corridorScore + remoteScore + roleScore + recencyScore;
  const matchScore = Math.max(0, Math.min(100, Math.round(raw)));

  if (profile.visaRoute) {
    cvTips.push(`Reference your ${profile.visaRoute} pathway only where it strengthens employer confidence.`);
  }
  if (tagTokens.size > 0) {
    const topTags = [...tagTokens].slice(0, 4);
    cvTips.push(`Mirror these keywords in your skills section: ${topTags.join(", ")}.`);
  }
  cvTips.push("Lead with measurable outcomes (impact, scale, revenue, users) in the top third of your CV.");
  if (job.company) {
    cvTips.push(`Tailor your summary to ${job.company}'s domain and the responsibilities in the posting.`);
  }

  if (insights.length === 0) insights.push("General fit based on your profile and this listing.");
  if (gaps.length === 0 && matchScore < 60) {
    gaps.push("Strengthen corridor and role alignment in your HIDI profile for better matches.");
  }

  return { matchScore, insights, gaps, cvTips };
}

export function buildTailoredCvPrompt(
  profile: SeekerJobProfile,
  job: typeof jobOpportunities.$inferSelect
): string {
  return [
    "You are a career coach for international job seekers on HIDI.",
    `Target role: ${profile.targetRole || "Not specified"}`,
    `Destination: ${profile.destinationCountry || "Not specified"}`,
    `Skills: ${(profile.skills ?? []).join(", ") || "Not specified"}`,
    `Job title: ${job.title}`,
    `Company: ${job.company ?? "Unknown"}`,
    `Location: ${job.location ?? "Unknown"}`,
    `Tags: ${(job.tags ?? []).join(", ")}`,
    `Description excerpt: ${(job.description ?? "").slice(0, 1500)}`,
    "Provide 5 bullet CV adjustments and 3 summary line options. Do not guarantee outcomes.",
  ].join("\n");
}

export function profileFromOnboarding(onboarding: Record<string, unknown> | null | undefined): SeekerJobProfile {
  if (!onboarding) return {};
  const skillsRaw = onboarding.skills;
  const skills = Array.isArray(skillsRaw)
    ? skillsRaw.map(String)
    : typeof skillsRaw === "string"
      ? skillsRaw.split(",").map((s) => s.trim()).filter(Boolean)
      : [];
  return {
    originCountry: String(onboarding.origin_country ?? onboarding.originCountry ?? ""),
    destinationCountry: String(onboarding.destination_country ?? onboarding.destinationCountry ?? ""),
    targetRole: String(
      onboarding.target_role ??
        onboarding.targetRole ??
        onboarding.currentRole ??
        onboarding.role ??
        ""
    ),
    skills,
    visaRoute: String(onboarding.visa_route ?? onboarding.visaRoute ?? ""),
    remotePreference: String(onboarding.remote_preference ?? onboarding.remotePreference ?? "any"),
    industryTrack: String(
      onboarding.industry_track ?? onboarding.industryTrack ?? onboarding.track ?? ""
    ),
  };
}

export function seekerOccupationFamily(profile: SeekerJobProfile): OccupationFamily | null {
  return classifySeekerProfile({
    targetRole: profile.targetRole,
    skills: profile.skills,
    industryTrack: profile.industryTrack,
  });
}

/** Families for this seeker's industry track. Empty only when they picked Other or have no track. */
export function seekerFeedFamilies(profile: SeekerJobProfile): OccupationFamily[] {
  const fromTrack = familiesForIndustryTrack(profile.industryTrack);
  if (fromTrack.length) return fromTrack;
  return feedFamiliesFor(seekerOccupationFamily(profile));
}
