import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db/index";
import { getProfileById, listEntitlementBlueprintIds } from "./data-plane";
import { intakeBlueprints, profiles } from "../../db/schema";
import { matchingPriorityBoost, resolveSeekerPlan } from "../../lib/subscription-plan";
import {
  blueprintRoute,
  hasRoute,
  routeMatch,
  seekerRouteFromOnboarding,
  type Route,
  type RouteMatchLevel,
} from "../../lib/route";

type OnboardingBlob = Record<string, unknown> | null | undefined;

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function tokenize(...parts: string[]): Set<string> {
  const tokens = new Set<string>();
  for (const part of parts) {
    for (const raw of part.toLowerCase().split(/[^a-z0-9]+/)) {
      if (raw.length >= 3) tokens.add(raw);
    }
  }
  return tokens;
}

function overlapScore(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let hits = 0;
  for (const t of a) {
    if (b.has(t)) hits += 1;
  }
  return hits / Math.max(a.size, b.size);
}

function seekerSignals(profile: NonNullable<Awaited<ReturnType<typeof getProfileById>>>) {
  const onboarding = (profile.onboardingData || {}) as OnboardingBlob;
  const targetRole = asString(
    onboarding?.targetRole || onboarding?.target_role || onboarding?.role || onboarding?.desiredRole
  );
  const targetCompany = asString(
    onboarding?.targetCompany || onboarding?.target_company || onboarding?.company
  );
  const destination = asString(
    onboarding?.destinationCountry || onboarding?.destination_country || onboarding?.country || ""
  );
  const industry = asString(
    onboarding?.industry_track ||
      onboarding?.industryTrack ||
      onboarding?.industry ||
      onboarding?.track
  );
  const company = asString(profile.currentCompany || targetCompany);
  const route = seekerRouteFromOnboarding(onboarding);

  return {
    targetRole,
    targetCompany,
    destination,
    industry,
    company,
    route: hasRoute(route) ? route : null,
    tokens: tokenize(targetRole, targetCompany, destination, industry, company, profile.fullName || ""),
  };
}

/** Route is the strongest signal: exact route outranks any keyword overlap. */
const ROUTE_POINTS: Record<RouteMatchLevel, number> = { exact: 40, corridor: 28, destination: 14, none: 0 };
const ROUTE_REASON: Record<RouteMatchLevel, string | null> = {
  exact: "Your exact route: same origin, destination and track",
  corridor: "Your corridor: same origin and destination",
  destination: "Same destination country",
  none: null,
};

export type MatchResult = {
  blueprint_id: string;
  guide_id: string;
  title: string;
  role_title: string | null;
  company_name: string | null;
  destination_country: string;
  match_score: number;
  reasons: string[];
  route_match: RouteMatchLevel;
  route: Route;
};

function scoreBlueprint(
  signals: ReturnType<typeof seekerSignals>,
  blueprint: typeof intakeBlueprints.$inferSelect,
  earner: typeof profiles.$inferSelect | null
): MatchResult {
  let score = 25;
  const reasons: string[] = [];

  const submission = (blueprint.submission && typeof blueprint.submission === "object" ? blueprint.submission : {}) as {
    origin_country?: string;
  };
  const bpRoute = blueprintRoute({
    target_country: blueprint.targetCountry,
    industry_track: blueprint.industryTrack,
    submission: { origin_country: submission.origin_country },
  });
  const level = routeMatch(signals.route, bpRoute);
  score += ROUTE_POINTS[level];
  const routeReason = ROUTE_REASON[level];
  if (routeReason) reasons.push(routeReason);
  if (level === "none" && !signals.route && asString(blueprint.targetCountry) === "global") {
    score += 10;
    reasons.push("Global blueprint");
  }

  const bpRole = asString(blueprint.roleTitle || blueprint.title);
  const roleOverlap = overlapScore(tokenize(signals.targetRole), tokenize(bpRole));
  if (roleOverlap >= 0.25) {
    score += Math.round(roleOverlap * 25);
    reasons.push("Role title overlap");
  }

  const bpCompany = asString(blueprint.companyName);
  if (
    signals.targetCompany &&
    bpCompany &&
    (bpCompany.includes(signals.targetCompany) || signals.targetCompany.includes(bpCompany))
  ) {
    score += 15;
    reasons.push("Target company proximity");
  }

  const bpTrack = asString(blueprint.industryTrack);
  if (
    level !== "exact" &&
    signals.industry &&
    bpTrack &&
    (bpTrack.includes(signals.industry) || signals.industry.includes(bpTrack))
  ) {
    score += 8;
    reasons.push("Industry track match");
  }

  if (earner?.subscriptionStatus === "plus_subscriber") {
    score += 5;
    reasons.push("Guide is HIDI Plus");
  }
  if ((earner?.successScore ?? 0) >= 90) {
    score += 5;
    reasons.push("High guide success score");
  }

  const textOverlap = overlapScore(
    signals.tokens,
    tokenize(
      blueprint.title || "",
      blueprint.roleTitle || "",
      blueprint.companyName || "",
      blueprint.industryTrack || "",
      blueprint.descriptionText || ""
    )
  );
  score += Math.round(textOverlap * 15);
  score = Math.max(0, Math.min(99.5, Math.round(score * 10) / 10));
  if (reasons.length === 0) reasons.push("General marketplace fit");

  return {
    blueprint_id: blueprint.id,
    guide_id: blueprint.earnerId,
    title: blueprint.title,
    role_title: blueprint.roleTitle,
    company_name: blueprint.companyName,
    destination_country: blueprint.targetCountry,
    match_score: score,
    reasons,
    route_match: level,
    route: bpRoute,
  };
}

