/**
 * Single source of truth for HIDI catalog prices, subscription allotments,
 * discounts, and earner payout rules.
 *
 * Dollar amounts live here. Job-tool token *costs* live in pricing_tokens.json.
 * Monthly token *grants* live on each seeker plan (`includedTokens`).
 * UI and backend calculations must import from this module — do not hardcode
 * plan or catalog dollar figures in components or route handlers.
 */

export const PRICING_CURRENCY = "USD" as const;

export type SeekerPlanId = "free" | "starter" | "pro" | "premium";
export type LegalPlanId = "legal_solo" | "legal_featured";
export type SubscriptionPlanId = SeekerPlanId | LegalPlanId;
export type CatalogItemId = "blueprint" | "insider_session";
export type EducationScope = "none" | "intro" | "matched_corridor" | "all";
export type MatchingPriority = "standard" | "priority" | "top";

export type CatalogItemConfig = {
  id: CatalogItemId;
  name: string;
  listPriceCents: number;
  description: string;
};

export type SeekerPlanConfig = {
  id: SeekerPlanId;
  side: "seeker";
  name: string;
  stripeProductName: string;
  priceCents: number;
  interval: "month";
  stripePriceEnvKey: string | null;
  description: string;
  featured?: boolean;
  matchReports: string;
  includedBlueprintUnlocks: number;
  blueprintDiscountBps: number;
  includedInsiderSessions: number;
  sessionDiscountBps: number;
  corridorsTracked: number;
  educationScope: EducationScope;
  matchingPriority: MatchingPriority;
  /** Monthly included tokens for job tools (deep report, CV, apply). Resets each period. */
  includedTokens: number;
  /** Guided transformation horizon this plan is sold against. */
  roadmapMonths: 3 | 6;
  /** @deprecated All seeker plans meter tokens. Kept false for API compatibility. */
  tokenExempt: boolean;
  applyTracking: string;
  features: string[];
};

export type LegalPlanConfig = {
  id: LegalPlanId;
  side: "legal";
  name: string;
  stripeProductName: string;
  priceCents: number;
  interval: "month";
  stripePriceEnvKey: string;
  description: string;
  featured?: boolean;
  referralCommissionBps: 0;
  corridors: "single" | "multi";
  features: string[];
};

export const CATALOG_ITEMS: Record<CatalogItemId, CatalogItemConfig> = {
  blueprint: {
    id: "blueprint",
    name: "Corridor Blueprint",
    listPriceCents: 5000,
    description: "Unlock a verified corridor placement blueprint from an Earner Mentor.",
  },
  insider_session: {
    id: "insider_session",
    name: "Insider Session",
    listPriceCents: 11900,
    description: "45-minute 1-on-1 strategy call with a placed Earner in your target corridor.",
  },
};

