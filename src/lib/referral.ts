import { SEEKER_PLANS, formatMonthlyPrice } from "../config/pricing";
import { DESTINATION_COUNTRIES, ORIGIN_COUNTRIES } from "../data/countries";
import { makeRoute, normalizeCountry, normalizeTrack, routeLabel, TRACKS, type TrackId } from "./route";

/** Paid conversion bonus for both sides. One extra report + CV + apply. */
export const REFERRAL_REWARD_TOKENS = 80;
/** Referrer credits per calendar month (UTC). Referee still gets the welcome grant. */
export const REFERRAL_MONTHLY_CAP = 5;
export const PATHWAY_PREFS_KEY = "hidi_pathway_prefs";

export type PathwayPrefs = {
  origin?: string;
  destination?: string;
  track?: string;
  ref?: string;
};

export type CorridorShareInput = {
  origin?: string | null;
  destination?: string | null;
  track?: string | null;
  jobTitle?: string | null;
  company?: string | null;
  matchScore?: number | null;
  firstName?: string | null;
  joinUrl: string;
};

const ISO_TO_NAME = new Map<string, string>();
const NAME_TO_ISO = new Map<string, string>();
for (const row of [...ORIGIN_COUNTRIES, ...DESTINATION_COUNTRIES]) {
  ISO_TO_NAME.set(row.iso.toLowerCase(), row.name);
  NAME_TO_ISO.set(row.name.toLowerCase(), row.iso.toLowerCase());
}

export function countryIso(name: string | null | undefined): string {
  const normalized = normalizeCountry(name);
  if (!normalized) return "";
  return NAME_TO_ISO.get(normalized.toLowerCase()) || "";
}

export function countryFromIso(iso: string | null | undefined): string {
  const key = String(iso || "").trim().toLowerCase();
  return ISO_TO_NAME.get(key) || "";
}

export function normalizeReferralCode(raw: string | null | undefined): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 12);
}

export function isPaidSeekerPlanId(planId: string | null | undefined): boolean {
  switch (planId) {
    case "starter":
    case "pro":
    case "premium":
      return true;
    case "free":
    case "legal_solo":
    case "legal_featured":
      return false;
    default:
      return false;
  }
}

export function freePlanBlocksAction(actionId: string): boolean {
  return actionId === "job_apply" || actionId === "application_package";
}

export function utcMonthStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/** Paywall copy for Free seekers. Names the listing and Starter $14.99. */
export function starterPaywallCopy(actionId: string, jobTitle?: string | null): string {
  const starter = SEEKER_PLANS.starter;
  const named = String(jobTitle || "").trim();
  const jobBit = named ? ` for ${named}` : "";
  const price = `${starter.name} (${formatMonthlyPrice(starter.priceCents)}, ${starter.includedTokens.toLocaleString()} tokens)`;
  switch (actionId) {
    case "job_apply":
      return `Apply with HIDI${jobBit} is on ${price}. Open listing stays free.`;
    case "application_package":
      return `The application package${jobBit} is on ${price}. Open listing stays free.`;
    default:
      return `This HIDI job tool${jobBit} is on ${price}.`;
  }
}

export function digestInviteCopy(joinUrl: string): string {
  return `Someone at home hunting the same corridor? Send them this link — you both get ${REFERRAL_REWARD_TOKENS} tokens when they start Starter.\n${joinUrl}`;
}

export function corridorSlug(
  origin?: string | null,
  destination?: string | null,
  track?: string | null
): string {
  const originIso = countryIso(origin);
  const destIso = countryIso(destination);
  const trackId = normalizeTrack(track) || "";
  const parts = [originIso, destIso, trackId].filter(Boolean);
  return parts.join("-");
}

export function parseCorridorSlug(slug: string | null | undefined): PathwayPrefs | null {
  const parts = String(slug || "")
    .trim()
    .toLowerCase()
    .split("-")
    .filter(Boolean);
  if (parts.length < 2) return null;
  if (parts[0].length !== 2 || parts[1].length !== 2) return null;
  const origin = countryFromIso(parts[0]);
  const destination = countryFromIso(parts[1]);
  if (!origin || !destination) return null;
  const trackPart = parts.slice(2).join("-");
  const track = normalizeTrack(trackPart) || (TRACKS.some((t) => t.id === trackPart) ? (trackPart as TrackId) : "");
  return { origin, destination, track: track || undefined };
}

export function joinPath(opts: {
  origin?: string | null;
  destination?: string | null;
  track?: string | null;
  referralCode?: string | null;
}): string {
  const slug = corridorSlug(opts.origin, opts.destination, opts.track) || "corridor";
  const code = normalizeReferralCode(opts.referralCode);
  const qs = code ? `?ref=${encodeURIComponent(code)}` : "";
  return `/join/${slug}${qs}`;
}

export function joinUrl(
  opts: {
    origin?: string | null;
    destination?: string | null;
    track?: string | null;
    referralCode?: string | null;
  },
  originHost: string
): string {
  return `${originHost.replace(/\/$/, "")}${joinPath(opts)}`;
}

export function corridorShareText(input: CorridorShareInput): string {
  const route = makeRoute(input.origin, input.destination, input.track);
  const corridor = routeLabel(route, { withTrack: true });
  const who = String(input.firstName || "").trim() || "Someone on HIDI";
  const role = [input.jobTitle, input.company].filter(Boolean).join(" at ");
  const score =
    typeof input.matchScore === "number" && Number.isFinite(input.matchScore)
      ? ` (${Math.round(input.matchScore)}% corridor fit)`
      : "";
  if (role) {
    return `${who} found ${role} for ${corridor}${score}.\n${input.joinUrl}`;
  }
  return `Live roles on the ${corridor} corridor.\n${input.joinUrl}`;
}

export type ReferralCreditDecision = "credit_both" | "credit_referee_only" | "skip";

export function referralCreditDecision(opts: {
  alreadyCredited: boolean;
  creditedThisMonth: number;
}): ReferralCreditDecision {
  if (opts.alreadyCredited) return "skip";
  if (opts.creditedThisMonth >= REFERRAL_MONTHLY_CAP) return "credit_referee_only";
  return "credit_both";
}

export function readPathwayPrefs(): PathwayPrefs {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(PATHWAY_PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PathwayPrefs;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function mergePathwayPrefs(patch: PathwayPrefs): PathwayPrefs {
  const next: PathwayPrefs = { ...readPathwayPrefs() };
  if (patch.origin) next.origin = patch.origin;
  if (patch.destination) next.destination = patch.destination;
  if (patch.track) next.track = patch.track;
  if (patch.ref) next.ref = normalizeReferralCode(patch.ref) || next.ref;
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(PATHWAY_PREFS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }
  return next;
}

export function persistSearchPathwayPrefs(search: string): PathwayPrefs {
  const params = new URLSearchParams(search);
  return mergePathwayPrefs({
    origin: params.get("origin") || undefined,
    destination: params.get("destination") || undefined,
    track: params.get("track") || undefined,
    ref: params.get("ref") || undefined,
  });
}
