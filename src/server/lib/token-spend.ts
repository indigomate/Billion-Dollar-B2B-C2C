import {
  getWalletBalanceTokens,
  addWalletLedgerEntry,
  getProfileById,
  hasTokenSpendReference,
} from "./data-plane";
import { isUnlimitedTokenEmail } from "./test-accounts";
import { getActionCost, getActionMeta, type TokenActionId } from "./token-actions";
import { SEEKER_PLANS, formatMonthlyPrice } from "../../config/pricing";
import { PLAN_PAGE_PATH, buildTokenBudget, splitTokenSpend, type TokenBudget } from "../../lib/plan-tokens";
import { isPaywallActionId, tokenShortageCopy } from "../../lib/paywall";
import { freePlanBlocksAction, starterPaywallCopy } from "../../lib/referral";
import { resolveSeekerPlan } from "../../lib/subscription-plan";
import {
  getUsageSnapshot,
  incrementTokensUsed,
  quoteForUser,
} from "./subscription-usage";

export class InsufficientTokensError extends Error {
  readonly code = "upgrade_required" as const;
  readonly actionId: TokenActionId;
  readonly tokenCost: number;
  readonly spendable: number;

  readonly jobTitle?: string;

  constructor(opts: { actionId: TokenActionId; tokenCost: number; spendable: number; jobTitle?: string | null }) {
    super(
      isPaywallActionId(opts.actionId)
        ? tokenShortageCopy({
            action: opts.actionId,
            jobTitle: opts.jobTitle,
            need: opts.tokenCost,
            have: opts.spendable,
          })
        : "This action needs more tokens this period. Upgrade your plan for a larger monthly grant."
    );
    this.name = "InsufficientTokensError";
    this.actionId = opts.actionId;
    this.tokenCost = opts.tokenCost;
    this.spendable = opts.spendable;
    this.jobTitle = opts.jobTitle || undefined;
  }
}

export class StarterRequiredError extends Error {
  readonly code = "starter_required" as const;
  readonly actionId: TokenActionId;
  readonly jobTitle?: string;

  constructor(opts: { actionId: TokenActionId; jobTitle?: string | null }) {
    super(starterPaywallCopy(opts.actionId, opts.jobTitle));
    this.name = "StarterRequiredError";
    this.actionId = opts.actionId;
    this.jobTitle = opts.jobTitle || undefined;
  }
}

/** @deprecated Plans no longer skip token metering. */
export async function isProExempt(_seekerId: string): Promise<boolean> {
  return false;
}

export async function getTokenBudgetForUser(seekerId: string): Promise<TokenBudget> {
  const [usage, purchasedBalance, profile] = await Promise.all([
    getUsageSnapshot(seekerId),
    getWalletBalanceTokens(seekerId),
    getProfileById(seekerId),
  ]);
  return buildTokenBudget({
    planId: usage.planId,
    tokensUsed: usage.tokensUsed,
    purchasedBalance,
    unlimited: isUnlimitedTokenEmail(profile?.email),
  });
}

export async function canAfford(seekerId: string, cost: number): Promise<boolean> {
  if (cost <= 0) return true;
  const budget = await getTokenBudgetForUser(seekerId);
  return splitTokenSpend(cost, budget).affordable;
}

export async function assertNotFreePlanBlocked(
  seekerId: string,
  actionId: TokenActionId,
  jobTitle?: string | null
) {
  if (!freePlanBlocksAction(actionId)) return;
  const [profile, budget] = await Promise.all([getProfileById(seekerId), getTokenBudgetForUser(seekerId)]);
  if (budget.unlimited) return;
  if (resolveSeekerPlan(profile) === "free") {
    throw new StarterRequiredError({ actionId, jobTitle });
  }
}

export async function hasPaidForAction(
  seekerId: string,
  actionId: TokenActionId,
  referenceId: string
): Promise<boolean> {
  return hasTokenSpendReference(seekerId, `${actionId}:${referenceId}`);
}