export async function matchCandidateToBlueprints(opts: {
  candidateId: string;
  blueprintId?: string;
  limit?: number;
}): Promise<{
  status: "matched" | "no_matches";
  candidate_id: string;
  matches: MatchResult[];
  best?: MatchResult;
  recommendations: string[];
}> {
  const seeker = await getProfileById(opts.candidateId);
  if (!seeker) {
    throw new Error("Candidate profile not found");
  }
  const signals = seekerSignals(seeker);
  const unlocked = new Set(await listEntitlementBlueprintIds(opts.candidateId));
  const seekerPlan = resolveSeekerPlan(seeker);
  const seekerBoost = matchingPriorityBoost(seekerPlan);

  let blueprints: (typeof intakeBlueprints.$inferSelect)[] = [];
  if (opts.blueprintId) {
    blueprints = await db
      .select()
      .from(intakeBlueprints)
      .where(
        and(
          sql`${intakeBlueprints.id} = ${opts.blueprintId}::uuid`,
          eq(intakeBlueprints.status, "active")
        )
      )
      .limit(1);
  } else {
    blueprints = await db
      .select()
      .from(intakeBlueprints)
      .where(eq(intakeBlueprints.status, "active"))
      .orderBy(desc(intakeBlueprints.createdAt))
      .limit(100);
  }

  const earnerIds = [...new Set(blueprints.map((b) => b.earnerId))];
  const earnerMap = new Map<string, typeof profiles.$inferSelect>();
  if (earnerIds.length > 0) {
    const earners = await db.select().from(profiles).where(inArray(profiles.id, earnerIds));
    for (const earner of earners) earnerMap.set(earner.id, earner);
  }

  // A seeker who has chosen a route is never shown blueprints for another destination.
  const candidates = signals.route
    ? blueprints.filter((bp) => {
        const submission = (bp.submission && typeof bp.submission === "object" ? bp.submission : {}) as { origin_country?: string };
        return (
          routeMatch(
            signals.route,
            blueprintRoute({ target_country: bp.targetCountry, industry_track: bp.industryTrack, submission })
          ) !== "none"
        );
      })
    : blueprints;

  const scored = candidates
    .map((bp) => {
      const result = scoreBlueprint(signals, bp, earnerMap.get(bp.earnerId) || null);
      if (seekerBoost > 0) {
        result.match_score = Math.min(99.5, Math.round((result.match_score + seekerBoost) * 10) / 10);
        result.reasons.unshift(
          seekerPlan === "premium" ? "Premium matching priority" : "Pro matching priority"
        );
      }
      return result;
    })
    .sort((a, b) => b.match_score - a.match_score);

  const limit = Math.min(Math.max(opts.limit || 5, 1), 20);
  const matches = scored.slice(0, limit);
  const best = matches[0];

  const recommendations: string[] = [];
  if (best) {
    recommendations.push(`Prioritize "${best.title}" (${best.match_score}% fit)`);
    if (!unlocked.has(best.blueprint_id)) {
      recommendations.push("Unlock the top blueprint to access documents and guide notes");
    }
    recommendations.push("Book a 1-on-1 with the matched guide after reviewing the intake pack");
    if (best.destination_country) {
      recommendations.push(`Verify visa transition documents for ${best.destination_country}`);
    }
  } else if (signals.route) {
    recommendations.push(
      `No live blueprints for ${signals.route.origin} → ${signals.route.destination} yet — we'll notify you the moment one is approved`
    );
  } else {
    recommendations.push("Set your route in Settings so we can match you with earners who made the same move");
  }

  return {
    status: matches.length ? "matched" : "no_matches",
    candidate_id: opts.candidateId,
    matches,
    best,
    recommendations,
  };
}
