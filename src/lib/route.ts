/**
 * The route is HIDI's unit of connection: origin country → destination
 * country · industry track (e.g. "Zimbabwe → United Kingdom · Software & IT").
 *
 * Seekers pick one route. Earners serve one or more (their own relocation
 * plus every blueprint they publish). Everything that shows one side to the
 * other — mentors, blueprints, matches, messages, demand counts — goes
 * through `routeMatch` so the rule is the same in every surface.
 *
 * Pure module: safe to import from React and from the Express server.
 */
import { DESTINATION_COUNTRIES, ORIGIN_COUNTRIES } from "../data/countries";

export type Route = {
  origin: string;
  destination: string;
  /** Canonical track id from TRACKS, or "" when unknown. */
  track: string;
};

export type TrackId =
  | "it"
  | "healthcare"
  | "finance"
  | "engineering"
  | "education"
  | "trades"
  | "hospitality"
  | "logistics"
  | "other";

export const TRACKS: { id: TrackId; label: string; aliases: string[] }[] = [
  { id: "it", label: "Software & IT", aliases: ["tech", "it", "software", "developer", "engineer software", "data", "cyber", "cloud", "devops", "product"] },
  { id: "healthcare", label: "Healthcare & Nursing", aliases: ["healthcare", "health", "nursing", "nurse", "care worker", "clinical", "medical", "doctor", "pharmacy", "nhs"] },
  { id: "finance", label: "Finance & Accounting", aliases: ["finance", "accounting", "accountant", "audit", "banking", "actuar", "tax"] },
  { id: "engineering", label: "Engineering", aliases: ["engineering", "mechanical", "civil", "electrical", "chemical", "construction engineer"] },
  { id: "education", label: "Education", aliases: ["education", "teacher", "teaching", "lecturer", "academic"] },
  { id: "trades", label: "Skilled trades", aliases: ["trades", "trade", "electrician", "plumber", "welder", "carpenter", "hvac"] },
  { id: "hospitality", label: "Hospitality & care", aliases: ["hospitality", "hotel", "chef", "social care", "caregiver", "childcare"] },
  { id: "logistics", label: "Logistics & supply chain", aliases: ["logistics", "supply chain", "driver", "warehouse", "procurement", "transport"] },
  { id: "other", label: "Other", aliases: ["other", "general"] },
];

const COUNTRY_ALIASES: Record<string, string> = {
  uk: "United Kingdom",
  "u.k.": "United Kingdom",
  britain: "United Kingdom",
  "great britain": "United Kingdom",
  england: "United Kingdom",
  scotland: "United Kingdom",
  wales: "United Kingdom",
  usa: "United States",
  us: "United States",
  "u.s.": "United States",
  "u.s.a.": "United States",
  america: "United States",
  "united states of america": "United States",
  uae: "United Arab Emirates",
  emirates: "United Arab Emirates",
  dubai: "United Arab Emirates",
  "abu dhabi": "United Arab Emirates",
  holland: "Netherlands",
  "the netherlands": "Netherlands",
  deutschland: "Germany",
  "republic of ireland": "Ireland",
  eire: "Ireland",
  "south korea": "South Korea",
  korea: "South Korea",
  "czech republic": "Czechia",
};

const KNOWN_COUNTRIES = new Map<string, string>();
for (const c of [...ORIGIN_COUNTRIES, ...DESTINATION_COUNTRIES]) {
  KNOWN_COUNTRIES.set(c.name.toLowerCase(), c.name);
  KNOWN_COUNTRIES.set(c.iso.toLowerCase(), c.name);
}

function clean(v: unknown): string {
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
}

/** "uk", "UK ", "United kingdom" → "United Kingdom". Unknown names are kept, title-cased as typed. */
export function normalizeCountry(raw: unknown): string {
  const v = clean(raw);
  if (!v) return "";
  const key = v.toLowerCase();
  if (COUNTRY_ALIASES[key]) return COUNTRY_ALIASES[key];
  const known = KNOWN_COUNTRIES.get(key);
  if (known) return known;
  // "United Kingdom (London)" or "London, United Kingdom" → try each fragment
  for (const part of key.split(/[,(/)]/).map((p) => p.trim()).filter(Boolean)) {
    if (COUNTRY_ALIASES[part]) return COUNTRY_ALIASES[part];
    const k = KNOWN_COUNTRIES.get(part);
    if (k) return k;
  }
  return v;
}

export function sameCountry(a: unknown, b: unknown): boolean {
  const na = normalizeCountry(a);
  const nb = normalizeCountry(b);
  return Boolean(na && nb && na.toLowerCase() === nb.toLowerCase());
}

/** Free text ("tech", "Healthcare & Nursing", "Senior Nurse @ NHS") → TrackId or "". */
export function normalizeTrack(raw: unknown): TrackId | "" {
  const v = clean(raw).toLowerCase();
  if (!v) return "";
  for (const t of TRACKS) {
    if (t.id === v || t.label.toLowerCase() === v) return t.id;
  }
  for (const t of TRACKS) {
    if (t.id === "other") continue;
    for (const alias of t.aliases) {
      if (alias.length <= 3 ? new RegExp(`(^|[^a-z])${alias}([^a-z]|$)`).test(v) : v.includes(alias)) {
        return t.id;
      }
    }
  }
  return "";
}

export function trackLabel(id: string | null | undefined): string {
  return TRACKS.find((t) => t.id === id)?.label || "";
}

