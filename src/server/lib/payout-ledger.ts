import { and, desc, eq, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "../../db/index";
import { earnerPayoutLedger, payoutRequests, profiles } from "../../db/schema";
import { EARNER_PAYOUT } from "../../config/pricing";
import {
  calculateMonthlyEarnerPayout,
  earnerAmountCents,
  earnerShareBpsForTransactionNumber,
  eligibleAtFrom,
  meetsMinimumPayout,
} from "../../lib/earner-payouts";
import { getStripe } from "./stripe";

async function getProfileById(id: string) {
  const rows = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
  return rows[0] || null;
}

function calendarMonthKey(at: Date): string {
  return `${at.getUTCFullYear()}-${String(at.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function countEarnerTransactionsInMonth(earnerId: string, at = new Date()): Promise<number> {
  const month = calendarMonthKey(at);
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(earnerPayoutLedger)
    .where(
      and(
        eq(earnerPayoutLedger.earnerId, earnerId),
        eq(earnerPayoutLedger.calendarMonth, month),
        sql`${earnerPayoutLedger.sourceType} <> 'guarantee_topup'`
      )
    );
  return Number(row?.count ?? 0);
}

export async function recordEarnerTransaction(opts: {
  earnerId: string;
  sourceType: "blueprint" | "insider_session" | "consultation";
  sourceId?: string | null;
  saleId?: string | null;
  chargedCents: number;
  at?: Date;
}) {
  if (!opts.earnerId || opts.earnerId === "marketplace") return null;

  const at = opts.at || new Date();
  const prior = await countEarnerTransactionsInMonth(opts.earnerId, at);
  const monthTransactionNumber = prior + 1;
  const earnerRateBps = earnerShareBpsForTransactionNumber(monthTransactionNumber);
  const earnerAmount = earnerAmountCents(opts.chargedCents, earnerRateBps);
  const [row] = await db
    .insert(earnerPayoutLedger)
    .values({
      earnerId: opts.earnerId,
      sourceType: opts.sourceType,
      sourceId: opts.sourceId || null,
      saleId: opts.saleId || null,
      chargedCents: opts.chargedCents,
      earnerRateBps,
      earnerAmountCents: earnerAmount,
      monthTransactionNumber,
      calendarMonth: calendarMonthKey(at),
      eligibleAt: eligibleAtFrom(at),
      status: "pending_hold",
    })
    .returning();
  return row;
}

export async function releaseEligibleHolds(now = new Date()) {
  const updated = await db
    .update(earnerPayoutLedger)
    .set({ status: "eligible" })
    .where(
      and(
        eq(earnerPayoutLedger.status, "pending_hold"),
        lte(earnerPayoutLedger.eligibleAt, now)
      )
    )
    .returning({ id: earnerPayoutLedger.id });
  return updated.length;
}

export async function listMonthTransactions(earnerId: string, month: string) {
  return db
    .select()
    .from(earnerPayoutLedger)
    .where(
      and(eq(earnerPayoutLedger.earnerId, earnerId), eq(earnerPayoutLedger.calendarMonth, month))
    )
    .orderBy(earnerPayoutLedger.monthTransactionNumber);
}

export async function runMonthlyEarnerPayouts(opts?: { month?: string; now?: Date }) {
  const now = opts?.now || new Date();
  const month = opts?.month || calendarMonthKey(now);
  await releaseEligibleHolds(now);

  const earners = await db
    .select({
      id: profiles.id,
      isCoreEarner: profiles.isCoreEarner,
      monthlyGuaranteeAmountCents: profiles.monthlyGuaranteeAmountCents,
      stripeConnectAccountId: profiles.stripeConnectAccountId,
    })
    .from(profiles)
    .where(eq(profiles.accountType, "earner"));

  const results: Array<{
    earnerId: string;
    transferredCents: number;
    carriedCents: number;
    skippedReason?: string;
    transferId?: string;
  }> = [];

  const stripe = await getStripe();

  for (const earner of earners) {
    const rows = await listMonthTransactions(earner.id, month);
    const saleRows = rows.filter((r) => r.sourceType !== "guarantee_topup");
    const alreadyTransferred = rows
      .filter((r) => r.status === "transferred")
      .reduce((sum, r) => sum + r.earnerAmountCents, 0);

    const calc = calculateMonthlyEarnerPayout({
      transactions: saleRows.map((r) => ({ chargedCents: r.chargedCents })),
      isCoreEarner: Boolean(earner.isCoreEarner),
      monthlyGuaranteeCents: earner.monthlyGuaranteeAmountCents,
    });

    const eligibleRows = rows.filter(
      (r) => r.sourceType !== "guarantee_topup" && (r.status === "eligible" || r.status === "carried")
    );
    const eligibleCents = eligibleRows.reduce((sum, r) => sum + r.earnerAmountCents, 0);
    const pendingHoldCents = rows
      .filter((r) => r.status === "pending_hold")
      .reduce((sum, r) => sum + r.earnerAmountCents, 0);

    let dueCents = Math.max(0, calc.payoutCents - alreadyTransferred);
    if (calc.guaranteeApplied) {
      dueCents = Math.max(0, calc.payoutCents - alreadyTransferred);
    } else {
      dueCents = Math.max(0, eligibleCents);
    }

    if (pendingHoldCents > 0 && !calc.guaranteeApplied) {
      // Hold-back: newly earned amounts stay until eligible_at.
      dueCents = Math.max(0, eligibleCents);
    }

    if (!meetsMinimumPayout(dueCents)) {
      if (eligibleRows.length) {
        await db
          .update(earnerPayoutLedger)
          .set({ status: "carried" })
          .where(
            and(
              eq(earnerPayoutLedger.earnerId, earner.id),
              or(eq(earnerPayoutLedger.status, "eligible"), eq(earnerPayoutLedger.status, "carried"))
            )
          );
      }
      results.push({ earnerId: earner.id, transferredCents: 0, carriedCents: dueCents, skippedReason: "below_minimum" });
      continue;
    }

    if (!earner.stripeConnectAccountId) {
      results.push({
        earnerId: earner.id,
        transferredCents: 0,
        carriedCents: dueCents,
        skippedReason: "connect_not_onboarded",
      });
      continue;
    }

    if (!stripe) {
      results.push({
        earnerId: earner.id,
        transferredCents: 0,
        carriedCents: dueCents,
        skippedReason: "stripe_unconfigured",
      });
      continue;
    }

    try {
      const transfer = await stripe.transfers.create({
        amount: dueCents,
        currency: "usd",
        destination: earner.stripeConnectAccountId,
        metadata: {
          hidi_earner_id: earner.id,
          calendar_month: month,
          kind: "monthly_payout",
        },
      });

      if (calc.guaranteeApplied) {
        const topup = calc.payoutCents - calc.tieredEarnerCents;
        if (topup > 0) {
          await db.insert(earnerPayoutLedger).values({
            earnerId: earner.id,
            sourceType: "guarantee_topup",
            sourceId: transfer.id,
            chargedCents: 0,
            earnerRateBps: 0,
            earnerAmountCents: topup,
            monthTransactionNumber: 0,
            calendarMonth: month,
            eligibleAt: now,
            stripeTransferId: transfer.id,
            status: "transferred",
          });
        }
      }

      if (eligibleRows.length) {
        await db
          .update(earnerPayoutLedger)
          .set({ status: "transferred", stripeTransferId: transfer.id })
          .where(inArray(earnerPayoutLedger.id, eligibleRows.map((r) => r.id)));
      }

      await db.insert(payoutRequests).values({
        earnerId: earner.id,
        amountCents: dueCents,
        currency: "USD",
        status: "paid",
        stripeAccountRef: earner.stripeConnectAccountId,
        notes: `Monthly batch ${month}`,
        processedAt: now,
      });

      results.push({
        earnerId: earner.id,
        transferredCents: dueCents,
        carriedCents: 0,
        transferId: transfer.id,
      });
    } catch (err) {
      console.error("[PAYOUTS] monthly transfer failed", earner.id, err);
      results.push({
        earnerId: earner.id,
        transferredCents: 0,
        carriedCents: dueCents,
        skippedReason: err instanceof Error ? err.message : "transfer_failed",
      });
    }
  }

  return { month, holdbackDays: EARNER_PAYOUT.holdbackDays, results };
}

export async function listPayoutLedgerForEarner(earnerId: string, limit = 50) {
  return db
    .select()
    .from(earnerPayoutLedger)
    .where(eq(earnerPayoutLedger.earnerId, earnerId))
    .orderBy(desc(earnerPayoutLedger.createdAt))
    .limit(limit);
}

export async function setCoreEarnerFlags(opts: {
  earnerId: string;
  isCoreEarner: boolean;
  monthlyGuaranteeAmountCents?: number | null;
}) {
  const [row] = await db
    .update(profiles)
    .set({
      isCoreEarner: opts.isCoreEarner,
      monthlyGuaranteeAmountCents: opts.isCoreEarner
        ? opts.monthlyGuaranteeAmountCents ?? null
        : null,
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, opts.earnerId))
    .returning();
  return row || null;
}

export async function getEarnerPayoutPreview(earnerId: string) {
  const profile = await getProfileById(earnerId);
  const month = calendarMonthKey(new Date());
  const rows = await listMonthTransactions(earnerId, month);
  const calc = calculateMonthlyEarnerPayout({
    transactions: rows
      .filter((r) => r.sourceType !== "guarantee_topup")
      .map((r) => ({ chargedCents: r.chargedCents })),
    isCoreEarner: Boolean(profile?.isCoreEarner),
    monthlyGuaranteeCents: profile?.monthlyGuaranteeAmountCents,
  });
  return { month, ...calc, rows };
}
