import { SEEKER_PLANS, type EducationScope, type SeekerPlanId } from "../config/pricing";
import { normalizeCountry, normalizeTrack } from "./route";

export const EDUCATION_DISCLAIMER =
  "HIDI explains corridor process from public sources. It is not your immigration lawyer and does not file visas, guarantee offers, or adjudicate sponsorship. Confirm every rule on the official page before you act.";

export const WELCOME_INTERVAL_MS = 2 * 24 * 60 * 60 * 1000;
export const WELCOME_MODULE_COUNT = 3;

export type EducationKind = "visa_step" | "job_procedure";
export type EducationSeries = "welcome" | "library";
export type EducationMinPlan = "free" | "starter" | "pro";

export type EducationSource = {
  label: string;
  url: string;
};

export type EducationModule = {
  id: string;
  guideId: string;
  series: EducationSeries;
  kind: EducationKind;
  step: number;
  minPlan: EducationMinPlan;
  subject: string;
  headline: string;
  teaser: string;
  body: string;
  procedure: string;
  ctaLabel: string;
  ctaPath: string;
  sources: EducationSource[];
};

export type CorridorGuideFaq = {
  q: string;
  a: string;
};

export type CorridorGuide = {
  id: string;
  slug: string;
  origin: string;
  destination: string;
  visaRoute: string;
  track: string;
  title: string;
  h1: string;
  description: string;
  lastChecked: string;
  relatedPlaybookSlugs: string[];
  faqs: CorridorGuideFaq[];
  modules: EducationModule[];
};

export type EducationSeeker = {
  origin?: string | null;
  destination?: string | null;
  visaRoute?: string | null;
  track?: string | null;
  planId?: string | null;
};

export function educationGuidePath(slug: string): string {
  return `/guides/${slug}`;
}

export function educationLearnPath(moduleId?: string): string {
  if (!moduleId) return "/dashboard/learn?from=brief";
  return `/dashboard/learn?module=${encodeURIComponent(moduleId)}&from=brief`;
}

export function educationIsDue(
  lastSentAt: Date | string | null | undefined,
  now = Date.now(),
  intervalMs = WELCOME_INTERVAL_MS
): boolean {
  if (!lastSentAt) return true;
  const at = lastSentAt instanceof Date ? lastSentAt.getTime() : Date.parse(String(lastSentAt));
  if (!Number.isFinite(at)) return true;
  return now - at >= intervalMs;
}

export function welcomeRemaining(sentIds: Iterable<string>, guide: CorridorGuide | null): EducationModule[] {
  if (!guide) return [];
  const sent = new Set([...sentIds].map(String));
  return guide.modules
    .filter((module) => module.series === "welcome")
    .sort((a, b) => a.step - b.step)
    .filter((module) => !sent.has(module.id));
}

export function nextEducationModule(
  guide: CorridorGuide | null,
  sentIds: Iterable<string>,
  planId: SeekerPlanId
): EducationModule | null {
  if (!guide) return null;
  const sent = new Set([...sentIds].map(String));
  const ordered = [...guide.modules].sort((a, b) => {
    if (a.series !== b.series) return a.series === "welcome" ? -1 : 1;
    return a.step - b.step;
  });
  const unread = ordered.find((module) => !sent.has(module.id));
  if (unread) return unread;
  const unlocked = ordered.find((module) => moduleIsUnlocked(planId, module, true));
  return unlocked || ordered[0] || null;
}

export function moduleIsUnlocked(planId: SeekerPlanId, module: EducationModule, matchedCorridor: boolean): boolean {
  const scope: EducationScope = SEEKER_PLANS[planId].educationScope;
  switch (scope) {
    case "none":
      return module.series === "welcome";
    case "intro":
      return module.series === "welcome" || module.minPlan === "free" || module.minPlan === "starter";
    case "matched_corridor":
      return matchedCorridor;
    case "all":
      return true;
    default: {
      const exhaustive: never = scope;
      return exhaustive;
    }
  }
}

export function matchCorridorGuide(
  guides: CorridorGuide[],
  seeker: EducationSeeker
): CorridorGuide | null {
  const origin = normalizeCountry(seeker.origin);
  const destination = normalizeCountry(seeker.destination);
  const track = normalizeTrack(seeker.track);
  if (!destination) return null;

  const scored = guides
    .map((guide) => {
      let score = 0;
      if (normalizeCountry(guide.destination) === destination) score += 8;
      else return { guide, score: 0 };
      if (origin && normalizeCountry(guide.origin) === origin) score += 6;
      if (track && guide.track === track) score += 4;
      const visa = String(seeker.visaRoute || "").toLowerCase();
      if (visa && guide.visaRoute.toLowerCase().includes(visa.split(" ")[0] || visa)) score += 1;
      return { guide, score };
    })
    .filter((row) => row.score >= 8)
    .sort((a, b) => b.score - a.score);
  return scored[0]?.guide || null;
}

export function visaBulletsFromGuide(guide: CorridorGuide | null, visaRoute?: string | null): string[] {
  if (!guide) {
    return [
      visaRoute
        ? `Your profile lists ${visaRoute}. Only mention it where it reduces employer risk.`
        : "No visa route on your HIDI profile — add one before you spend apply tokens.",
      EDUCATION_DISCLAIMER,
    ];
  }
  const visa = guide.modules.find((module) => module.kind === "visa_step");
  return [
    `${guide.origin} → ${guide.destination} · ${guide.visaRoute}.`,
    visa?.teaser || guide.description,
    visa?.procedure || "",
    EDUCATION_DISCLAIMER,
  ].filter(Boolean);
}

export function kindLabel(kind: EducationKind): string {
  switch (kind) {
    case "visa_step":
      return "Visa process";
    case "job_procedure":
      return "How hiring works";
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

export function educationSeekerFromOnboarding(
  onboarding: Record<string, unknown> | null | undefined,
  planId?: string | null
): EducationSeeker {
  const data = onboarding || {};
  return {
    origin: String(data.origin_country || data.originCountry || ""),
    destination: String(data.destination_country || data.destinationCountry || ""),
    visaRoute: String(data.visa_route || data.visaRoute || ""),
    track: String(data.industry_track || data.industryTrack || data.track || ""),
    planId: planId || null,
  };
}

export function educationUnsubscribePath(token: string): string {
  return `/api/email/unsubscribe?token=${encodeURIComponent(token)}`;
}
