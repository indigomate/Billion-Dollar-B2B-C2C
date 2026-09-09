import {
  SEEKER_PLANS,
  type LegalPlanId,
  type SeekerPlanId,
  type SubscriptionPlanId,
  isLegalPlanId,
  isSeekerPlanId,
} from "../config/pricing";

export type LegacySubscriptionStatus = "free" | "plus_subscriber";

export type PlanProfileFields = {
  subscriptionPlan?: string | null;
  subscription_plan?: string | null;
  subscriptionStatus?: string | null;
  subscription_status?: string | null;
};

/**
 * Existing plus_subscriber rows map to HIDI Pro. Paid legal/seeker plans are stored
 * on subscription_plan; the legacy enum stays plus_subscriber whenever the user is paid.
 */
export function resolveSubscriptionPlan(profile: PlanProfileFields | null | undefined): SubscriptionPlanId {
  const explicit = profile?.subscriptionPlan || profile?.subscription_plan || "";
  if (isSeekerPlanId(explicit) || isLegalPlanId(explicit)) return explicit;

  const status = profile?.subscriptionStatus || profile?.subscription_status || "free";
  if (status === "plus_subscriber") return "pro";
  return "free";
}

export function resolveSeekerPlan(profile: PlanProfileFields | null | undefined): SeekerPlanId {
  const plan = resolveSubscriptionPlan(profile);
  return isSeekerPlanId(plan) ? plan : "free";
}

export function resolveLegalPlan(profile: PlanProfileFields | null | undefined): LegalPlanId | "free" {
  const plan = resolveSubscriptionPlan(profile);
  return isLegalPlanId(plan) ? plan : "free";
}

export function legacyStatusForPlan(plan: SubscriptionPlanId): LegacySubscriptionStatus {
  return plan === "free" ? "free" : "plus_subscriber";
}

export function isTokenExemptProfile(profile: PlanProfileFields | null | undefined): boolean {
  const plan = resolveSeekerPlan(profile);
  return SEEKER_PLANS[plan].tokenExempt;
}

export function matchingPriorityBoost(plan: SeekerPlanId): number {
  switch (plan) {
    case "premium":
      return 8;
    case "pro":
      return 5;
    case "starter":
    case "free":
      return 0;
    default: {
      const exhaustive: never = plan;
      throw new Error(`Unhandled seeker plan: ${exhaustive}`);
    }
  }
}

export const LEGACY_PLAN_ALIASES: Record<string, SubscriptionPlanId> = {
  free: "free",
  hidi_plus: "pro",
  plus: "pro",
  pathway_subscription: "pro",
  hidi_pro_subscription: "pro",
  hidi_pro: "pro",
  pro: "pro",
  starter: "starter",
  premium: "premium",
  legal_solo: "legal_solo",
  solo_lawyer: "legal_solo",
  legal_featured: "legal_featured",
  featured_firm: "legal_featured",
};

export function parseCheckoutPlanId(raw: string | null | undefined): SubscriptionPlanId | null {
  if (!raw) return null;
  const mapped = LEGACY_PLAN_ALIASES[raw];
  return mapped ?? null;
}
