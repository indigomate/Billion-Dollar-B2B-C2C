import { Router, Response } from "express";
import Stripe from "stripe";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import {
  getProfileById,
  getWalletBalanceCents,
  listWalletLedger,
  addWalletLedgerEntry,
  listEntitlementBlueprintIds,
  grantBlueprintEntitlementPg,
} from "../lib/data-plane";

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
  const raw = String((err as any)?.message || "Top-up failed");
  if (/invalid api key/i.test(raw) || (err as any)?.type === "StripeAuthenticationError") {
    return "Stripe is misconfigured (invalid API key). Use sandbox top-up or update STRIPE_SECRET_KEY.";
  }
  return raw.replace(/sk_(test|live)_[A-Za-z0-9]+/g, "sk_***").slice(0, 200);
}

function isStripeAuthError(err: unknown): boolean {
  return (
    (err as any)?.type === "StripeAuthenticationError" ||
    /invalid api key/i.test(String((err as any)?.message || ""))
  );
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
  const profile = await getProfileById(uid);
  if (!profile) return { error: "Profile not found", status: 404 as const };
  if (profile.accountType !== "seeker") {
    return { error: "Wallet is only available to seekers", status: 403 as const };
  }
  return { profile };
}

router.get("/", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireSeeker(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const balanceCents = await getWalletBalanceCents(uid);
    const entitlements = await listEntitlementBlueprintIds(uid);

    res.json({
      balance_cents: balanceCents,
      balance: balanceCents / 100,
      currency: "USD",
      unlocked_blueprints: entitlements,
    });
  } catch (err: any) {
    console.error("[WALLET] summary failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load wallet" });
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
        amount_cents: e.amountCents,
        amount: e.amountCents / 100,
        currency: e.currency,
        description: e.description,
        reference_type: e.referenceType,
        reference_id: e.referenceId,
        created_at: e.createdAt,
      })),
    });
  } catch (err: any) {
    console.error("[WALLET] ledger failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load ledger" });
  }
});

const TOPUP_PACKS: Record<string, { cents: number; label: string }> = {
  starter: { cents: 2500, label: "Starter credit $25" },
  standard: { cents: 5000, label: "Standard credit $50" },
  pro: { cents: 10000, label: "Pro credit $100" },
};

/**
 * Wallet top-up.
 * - Production with Stripe: returns a Stripe Checkout URL (credits applied after pay).
 * - Dev / ALLOW_SANDBOX_CHECKOUT: can mint free sandbox credits.
 */
router.post("/topup", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireSeeker(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const packId = String(req.body?.pack || "standard");
    const pack = TOPUP_PACKS[packId];
    if (!pack) {
      return res.status(400).json({
        error: "Invalid pack",
        packs: Object.keys(TOPUP_PACKS),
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
        const successBase = `${appUrl}/dashboard/wallet?purchase=success`;
        const success = `${successBase}&session_id={CHECKOUT_SESSION_ID}`;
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
                unit_amount: pack.cents,
                product_data: {
                  name: pack.label,
                  metadata: { productType: "wallet_topup", packId },
                },
              },
            },
          ],
          metadata: {
            seekerId: uid,
            productType: "wallet_topup",
            topupCents: String(pack.cents),
            packId,
            packLabel: pack.label,
            blueprintId: "",
            earnerId: "",
            blueprintTitle: "",
          },
        });

        return res.json({
          ok: true,
          mode: "live",
          provider: "stripe",
          checkoutUrl: session.url,
          pack: packId,
          amount: pack.cents / 100,
        });
      } catch (stripeErr: any) {
        console.error(
          "[WALLET] Stripe topup failed:",
          isStripeAuthError(stripeErr) ? "authentication/invalid key" : stripeErr?.message
        );
        if (!allowFreeTopup || !isStripeAuthError(stripeErr)) {
          return res.status(502).json({ error: sanitizeClientError(stripeErr) });
        }
        // Fall through to sandbox credit when Stripe key is bad and sandbox is allowed.
      }
    }

    if (!allowFreeTopup) {
      return res.status(403).json({
        error: "Wallet top-up requires Stripe. Card checkout is not configured.",
      });
    }

    const entry = await addWalletLedgerEntry({
      seekerId: uid,
      entryType: "credit",
      amountCents: pack.cents,
      description: `Sandbox wallet top-up · ${pack.label}`,
      referenceType: "topup",
      referenceId: `sandbox_topup_${packId}_${Date.now()}`,
    });

    const balanceCents = await getWalletBalanceCents(uid);
    res.status(201).json({
      ok: true,
      mode: "sandbox",
      entry_id: entry.id,
      credited: pack.cents / 100,
      balance: balanceCents / 100,
      balance_cents: balanceCents,
      pack: packId,
    });
  } catch (err: any) {
    console.error("[WALLET] topup failed:", err);
    res.status(500).json({ error: sanitizeClientError(err) });
  }
});

/** Unlock a blueprint by spending wallet credits (must have sufficient balance). */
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
    const amount = Number(req.body?.amount || 0);
    if (!blueprintId) return res.status(400).json({ error: "blueprintId required" });
    if (!(amount > 0)) return res.status(400).json({ error: "Valid amount required" });

    const amountCents = Math.round(amount * 100);
    const balanceCents = await getWalletBalanceCents(uid);
    if (balanceCents < amountCents) {
      return res.status(402).json({
        error: "Insufficient wallet balance. Top up first.",
        balance: balanceCents / 100,
        required: amount,
      });
    }

    const owned = await listEntitlementBlueprintIds(uid);
    if (owned.includes(blueprintId)) {
      return res.json({
        ok: true,
        already_owned: true,
        blueprintId,
        balance: balanceCents / 100,
      });
    }

    await grantBlueprintEntitlementPg({
      seekerId: uid,
      earnerId,
      blueprintId,
      blueprintTitle,
      amount,
      provider: "wallet",
      providerTransactionId: `wallet_${uid}_${blueprintId}_${Date.now()}`,
    });

    const nextBalance = await getWalletBalanceCents(uid);
    res.status(201).json({
      ok: true,
      blueprintId,
      charged: amount,
      balance: nextBalance / 100,
      balance_cents: nextBalance,
    });
  } catch (err: any) {
    console.error("[WALLET] purchase failed:", err);
    res.status(500).json({ error: err?.message || "Wallet purchase failed" });
  }
});

export default router;