export async function debitTokens(opts: {
  seekerId: string;
  actionId: TokenActionId;
  referenceId: string;
  description?: string;
}): Promise<{
  debited: boolean;
  cost: number;
  fromIncluded: number;
  fromPurchased: number;
  proExempt: false;
}> {
  const cost = getActionCost(opts.actionId);
  if (cost <= 0) {
    return { debited: false, cost: 0, fromIncluded: 0, fromPurchased: 0, proExempt: false };
  }

  const ref = `${opts.actionId}:${opts.referenceId}`;
  if (await hasTokenSpendReference(opts.seekerId, ref)) {
    return { debited: false, cost, fromIncluded: 0, fromPurchased: 0, proExempt: false };
  }

  const budget = await getTokenBudgetForUser(opts.seekerId);
  if (budget.unlimited) {
    return { debited: false, cost, fromIncluded: 0, fromPurchased: 0, proExempt: false };
  }
  await assertNotFreePlanBlocked(opts.seekerId, opts.actionId);
  const split = splitTokenSpend(cost, budget);
  if (!split.affordable) {
    throw new InsufficientTokensError({
      actionId: opts.actionId,
      tokenCost: cost,
      spendable: budget.spendable,
    });
  }

  const label = opts.description || `Token spend · ${getActionMeta(opts.actionId).label}`;

  if (split.fromIncluded > 0) {
    await incrementTokensUsed(opts.seekerId, split.fromIncluded);
    await addWalletLedgerEntry({
      seekerId: opts.seekerId,
      entryType: "debit",
      amountCents: split.fromIncluded,
      ledgerUnit: "plan_tokens",
      description: `${label} · plan allotment`,
      referenceType: "plan_token_spend",
      referenceId: `${ref}:included`,
    });
  }

  if (split.fromPurchased > 0) {
    await addWalletLedgerEntry({
      seekerId: opts.seekerId,
      entryType: "debit",
      amountCents: split.fromPurchased,
      ledgerUnit: "tokens",
      description: `${label} · leftover tokens`,
      referenceType: "token_spend",
      referenceId: `${ref}:purchased`,
    });
  }

  return {
    debited: true,
    cost,
    fromIncluded: split.fromIncluded,
    fromPurchased: split.fromPurchased,
    proExempt: false,
  };
}

export async function creditTokens(opts: {
  seekerId: string;
  tokens: number;
  description: string;
  referenceType: string;
  referenceId: string;
}) {
  if (opts.tokens <= 0) return null;
  return addWalletLedgerEntry({
    seekerId: opts.seekerId,
    entryType: "credit",
    amountCents: opts.tokens,
    ledgerUnit: "tokens",
    description: opts.description,
    referenceType: opts.referenceType,
    referenceId: opts.referenceId,
  });
}

export function buildUpgradePayload(
  actionId: TokenActionId,
  spendable = 0,
  opts?: { jobTitle?: string | null; reason?: "tokens" | "plan" }
) {
  const cost = getActionCost(actionId);
  const nextPlan = SEEKER_PLANS.starter;
  const planGate = opts?.reason === "plan";
  const message = planGate
    ? starterPaywallCopy(actionId, opts?.jobTitle)
    : isPaywallActionId(actionId)
      ? tokenShortageCopy({
          action: actionId,
          jobTitle: opts?.jobTitle,
          need: cost,
          have: spendable,
        })
      : "This action needs more tokens this period. Upgrade your plan.";
  return {
    error: (planGate ? "starter_required" : "upgrade_required") as "starter_required" | "upgrade_required",
    actionId,
    message,
    plan: nextPlan.name,
    price: formatMonthlyPrice(nextPlan.priceCents),
    tokenCost: cost,
    spendable,
    unlockUrl: PLAN_PAGE_PATH,
    jobTitle: opts?.jobTitle || undefined,
    disclaimer:
      "Your plan includes a monthly token grant for HIDI job tools. HIDI does not guarantee employment, interviews, offers, visa approval, relocation, or any other outcome.",
  };
}

export async function getPlanTokenSummary(seekerId: string) {
  const [budget, usage, blueprintQuote, sessionQuote] = await Promise.all([
    getTokenBudgetForUser(seekerId),
    getUsageSnapshot(seekerId),
    quoteForUser(seekerId, "blueprint"),
    quoteForUser(seekerId, "insider_session"),
  ]);
  const plan = SEEKER_PLANS[budget.planId];
  return {
    plan_id: budget.planId,
    plan_name: plan.name,
    price_cents: plan.priceCents,
    included_tokens: budget.includedTokens,
    tokens_used: budget.tokensUsed,
    remaining_included: budget.remainingIncluded,
    purchased_balance: budget.purchasedBalance,
    spendable: budget.spendable,
    unlimited_tokens: budget.unlimited,
    period_start: usage.periodStart,
    period_end: usage.periodEnd,
    blueprint_unlocks_included: plan.includedBlueprintUnlocks,
    blueprint_unlocks_remaining: blueprintQuote.remainingIncluded,
    insider_sessions_included: plan.includedInsiderSessions,
    insider_sessions_remaining: sessionQuote.remainingIncluded,
  };
}