export const SEEKER_PLANS: Record<SeekerPlanId, SeekerPlanConfig> = {
  free: {
    id: "free",
    side: "seeker",
    name: "Free",
    stripeProductName: "HIDI Seeker Free",
    priceCents: 0,
    interval: "month",
    stripePriceEnvKey: null,
    description: "A 3-month guided loop — intake, a Market Value Score, and one working job cycle.",
    matchReports: "150 tokens / month (about 3 deep reports, 1 CV, and 1 apply)",
    includedBlueprintUnlocks: 0,
    blueprintDiscountBps: 0,
    includedInsiderSessions: 0,
    sessionDiscountBps: 0,
    corridorsTracked: 1,
    educationScope: "none",
    matchingPriority: "standard",
    includedTokens: 150,
    roadmapMonths: 3,
    tokenExempt: false,
    applyTracking: "1 apply included in the monthly token grant",
    features: [
      "3-month Audit & Foundation roadmap — corridor, score, and first blueprint",
      "150 tokens each month — enough for a real job loop (reports, a CV, and one apply)",
      "Career Vault keeps every AI artifact when you change phases",
      "Corridor Blueprint unlocks at list price",
      "Insider Sessions at list price",
      "Track 1 corridor at a time",
      "Standard Earner matching",
    ],
  },
  starter: {
    id: "starter",
    side: "seeker",
    name: "Starter",
    stripeProductName: "HIDI Seeker Starter",
    priceCents: 1499,
    interval: "month",
    stripePriceEnvKey: "STRIPE_PRICE_SEEKER_STARTER",
    description: "A 3-month execution sprint of reports, CVs, applies, and member pricing on blueprints.",
    matchReports: "500 tokens / month for deep reports, CVs, and applies",
    includedBlueprintUnlocks: 0,
    blueprintDiscountBps: 2000,
    includedInsiderSessions: 0,
    sessionDiscountBps: 1000,
    corridorsTracked: 1,
    educationScope: "intro",
    matchingPriority: "standard",
    includedTokens: 500,
    roadmapMonths: 3,
    tokenExempt: false,
    applyTracking: "Included in the 500-token monthly grant",
    features: [
      "3-month Execution & Compounding sprint with monthly token resets",
      "500 tokens each month — a focused hunt of reports, CVs, and applies",
      "Mock interview debriefs and recruiter targeting from the token grant",
      "20% off Corridor Blueprints",
      "10% off Insider Sessions",
      "Track 1 corridor at a time",
      "Free intro education content",
      "Standard Earner matching",
    ],
  },
  pro: {
    id: "pro",
    side: "seeker",
    name: "HIDI Pro",
    stripeProductName: "HIDI Seeker Pro",
    priceCents: 2499,
    interval: "month",
    stripePriceEnvKey: "STRIPE_PRICE_SEEKER_PRO",
    description: "A 6-month transformation: job tools, 3 blueprint unlocks, and a Career Vault that survives the landing.",
    featured: true,
    matchReports: "1,200 tokens / month for deep reports, CVs, and applies",
    includedBlueprintUnlocks: 3,
    blueprintDiscountBps: 3000,
    includedInsiderSessions: 0,
    sessionDiscountBps: 1500,
    corridorsTracked: 1,
    educationScope: "matched_corridor",
    matchingPriority: "priority",
    includedTokens: 1200,
    roadmapMonths: 6,
    tokenExempt: false,
    applyTracking: "Included in the 1,200-token monthly grant",
    features: [
      "6-month guided roadmap through Audit, Execution, and Career Insurance",
      "1,200 tokens each month for reports, CVs, applies, and mock interviews",
      "3 Corridor Blueprint unlocks included each billing period, then 30% off",
      "15% off Insider Sessions",
      "Career Vault + first-90-days mode after you land",
      "Track 1 corridor at a time",
      "Full education library for your matched corridor",
      "Priority Earner matching",
    ],
  },
  premium: {
    id: "premium",
    side: "seeker",
    name: "Premium",
    stripeProductName: "HIDI Seeker Premium",
    priceCents: 7999,
    interval: "month",
    stripePriceEnvKey: "STRIPE_PRICE_SEEKER_PREMIUM",
    description: "A 6-month operating system: multi-corridor tracking, a large token grant, included sessions, and post-hire growth.",
    matchReports: "3,000 tokens / month with priority processing",
    includedBlueprintUnlocks: 8,
    blueprintDiscountBps: 4000,
    includedInsiderSessions: 1,
    sessionDiscountBps: 2000,
    corridorsTracked: 3,
    educationScope: "all",
    matchingPriority: "top",
    includedTokens: 3000,
    roadmapMonths: 6,
    tokenExempt: false,
    applyTracking: "Included in the 3,000-token monthly grant",
    features: [
      "6-month Career Insurance loop — land, then first-90-days internal growth",
      "3,000 tokens each month for reports, CVs, applications, and recruiter briefs",
      "8 Corridor Blueprint unlocks included each billing period, then 40% off",
      "1 Insider Session included each billing period, then 20% off",
      "Track up to 3 corridors at once",
      "Full education library across all corridors & job titles",
      "Top-priority Earner matching and faster booking",
    ],
  },
};

