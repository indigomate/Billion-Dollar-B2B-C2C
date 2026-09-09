import {
  getWalletBalanceTokens,
  addWalletLedgerEntry,
  seekerIsTokenExempt,
} from "./data-plane";
import { getActionCost, type TokenActionId } from "./token-actions";
import { SEEKER_PLANS, formatMonthlyPrice } from "../../config/pricing";

export async function isProExempt(seekerId: string): Promise<boolean> {
  return seekerIsTokenExempt(seekerId);
}

export async function canAfford(seekerId: string, cost: number): Promise<boolean> {
  if (cost <= 0) return true;
  const balance = await getWalletBalanceTokens(seekerId);
  return balance >= cost;
}

export async function debitTokens(opts: {
  seekerId: string;
  actionId: TokenActionId;
  referenceId: string;
  description?: string;
}): Promise<{ debited: boolean; cost: number; proExempt: boolean }> {
  const cost = getActionCost(opts.actionId);
  if (await isProExempt(opts.seekerId)) {
    return { debited: false, cost: 0, proExempt: true };
  }
  if (cost <= 0) {
    return { debited: false, cost: 0, proExempt: false };
  }

  const balance = await getWalletBalanceTokens(opts.seekerId);
  if (balance < cost) {
    throw new Error(`Insufficient tokens. Need ${cost}, have ${balance}.`);
  }

  await addWalletLedgerEntry({
    seekerId: opts.seekerId,
    entryType: "debit",
    amountCents: cost,
    ledgerUnit: "tokens",
    description: opts.description || `Token spend · ${opts.actionId}`,
    referenceType: "token_spend",
    referenceId: `${opts.actionId}:${opts.referenceId}`,
  });

  return { debited: true, cost, proExempt: false };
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

export function buildUpgradePayload(actionId: TokenActionId) {
  const cost = getActionCost(actionId);
  return {
    error: "upgrade_required" as const,
    message:
      actionId === "job_apply"
        ? "Applying through HIDI requires Pro or tokens."
        : "This action requires HIDI Pro or tokens.",
    plan: SEEKER_PLANS.pro.name,
    price: formatMonthlyPrice(SEEKER_PLANS.pro.priceCents),
    tokenCost: cost,
    unlockUrl: "/dashboard/wallet",
    disclaimer:
      "HIDI Pro gives you access to HIDI's tools, matching workflow, application management, and job-readiness features. HIDI does not guarantee employment, interviews, offers, visa approval, relocation, or any other outcome.",
  };
}
