import { Router, Response } from "express";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import {
  getWalletBalanceTokens,
  getProfileById,
  listWalletLedger,
  listEntitlementBlueprintIds,
  isBlueprintPurchasable,
} from "../lib/data-plane";
import { getActionMeta, isPlacementTokenAction } from "../lib/token-actions";
import {
  debitTokens,
  InsufficientTokensError,
  StarterRequiredError,
  buildUpgradePayload,
  getPlanTokenSummary,
} from "../lib/token-spend";
import pricingTokens from "../../pricing_tokens.json";
import { PLAN_PAGE_PATH } from "../../lib/plan-tokens";

const router = Router();

async function requireSeeker(uid: string) {
  const profile = await getProfileById(uid);
  if (!profile) return { error: "Profile not found", status: 404 as const };
  if (profile.accountType !== "seeker") {
    return { error: "Wallet is only available to seekers", status: 403 as const };
  }
  return { profile };
}

router.get("/catalog", (_req, res) => {
  res.json({
    exchangeRate: pricingTokens.exchangeRate,
    packs: [],
    actions: pricingTokens.token_actions,
    note: "Token packs are no longer sold. Monthly tokens come with your HIDI plan.",
  });
});

router.get("/", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireSeeker(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const [balanceTokens, entitlements, plan] = await Promise.all([
      getWalletBalanceTokens(uid),
      listEntitlementBlueprintIds(uid),
      getPlanTokenSummary(uid),
    ]);

    res.json({
      balance_tokens: plan.spendable,
      balance: plan.spendable,
      purchased_balance: balanceTokens,
      currency: "TOKENS",
      is_pro: plan.plan_id !== "free",
      unlocked_blueprints: entitlements,
      ...plan,
    });
  } catch (err: unknown) {
    console.error("[WALLET] summary failed:", err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load wallet" });
  }
});

router.get("/ledger", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireSeeker(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const limit = parseInt(String(req.query.limit || "50"), 10) || 50;
    const entries = await listWalletLedger(uid, limit);
    res.json({
      entries: entries.map((e) => ({
        id: e.id,
        entry_type: e.entryType,
        amount_tokens: e.amountCents,
        tokens: e.amountCents,
        ledger_unit: e.ledgerUnit,
        description: e.description,
        reference_type: e.referenceType,
        reference_id: e.referenceId,
        created_at: e.createdAt,
      })),
    });
  } catch (err: unknown) {
    console.error("[WALLET] ledger failed:", err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load ledger" });
  }
});

router.post("/topup", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  const uid = (req.user as any)?.uid || req.user?.sub;
  if (!uid) return res.status(401).json({ error: "Missing user id" });
  return res.status(410).json({
    error: "Token packs are no longer sold. Subscribe for a monthly token allotment.",
    unlockUrl: PLAN_PAGE_PATH,
  });
});

router.post("/purchase", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireSeeker(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const blueprintId = String(req.body?.blueprintId || "").trim();
    const blueprintTitle = String(req.body?.blueprintTitle || "HIDI Blueprint").trim();
    const earnerId = String(req.body?.earnerId || "marketplace").trim();
    if (!blueprintId) return res.status(400).json({ error: "blueprintId required" });
    if (!(await isBlueprintPurchasable(blueprintId))) {
      return res.status(404).json({ error: "This blueprint is not available in the marketplace." });
    }

    const owned = await listEntitlementBlueprintIds(uid);

    if (owned.includes(blueprintId)) {
      const balanceTokens = await getWalletBalanceTokens(uid);
      return res.json({
        ok: true,
        already_owned: true,
        blueprintId,
        balance_tokens: balanceTokens,
      });
    }

    const { quoteForUser } = await import("../lib/subscription-usage");
    const { redeemCatalogItem } = await import("../lib/billing-events");
    const quote = await quoteForUser(uid, "blueprint");
    if (quote.coveredByAllotment) {
      await redeemCatalogItem({
        userId: uid,
        item: "blueprint",
        earnerId,
        blueprintId,
        blueprintTitle,
        provider: "allotment",
        providerTransactionId: `allotment_${uid}_${blueprintId}_${Date.now()}`,
      });
      return res.json({
        ok: true,
        allotment: true,
        blueprintId,
        charged_cents: 0,
        message: "Included in your current plan — no charge.",
      });
    }

    // Spec: unlocks beyond the included allotment are Stripe dollar charges at the
    // tier discount — monthly plan tokens are for job tools, not catalog blueprints.
    return res.status(402).json({
      error: "Blueprint unlocks beyond your plan allotment use Stripe Checkout at the member price.",
      checkout_required: true,
      charged_cents: quote.chargeCents,
      quote,
      unlockUrl: "/dashboard/marketplace",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Wallet purchase failed";
    console.error("[WALLET] purchase failed:", err);
    res.status(500).json({ error: message });
  }
});

router.post("/spend", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const actionId = String(req.body?.actionId || "") as
      | "tailored_cv"
      | "application_package"
      | "job_deep_match"
      | "job_apply";
    const referenceId = String(req.body?.referenceId || "");
    if (!actionId || !referenceId) {
      return res.status(400).json({ error: "actionId and referenceId required" });
    }
    if (isPlacementTokenAction(actionId)) {
      return res.status(400).json({
        error: "Job token spends must go through /api/jobs (report, CV, or apply) so an artifact is saved.",
      });
    }

    const result = await debitTokens({
      seekerId: uid,
      actionId,
      referenceId,
      description: getActionMeta(actionId).label,
    });

    res.json({ ok: true, ...result });
  } catch (err: unknown) {
    if (err instanceof StarterRequiredError) {
      return res.status(402).json({
        ...buildUpgradePayload(err.actionId, 0, { reason: "plan", jobTitle: err.jobTitle }),
        error: err.message,
      });
    }
    if (err instanceof InsufficientTokensError) {
      return res.status(402).json({
        ...buildUpgradePayload(err.actionId, err.spendable),
        error: err.message,
      });
    }
    const message = err instanceof Error ? err.message : "Token spend failed";
    res.status(500).json({ error: message });
  }
});

export default router;