export const LEGAL_PLANS: Record<LegalPlanId, LegalPlanConfig> = {
  legal_solo: {
    id: "legal_solo",
    side: "legal",
    name: "Solo Practitioner",
    stripeProductName: "HIDI Legal Solo Practitioner",
    priceCents: 14900,
    interval: "month",
    stripePriceEnvKey: "STRIPE_PRICE_LEGAL_SOLO",
    description: "Ideal for solo licensed immigration attorneys targeting a single corridor route.",
    referralCommissionBps: 0,
    corridors: "single",
    features: [
      "Single corridor directory listing (UK, Canada, or Germany)",
      "Verified Legal Partner badge (upon bar check)",
      "Direct client inquiry routing (no middleman)",
      "Lawyer workspace & consultation scheduler",
      "$0 referral commission (bar-ethics compliant flat subscription)",
    ],
  },
  legal_featured: {
    id: "legal_featured",
    side: "legal",
    name: "Featured Law Firm",
    stripeProductName: "HIDI Legal Featured Law Firm",
    priceCents: 34900,
    interval: "month",
    stripePriceEnvKey: "STRIPE_PRICE_LEGAL_FEATURED",
    description: "Built for boutique and full-service immigration law firms covering multiple visa corridors.",
    featured: true,
    referralCommissionBps: 0,
    corridors: "multi",
    features: [
      "Multi-corridor priority directory placement",
      "Featured partner spotlight on seeker dashboards",
      "Priority client inquiry routing & stage tracking",
      "Dedicated partner success manager",
      "$0 referral commission (bar-ethics compliant flat subscription)",
    ],
  },
};

export const STRIPE_PRICE_ENV_KEYS = {
  starter: SEEKER_PLANS.starter.stripePriceEnvKey,
  pro: SEEKER_PLANS.pro.stripePriceEnvKey,
  premium: SEEKER_PLANS.premium.stripePriceEnvKey,
  legal_solo: LEGAL_PLANS.legal_solo.stripePriceEnvKey,
  legal_featured: LEGAL_PLANS.legal_featured.stripePriceEnvKey,
} as const;

/** Volume-tiered earner share of the amount actually charged. Running count, not retroactive. */
export const EARNER_PAYOUT = {
  /** Transactions 1–10 this calendar month. */
  tier1Through: 10,
  tier1Bps: 7000,
  /** Transactions 11–30 this calendar month. */
  tier2Through: 30,
  tier2Bps: 6000,
  /** Transactions 31+ this calendar month. */
  tier3Bps: 5000,
  /** Midpoint of the 7–14 day hold-back window. */
  holdbackDays: 10,
  minimumPayoutCents: 2500,
  coreGuaranteeMinCents: 15000,
  coreGuaranteeMaxCents: 30000,
} as const;

export type CatalogQuote = {
  item: CatalogItemId;
  listPriceCents: number;
  discountBps: number;
  discountedPriceCents: number;
  includedAllotment: number;
  usedThisPeriod: number;
  remainingIncluded: number;
  coveredByAllotment: boolean;
  /** Amount to charge the seeker (0 when an included allotment is redeemed). */
  chargeCents: number;
  /** Amount used for earner payout math (catalog value even on allotment redemptions). */
  payoutBasisCents: number;
};

