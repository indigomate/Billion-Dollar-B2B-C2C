import { Router, Response } from "express";
import { requireAdmin, AuthenticatedRequest } from "../middleware/auth";
import {
  getAdminOverviewStats,
  listAdminSales,
  listAdminSubscriptions,
  searchAdminUsers,
  listAdminEngagements,
  listAllPayoutsHistory,
  listEntitlementBlueprintIds,
  listEntitlementsDetailed,
  logAdminAction,
  setSubscriptionStatusPg,
  getProfileById,
} from "../lib/data-plane";
import { db } from "../../db/index";
import { walletLedger } from "../../db/schema";
import { eq, desc, sql } from "drizzle-orm";
import { legacyStatusForPlan, parseCheckoutPlanId } from "../../lib/subscription-plan";
import { setCoreEarnerFlags } from "../lib/payout-ledger";
import { EARNER_PAYOUT } from "../../config/pricing";

const router = Router();

function adminEmail(req: AuthenticatedRequest): string {
  return String(req.user?.email || "admin@hidijobs.com");
}

router.get("/overview", requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const stats = await getAdminOverviewStats();
    res.json(stats);
  } catch (err: unknown) {
    console.error("[ADMIN] overview failed:", err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load overview" });
  }
});

router.get("/sales", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const limit = parseInt(String(req.query.limit || "50"), 10) || 50;
    const offset = parseInt(String(req.query.offset || "0"), 10) || 0;
    const product = String(req.query.product || "").trim() || undefined;
    const sales = await listAdminSales({ limit, offset, productFilter: product });
    res.json({ sales });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to list sales" });
  }
});

router.get("/subscriptions", requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const subscriptions = await listAdminSubscriptions();
    res.json({ subscriptions });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to list subscriptions" });
  }
});

router.patch("/subscriptions/:userId", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const status = req.body?.status;
    if (status !== "plus_subscriber" && status !== "free" && !parseCheckoutPlanId(status)) {
      return res.status(400).json({ error: "status must be a known plan or free/plus_subscriber" });
    }
    const planId = parseCheckoutPlanId(req.body?.plan) || parseCheckoutPlanId(status) || (status === "plus_subscriber" ? "pro" : "free");
    await setSubscriptionStatusPg(req.params.userId, legacyStatusForPlan(planId), {
      stripeSubscriptionId: planId === "free" ? null : undefined,
      subscriptionPeriodEnd: planId === "free" ? null : undefined,
      subscriptionPlan: planId,
    });
    await logAdminAction({
      actorEmail: adminEmail(req),
      action: status === "plus_subscriber" ? "grant_plus" : "revoke_plus",
      targetType: "user",
      targetId: req.params.userId,
    });
    res.json({ ok: true, user_id: req.params.userId, status });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update subscription" });
  }
});

router.get("/users", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const q = String(req.query.q || "");
    const rows = await searchAdminUsers(q);
    const users = await Promise.all(
      rows.map(async (p) => {
        const entitlements = await listEntitlementBlueprintIds(p.id);
        const [wallet] = await db
          .select({ balance: sql<number>`coalesce(sum(case when ${walletLedger.entryType} = 'credit' then ${walletLedger.amountCents} else -${walletLedger.amountCents} end), 0)` })
          .from(walletLedger)
          .where(eq(walletLedger.seekerId, p.id));
        return {
          id: p.id,
          email: p.email,
          full_name: p.fullName,
          account_type: p.accountType,
          subscription_status: p.subscriptionStatus,
          subscription_plan: p.subscriptionPlan,
          is_core_earner: Boolean(p.isCoreEarner),
          monthly_guarantee_amount_cents: p.monthlyGuaranteeAmountCents ?? null,
          unlocked_count: entitlements.length,
          wallet_balance_cents: Number(wallet?.balance || 0),
          created_at: p.createdAt,
        };
      })
    );
    res.json({ users });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to search users" });
  }
});

router.get("/users/:userId", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const profile = await getProfileById(req.params.userId);
    if (!profile) return res.status(404).json({ error: "User not found" });
    const entitlements = await listEntitlementsDetailed(req.params.userId);
    res.json({
      profile: {
        id: profile.id,
        email: profile.email,
        full_name: profile.fullName,
        account_type: profile.accountType,
        subscription_status: profile.subscriptionStatus,
        stripe_customer_id: profile.stripeCustomerId,
        stripe_subscription_id: profile.stripeSubscriptionId,
        subscription_period_end: profile.subscriptionPeriodEnd,
      },
      entitlements,
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load user" });
  }
});

router.get("/engagements", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const limit = parseInt(String(req.query.limit || "100"), 10) || 100;
    const engagements = await listAdminEngagements(limit);
    res.json({ engagements });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to list engagements" });
  }
});

router.get("/payouts/history", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const limit = parseInt(String(req.query.limit || "100"), 10) || 100;
    const rows = await listAllPayoutsHistory(limit);
    res.json({
      payouts: rows.map((p) => ({
        id: p.id,
        earner_id: p.earnerId,
        earner_name: (p as { earnerName?: string }).earnerName || null,
        earner_email: (p as { earnerEmail?: string }).earnerEmail || null,
        amount: p.amountCents / 100,
        status: p.status,
        created_at: p.createdAt,
        stripe_connect_account_id: (p as { stripeConnectAccountId?: string }).stripeConnectAccountId || null,
      })),
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to list payout history" });
  }
});

router.patch("/earners/:userId/core", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const isCore = Boolean(req.body?.is_core_earner ?? req.body?.isCoreEarner);
    const guarantee = req.body?.monthly_guarantee_amount_cents ?? req.body?.monthlyGuaranteeAmountCents;
    const cents =
      guarantee == null || guarantee === ""
        ? null
        : Math.round(Number(guarantee));
    if (isCore && cents != null) {
      if (cents < EARNER_PAYOUT.coreGuaranteeMinCents || cents > EARNER_PAYOUT.coreGuaranteeMaxCents) {
        return res.status(400).json({
          error: `Guarantee must be between ${EARNER_PAYOUT.coreGuaranteeMinCents} and ${EARNER_PAYOUT.coreGuaranteeMaxCents} cents`,
        });
      }
    }
    const row = await setCoreEarnerFlags({
      earnerId: req.params.userId,
      isCoreEarner: isCore,
      monthlyGuaranteeAmountCents: cents,
    });
    if (!row) return res.status(404).json({ error: "Earner not found" });
    await logAdminAction({
      actorEmail: adminEmail(req),
      action: "set_core_earner",
      targetType: "user",
      targetId: req.params.userId,
      metadata: { is_core_earner: isCore, monthly_guarantee_amount_cents: cents },
    });
    res.json({
      ok: true,
      user_id: row.id,
      is_core_earner: row.isCoreEarner,
      monthly_guarantee_amount_cents: row.monthlyGuaranteeAmountCents,
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update core earner" });
  }
});

router.get("/audit-log", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const limit = Math.min(parseInt(String(req.query.limit || "50"), 10) || 50, 200);
    const { adminAuditLog } = await import("../../db/schema");
    const rows = await db.select().from(adminAuditLog).orderBy(desc(adminAuditLog.createdAt)).limit(limit);
    res.json({ entries: rows });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load audit log" });
  }
});

export default router;
