import { EARNER_PAYOUT } from "../config/pricing";

export type EarnerPayoutTier = {
  from: number;
  through: number | null;
  earnerBps: number;
};

export type LedgerLikeTransaction = {
  chargedCents: number;
};

export type MonthlyPayoutResult = {
  transactionCount: number;
  chargedCents: number;
  tieredEarnerCents: number;
  guaranteeCents: number;
  payoutCents: number;
  guaranteeApplied: boolean;
  perTransaction: Array<{
    index: number;
    chargedCents: number;
    earnerBps: number;
    earnerCents: number;
  }>;
};

/** Running (non-retroactive) earner share for the Nth transaction this calendar month. */
export function earnerShareBpsForTransactionNumber(transactionNumber: number): number {
  if (!Number.isFinite(transactionNumber) || transactionNumber < 1) {
    throw new Error("transactionNumber must be a positive integer");
  }
  if (transactionNumber <= EARNER_PAYOUT.tier1Through) return EARNER_PAYOUT.tier1Bps;
  if (transactionNumber <= EARNER_PAYOUT.tier2Through) return EARNER_PAYOUT.tier2Bps;
  return EARNER_PAYOUT.tier3Bps;
}

export function earnerAmountCents(chargedCents: number, earnerBps: number): number {
  return Math.round((chargedCents * earnerBps) / 10_000);
}

export function eligibleAtFrom(earnedAt: Date, holdbackDays = EARNER_PAYOUT.holdbackDays): Date {
  const eligible = new Date(earnedAt.getTime());
  eligible.setUTCDate(eligible.getUTCDate() + holdbackDays);
  return eligible;
}

export function calendarMonthBounds(at: Date): { start: Date; end: Date } {
  const start = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 1, 0, 0, 0, 0));
  return { start, end };
}

/**
 * Apply volume tiers in order, then Core Earner guarantee as MAX(guarantee, tiered),
 * never stacked on top of earnings.
 */
export function calculateMonthlyEarnerPayout(opts: {
  transactions: LedgerLikeTransaction[];
  isCoreEarner?: boolean;
  monthlyGuaranteeCents?: number | null;
}): MonthlyPayoutResult {
  const perTransaction = opts.transactions.map((tx, idx) => {
    const index = idx + 1;
    const earnerBps = earnerShareBpsForTransactionNumber(index);
    return {
      index,
      chargedCents: tx.chargedCents,
      earnerBps,
      earnerCents: earnerAmountCents(tx.chargedCents, earnerBps),
    };
  });

  const chargedCents = perTransaction.reduce((sum, row) => sum + row.chargedCents, 0);
  const tieredEarnerCents = perTransaction.reduce((sum, row) => sum + row.earnerCents, 0);
  const guaranteeCents =
    opts.isCoreEarner && opts.monthlyGuaranteeCents && opts.monthlyGuaranteeCents > 0
      ? opts.monthlyGuaranteeCents
      : 0;
  const payoutCents = Math.max(tieredEarnerCents, guaranteeCents);

  return {
    transactionCount: perTransaction.length,
    chargedCents,
    tieredEarnerCents,
    guaranteeCents,
    payoutCents,
    guaranteeApplied: guaranteeCents > tieredEarnerCents,
    perTransaction,
  };
}

export function meetsMinimumPayout(amountCents: number): boolean {
  return amountCents >= EARNER_PAYOUT.minimumPayoutCents;
}

export function payoutTiers(): EarnerPayoutTier[] {
  return [
    { from: 1, through: EARNER_PAYOUT.tier1Through, earnerBps: EARNER_PAYOUT.tier1Bps },
    {
      from: EARNER_PAYOUT.tier1Through + 1,
      through: EARNER_PAYOUT.tier2Through,
      earnerBps: EARNER_PAYOUT.tier2Bps,
    },
    { from: EARNER_PAYOUT.tier2Through + 1, through: null, earnerBps: EARNER_PAYOUT.tier3Bps },
  ];
}