export function formatUsdFromCents(cents: number): string {
  const dollars = cents / 100;
  const fractionDigits = Math.abs(cents) % 100 === 0 ? 0 : 2;
  return dollars.toLocaleString("en-US", {
    style: "currency",
    currency: PRICING_CURRENCY,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

export function formatMonthlyPrice(cents: number): string {
  return `${formatUsdFromCents(cents)}/mo`;
}

export function isSeekerPlanId(value: string | null | undefined): value is SeekerPlanId {
  return value === "free" || value === "starter" || value === "pro" || value === "premium";
}

export function isLegalPlanId(value: string | null | undefined): value is LegalPlanId {
  return value === "legal_solo" || value === "legal_featured";
}

export function isPaidSubscriptionPlanId(value: string | null | undefined): value is Exclude<
  SubscriptionPlanId,
  "free"
> {
  return isSeekerPlanId(value) ? value !== "free" : isLegalPlanId(value);
}

export function getSeekerPlan(planId: SeekerPlanId): SeekerPlanConfig {
  return SEEKER_PLANS[planId];
}

export function getLegalPlan(planId: LegalPlanId): LegalPlanConfig {
  return LEGAL_PLANS[planId];
}

export function getPaidPlan(planId: Exclude<SubscriptionPlanId, "free">): SeekerPlanConfig | LegalPlanConfig {
  switch (planId) {
    case "starter":
    case "pro":
    case "premium":
      return SEEKER_PLANS[planId];
    case "legal_solo":
    case "legal_featured":
      return LEGAL_PLANS[planId];
    default: {
      const exhaustive: never = planId;
      throw new Error(`Unhandled paid plan: ${exhaustive}`);
    }
  }
}

export function listSeekerPlans(): SeekerPlanConfig[] {
  return [SEEKER_PLANS.free, SEEKER_PLANS.starter, SEEKER_PLANS.pro, SEEKER_PLANS.premium];
}

export function listPaidSeekerPlans(): SeekerPlanConfig[] {
  return [SEEKER_PLANS.starter, SEEKER_PLANS.pro, SEEKER_PLANS.premium];
}

export function listLegalPlans(): LegalPlanConfig[] {
  return [LEGAL_PLANS.legal_solo, LEGAL_PLANS.legal_featured];
}

export function applyDiscountBps(listPriceCents: number, discountBps: number): number {
  if (discountBps <= 0) return listPriceCents;
  return Math.round((listPriceCents * (10_000 - discountBps)) / 10_000);
}

export function quoteCatalogItem(opts: {
  item: CatalogItemId;
  planId: SeekerPlanId;
  usedThisPeriod: number;
}): CatalogQuote {
  const plan = SEEKER_PLANS[opts.planId];
  const catalog = CATALOG_ITEMS[opts.item];
  const includedAllotment =
    opts.item === "blueprint" ? plan.includedBlueprintUnlocks : plan.includedInsiderSessions;
  const discountBps = opts.item === "blueprint" ? plan.blueprintDiscountBps : plan.sessionDiscountBps;
  const discountedPriceCents = applyDiscountBps(catalog.listPriceCents, discountBps);
  const remainingIncluded = Math.max(0, includedAllotment - opts.usedThisPeriod);
  const coveredByAllotment = remainingIncluded > 0;
  const chargeCents = coveredByAllotment ? 0 : discountedPriceCents;
  // Spec: earners are paid a % of the amount charged. Included allotments charge the
  // seeker $0 via Stripe, but HIDI still remits against the discounted catalog value
  // so earners are not unpaid on subscriber redemptions (subscription funds the gap).
  const payoutBasisCents = coveredByAllotment ? discountedPriceCents : chargeCents;

  return {
    item: opts.item,
    listPriceCents: catalog.listPriceCents,
    discountBps,
    discountedPriceCents,
    includedAllotment,
    usedThisPeriod: opts.usedThisPeriod,
    remainingIncluded,
    coveredByAllotment,
    chargeCents,
    payoutBasisCents,
  };
}

export function publicPricingPayload() {
  return {
    currency: PRICING_CURRENCY,
    catalog: CATALOG_ITEMS,
    seeker_plans: listSeekerPlans().map((plan) => ({
      id: plan.id,
      name: plan.name,
      price_cents: plan.priceCents,
      price_label: formatMonthlyPrice(plan.priceCents),
      description: plan.description,
      featured: Boolean(plan.featured),
      features: plan.features,
      included_blueprint_unlocks: plan.includedBlueprintUnlocks,
      blueprint_discount_bps: plan.blueprintDiscountBps,
      included_insider_sessions: plan.includedInsiderSessions,
      session_discount_bps: plan.sessionDiscountBps,
      corridors_tracked: plan.corridorsTracked,
      education_scope: plan.educationScope,
      matching_priority: plan.matchingPriority,
      included_tokens: plan.includedTokens,
      token_exempt: plan.tokenExempt,
      roadmap_months: plan.roadmapMonths,
    })),
    legal_plans: listLegalPlans().map((plan) => ({
      id: plan.id,
      name: plan.name,
      price_cents: plan.priceCents,
      price_label: formatMonthlyPrice(plan.priceCents),
      description: plan.description,
      featured: Boolean(plan.featured),
      features: plan.features,
      referral_commission_bps: plan.referralCommissionBps,
    })),
    earner_payout: {
      tiers: [
        { through: EARNER_PAYOUT.tier1Through, earner_bps: EARNER_PAYOUT.tier1Bps },
        { through: EARNER_PAYOUT.tier2Through, earner_bps: EARNER_PAYOUT.tier2Bps },
        { through: null, earner_bps: EARNER_PAYOUT.tier3Bps },
      ],
      holdback_days: EARNER_PAYOUT.holdbackDays,
      minimum_payout_cents: EARNER_PAYOUT.minimumPayoutCents,
    },
  };
}
