import { Router, Response } from "express";
import Stripe from "stripe";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import {
  getWalletBalanceTokens,
  listWalletLedger,
  addWalletLedgerEntry,
  listEntitlementBlueprintIds,
  grantBlueprintEntitlementPg,
  seekerHasPlusSubscription,
} from "../lib/data-plane";
import { getTokenPack, listTokenPacks, getActionCost, getActionMeta } from "../lib/token-actions";
import { debitTokens } from "../lib/token-spend";
import pricingTokens from "../../pricing_tokens.json";

const router = Router();

let stripeClient: Stripe | null = null;
function getStripe(): Stripe | null {
  if (stripeClient) return stripeClient;
  const key = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key || key === "dummy_key") return null;
  stripeClient = new Stripe(key);
  return stripeClient;
}

function sanitizeClientError(err: unknown): string {
  const raw = String((err as { message?: string })?.message || "Top-up failed");
  if (/invalid api key/i.test(raw) || (err as { type?: string })?.type === "StripeAuthenticationError") {
    return "Stripe is misconfigured (invalid API key). Use sandbox top-up or update STRIPE_SECRET_KEY.";
  }
  return raw.replace(/sk_(test|live)_[A-Za-z0-9]+/g, "sk_***").slice(0, 200);
}

function appBaseUrl(): string {
  return (
    process.env.APP_URL ||
    process.env.FRONTEND_URL ||
    process.env.VITE_APP_URL ||
    "https://hidijobs.com"
  );
}

async function requireSeeker(uid: string) {
  const { getProfileById } = await import("../lib/data-plane");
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
    packs: listTokenPacks(),
    actions: pricingTokens.token_actions,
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

    const balanceTokens = await getWalletBalanceTokens(uid);
    const entitlements = await listEntitlementBlueprintIds(uid);
    const isPro = await seekerHasPlusSubscription(uid);

    res.json({
      balance_tokens: balanceTokens,
      balance: balanceTokens,
      currency: "TOKENS",
      is_pro: isPro,
      unlocked_blueprints: entitlements,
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
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireSeeker(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const packId = String(req.body?.pack || "starter");
    const pack = getTokenPack(packId);
    if (!pack) {
      return res.status(400).json({
        error: "Invalid pack",
        packs: listTokenPacks().map((p) => p.id),
      });
    }

    const forceSandbox = req.body?.sandbox === true;
    const stripe = getStripe();
    const allowFreeTopup =
      process.env.ALLOW_WALLET_TOPUP === "true" ||
      process.env.ALLOW_SANDBOX_CHECKOUT === "true" ||
      process.env.NODE_ENV !== "production";

    if (stripe && !forceSandbox) {
      try {
        const appUrl = appBaseUrl();
        const success = `${appUrl}/dashboard/wallet?purchase=success&session_id={CHECKOUT_SESSION_ID}`;
        const session = await stripe.checkout.sessions.create({
          mode: "payment",
          success_url: success,
          cancel_url: `${appUrl}/dashboard/wallet?purchase=cancelled`,
          customer_email: (req.user as any)?.email || undefined,
          client_reference_id: uid,
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "usd",
                unit_amount: pack.priceCents,
                product_data: {
                  name: pack.name,
                  metadata: { productType: "wallet_topup", packId },
                },
              },
            },
          ],
          metadata: {
            seekerId: uid,
            productType: "wallet_topup",
            topupTokens: String(pack.tokens),
            packId,
            packLabel: pack.name,
          },
        });

        return res.json({
          ok: true,
          mode: "live",
          provider: "stripe",
          checkoutUrl: session.url,
          pack: packId,
          amount: pack.priceCents / 100,
          tokens: pack.tokens,
        });
      } catch (stripeErr: unknown) {
        console.error("[WALLET] Stripe topup failed:", stripeErr);
        return res.status(502).json({ error: sanitizeClientError(stripeErr) });
      }
    }

    if (!forceSandbox) {
      return res.status(400).json({
        error: "Complete checkout in the wallet top-up modal first.",
        mode: "checkout_required",
        sandboxAllowed: allowFreeTopup,
      });
    }

    if (!allowFreeTopup) {
      return res.status(403).json({
        error: "Wallet top-up requires Stripe. Configure STRIPE_SECRET_KEY for Checkout.",
      });
    }

    const entry = await addWalletLedgerEntry({
      seekerId: uid,
      entryType: "credit",
      amountCents: pack.tokens,
      ledgerUnit: "tokens",
      description: `Sandbox token pack · ${pack.name}`,
      referenceType: "topup",
      referenceId: `sandbox_topup_${packId}_${Date.now()}`,
    });

    const balanceTokens = await getWalletBalanceTokens(uid);
    res.status(201).json({
      ok: true,
      mode: "sandbox",
      entry_id: entry.id,
      credited_tokens: pack.tokens,
      balance_tokens: balanceTokens,
      pack: packId,
    });
  } catch (err: unknown) {
    console.error("[WALLET] topup failed:", err);
    res.status(500).json({ error: sanitizeClientError(err) });
  }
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

    const owned = await listEntitlementBlueprintIds(uid);

    if (await seekerHasPlusSubscription(uid)) {
      if (!owned.includes(blueprintId)) {
        await grantBlueprintEntitlementPg({
          seekerId: uid,
          earnerId,
          blueprintId,
          blueprintTitle,
          amount: 0,
          provider: "wallet",
          providerTransactionId: `pro_${uid}_${blueprintId}_${Date.now()}`,
        });
      }
      return res.json({
        ok: true,
        pro_exempt: true,
        blueprintId,
        message: "Included with HIDI Pro",
      });
    }

    if (owned.includes(blueprintId)) {
      const balanceTokens = await getWalletBalanceTokens(uid);
      return res.json({
        ok: true,
        already_owned: true,
        blueprintId,
        balance_tokens: balanceTokens,
      });
    }

    const tokenCost = getActionCost("blueprint_unlock");
    await debitTokens({
      seekerId: uid,
      actionId: "blueprint_unlock",
      referenceId: blueprintId,
      description: `Blueprint unlock · ${blueprintTitle}`,
    });

    await grantBlueprintEntitlementPg({
      seekerId: uid,
      earnerId,
      blueprintId,
      blueprintTitle,
      amount: tokenCost / pricingTokens.exchangeRate.tokensPerUsd,
      provider: "wallet",
      providerTransactionId: `tokens_${uid}_${blueprintId}_${Date.now()}`,
    });

    const nextBalance = await getWalletBalanceTokens(uid);
    res.status(201).json({
      ok: true,
      blueprintId,
      charged_tokens: tokenCost,
      balance_tokens: nextBalance,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Wallet purchase failed";
    if (message.includes("Insufficient tokens")) {
      return res.status(402).json({
        error: message,
        tokenCost: getActionCost("blueprint_unlock"),
        unlockUrl: "/dashboard/wallet",
      });
    }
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

    const result = await debitTokens({
      seekerId: uid,
      actionId,
      referenceId,
      description: getActionMeta(actionId).label,
    });

    res.json({ ok: true, ...result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Token spend failed";
    if (message.includes("Insufficient tokens")) {
      return res.status(402).json({ error: message, unlockUrl: "/dashboard/wallet" });
    }
    res.status(500).json({ error: message });
  }
});

export default router;
