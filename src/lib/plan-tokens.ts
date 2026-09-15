import { SEEKER_PLANS, type SeekerPlanId } from "../config/pricing";

/** Seeker Plan & tokens page. `/dashboard/plan` aliases this route. */
export const PLAN_PAGE_PATH = "/dashboard/wallet";

export type TokenBudget = {
  planId: SeekerPlanId;
  includedTokens: number;
  tokensUsed: number;
  remainingIncluded: number;
  purchasedBalance: number;
  spendable: number;
  /** QA accounts: every job action is affordable and nothing is debited. */
  unlimited: boolean;
};

export type TokenSpendSplit = {
  fromIncluded: number;
  fromPurchased: number;
  affordable: boolean;
};

export function includedTokensForPlan(planId: SeekerPlanId): number {
  return SEEKER_PLANS[planId].includedTokens;
}

export function remainingIncludedTokens(includedTokens: number, tokensUsed: number): number {
  return Math.max(0, includedTokens - Math.max(0, tokensUsed));
}

export function buildTokenBudget(opts: {
  planId: SeekerPlanId;
  tokensUsed: number;
  purchasedBalance: number;
  unlimited?: boolean;
}): TokenBudget {
  const includedTokens = includedTokensForPlan(opts.planId);
  const remainingIncluded = remainingIncludedTokens(includedTokens, opts.tokensUsed);
  const purchasedBalance = Math.max(0, opts.purchasedBalance);
  return {
    planId: opts.planId,
    includedTokens,
    tokensUsed: Math.max(0, opts.tokensUsed),
    remainingIncluded,
    purchasedBalance,
    spendable: remainingIncluded + purchasedBalance,
    unlimited: Boolean(opts.unlimited),
  };
}

export function splitTokenSpend(cost: number, budget: TokenBudget): TokenSpendSplit {
  if (budget.unlimited) {
    return { fromIncluded: 0, fromPurchased: 0, affordable: true };
  }
  const need = Math.max(0, cost);
  const fromIncluded = Math.min(need, budget.remainingIncluded);
  const fromPurchased = need - fromIncluded;
  return {
    fromIncluded,
    fromPurchased,
    affordable: fromPurchased <= budget.purchasedBalance,
  };
}

export function describeTokenGrant(planId: SeekerPlanId): string {
  const tokens = includedTokensForPlan(planId);
  return `${tokens.toLocaleString()} tokens / month`;
}