export function makeRoute(origin: unknown, destination: unknown, track?: unknown): Route {
  return {
    origin: normalizeCountry(origin),
    destination: normalizeCountry(destination),
    track: normalizeTrack(track),
  };
}

export function hasRoute(r: Route | null | undefined): r is Route {
  return Boolean(r && r.origin && r.destination);
}

export function routeKey(r: Route): string {
  return `${r.origin.toLowerCase()}|${r.destination.toLowerCase()}|${r.track}`;
}

export function routeLabel(r: Route, opts: { withTrack?: boolean } = {}): string {
  const base = r.origin && r.destination ? `${r.origin} → ${r.destination}` : r.destination || r.origin || "your route";
  const track = opts.withTrack === false ? "" : trackLabel(r.track);
  return track ? `${base} · ${track}` : base;
}

/**
 * How well an offer (earner, blueprint, mentor) fits what a seeker selected.
 * - exact:       same origin, destination and track
 * - corridor:    same origin and destination (track missing on one side or different)
 * - destination: same destination only
 * - none:        nothing in common (or the seeker has no route yet)
 */
export type RouteMatchLevel = "exact" | "corridor" | "destination" | "none";

export const ROUTE_LEVEL_SCORE: Record<RouteMatchLevel, number> = {
  exact: 3,
  corridor: 2,
  destination: 1,
  none: 0,
};

export function routeMatch(seeker: Route | null | undefined, offer: Route | null | undefined): RouteMatchLevel {
  if (!seeker || !offer || !seeker.destination || !offer.destination) return "none";
  if (!sameCountry(seeker.destination, offer.destination)) return "none";
  if (!seeker.origin || !offer.origin || !sameCountry(seeker.origin, offer.origin)) return "destination";
  if (seeker.track && offer.track && seeker.track === offer.track) return "exact";
  return "corridor";
}

/** Best level across several offered routes (an earner can serve many). */
export function bestRouteMatch(seeker: Route | null | undefined, offers: Route[]): RouteMatchLevel {
  let best: RouteMatchLevel = "none";
  for (const o of offers) {
    const lvl = routeMatch(seeker, o);
    if (ROUTE_LEVEL_SCORE[lvl] > ROUTE_LEVEL_SCORE[best]) best = lvl;
    if (best === "exact") break;
  }
  return best;
}

/** What a seeker sees by default. Off-route offers are hidden unless they widen scope. */
export function isOnRoute(level: RouteMatchLevel): boolean {
  return level === "exact" || level === "corridor";
}

export function routeMatchLabel(level: RouteMatchLevel): { label: string; tone: "emerald" | "teal" | "gray" } | null {
  switch (level) {
    case "exact":
      return { label: "Your exact route", tone: "emerald" };
    case "corridor":
      return { label: "Your corridor", tone: "teal" };
    case "destination":
      return { label: "Same destination", tone: "gray" };
    case "none":
      return null;
    default: {
      const exhaustive: never = level;
      return exhaustive;
    }
  }
}

/** Seeker route from the onboarding blob (tolerates every historical key). */
export function seekerRouteFromOnboarding(onboarding: unknown): Route {
  const d = (onboarding && typeof onboarding === "object" ? onboarding : {}) as Record<string, unknown>;
  const origin = d.origin_country ?? d.originCountry ?? d.origin ?? d.currentCountry;
  const destination = d.destination_country ?? d.destinationCountry ?? d.destination ?? d.country;
  const track = d.industry_track ?? d.industryTrack ?? d.track ?? d.industry ?? d.target_role ?? d.targetRole ?? d.currentRole;
  return makeRoute(origin, destination, track);
}

/**
 * The earner's own relocation. Their onboarding stores the country they
 * landed in as `currentCountry`; the home country arrives via
 * `origin_country` (settings / newer onboarding).
 */
export function earnerProfileRoute(onboarding: unknown): Route {
  const d = (onboarding && typeof onboarding === "object" ? onboarding : {}) as Record<string, unknown>;
  const origin = d.origin_country ?? d.originCountry ?? d.home_country ?? d.homeCountry;
  const destination = d.destination_country ?? d.destinationCountry ?? d.currentCountry ?? d.destination;
  const track = d.industry_track ?? d.industryTrack ?? d.track ?? d.roleTitle;
  return makeRoute(origin, destination, track);
}

/** Route a blueprint listing is sold on. */
export function blueprintRoute(bp: {
  target_country?: string | null;
  destination_country?: string | null;
  industry_track?: string | null;
  submission?: { origin_country?: string | null } | null;
}): Route {
  return makeRoute(bp.submission?.origin_country, bp.destination_country ?? bp.target_country, bp.industry_track);
}

/** Unique routes, exact-first when compared to a seeker. */
export function dedupeRoutes(routes: Route[]): Route[] {
  const seen = new Set<string>();
  const out: Route[] = [];
  for (const r of routes) {
    if (!hasRoute(r)) continue;
    const k = routeKey(r);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r);
  }
  return out;
}

export function sortByRouteMatch<T>(rows: T[], seeker: Route | null | undefined, offersOf: (row: T) => Route[]): T[] {
  return [...rows].sort(
    (a, b) => ROUTE_LEVEL_SCORE[bestRouteMatch(seeker, offersOf(b))] - ROUTE_LEVEL_SCORE[bestRouteMatch(seeker, offersOf(a))]
  );
}
