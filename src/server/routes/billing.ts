import { Router, Request, Response } from "express";
import { Paddle, Environment } from "@paddle/paddle-node-sdk";
import Stripe from "stripe";
import crypto from "crypto";
import {
  authenticateToken,
  authenticateBearer,
  AuthenticatedRequest,
} from "../middleware/auth";
import {
  grantBlueprintEntitlement,
  setSubscriptionStatus,
} from "../../lib/firebaseAdmin";
import { claimWebhookEvent } from "../lib/data-plane";

const router = Router();

let paddleClient: Paddle | null = null;
function getPaddle(): Paddle {
  if (!paddleClient) {
    paddleClient = new Paddle(process.env.PADDLE_API_KEY || "dummy_key", {
      environment: (process.env.PADDLE_ENVIRONMENT as Environment) || Environment.sandbox,
    });
  }
  return paddleClient;
}

let stripeClient: Stripe | null = null;
async function getStripe(): Promise<Stripe | null> {
  if (stripeClient) return stripeClient;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  stripeClient = new Stripe(key);
  return stripeClient;
}

async function applyStripeCheckoutCompleted(session: Stripe.Checkout.Session) {
  const meta = session.metadata || {};
  const seekerId = meta.seekerId || session.client_reference_id || "";
  if (!seekerId) {
    console.warn("[BILLING] Stripe session missing seekerId", session.id);
    return;
  }

  if (meta.blueprintId === "hidi_plus" || meta.productType === "plus") {
    await setSubscriptionStatus(seekerId, "plus_subscriber");
    return;
  }

  if (!meta.blueprintId) {
    console.warn("[BILLING] Stripe session missing blueprintId", session.id);
    return;
  }

  await grantBlueprintEntitlement({
    seekerId,
    earnerId: meta.earnerId || "marketplace",
    blueprintId: meta.blueprintId,
    blueprintTitle: meta.blueprintTitle || "HIDI Blueprint",
    amount: Number(session.amount_total || 0) / 100 || 15,
    provider: "stripe",
    providerTransactionId: session.id,
  });
}

async function handleStripeWebhook(req: Request, res: Response) {
  const stripeSignature = req.headers["stripe-signature"] as string;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (webhookSecret && stripeSignature) {
    try {
      const payload = JSON.stringify(req.body);
      const parts = stripeSignature.split(",").reduce((acc: Record<string, string>, item) => {
        const [k, v] = item.split("=");
        if (k && v) acc[k.trim()] = v.trim();
        return acc;
      }, {});
      const timestamp = parts["t"];
      const signature = parts["v1"];
      if (!timestamp || !signature) {
        return res.status(400).json({ error: "Invalid Stripe signature header" });
      }
      const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(`${timestamp}.${payload}`)
        .digest("hex");
      if (crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature)) === false) {
        return res.status(400).json({ error: "Webhook signature verification failed" });
      }
    } catch (err) {
      console.error("[BILLING ALERT] Stripe signature error:", err);
      return res.status(400).json({ error: "Signature verification error" });
    }
  } else if (process.env.NODE_ENV === "production" && webhookSecret) {
    return res.status(400).json({ error: "Missing stripe-signature header" });
  }

  const eventId = req.body?.id || `evt_${Date.now()}`;
  const claimed = await claimWebhookEvent(eventId, "stripe", req.body?.type);
  if (!claimed) {
    return res.json({ received: true, status: "duplicate_skipped" });
  }

  try {
    if (req.body?.type === "checkout.session.completed") {
      const session = req.body.data?.object as Stripe.Checkout.Session | undefined;
      if (session) {
        await applyStripeCheckoutCompleted(session);
      }
    }
  } catch (grantErr) {
    console.error("[BILLING] Stripe entitlement grant failed:", grantErr);
  }

  console.log(`[BILLING AUDIT] Stripe webhook ${eventId} (${req.body?.type})`);
  res.json({ received: true, provider: "stripe", eventId });
}

async function handlePaddleWebhook(req: Request, res: Response) {
  const paddleSignature = req.headers["paddle-signature"] as string;
  const webhookSecret = process.env.PADDLE_WEBHOOK_SECRET;

  if (webhookSecret && paddleSignature) {
    try {
      const parts = paddleSignature.split(";").reduce((acc: Record<string, string>, item) => {
        const [k, v] = item.split("=");
        if (k && v) acc[k.trim()] = v.trim();
        return acc;
      }, {});
      const ts = parts["ts"];
      const h1 = parts["h1"];
      if (!ts || !h1) {
        return res.status(400).json({ error: "Malformed Paddle signature header" });
      }
      const rawBody = JSON.stringify(req.body);
      const expectedH1 = crypto
        .createHmac("sha256", webhookSecret)
        .update(`${ts}:${rawBody}`)
        .digest("hex");
      if (h1 !== expectedH1) {
        return res.status(400).json({ error: "Paddle signature verification failed" });
      }
    } catch (err) {
      console.error("[BILLING ALERT] Paddle signature error:", err);
      return res.status(400).json({ error: "Paddle signature validation error" });
    }
  } else if (process.env.NODE_ENV === "production" && webhookSecret) {
    return res.status(400).json({ error: "Missing paddle-signature header" });
  }

  const eventId = req.body?.event_id || req.body?.data?.id || `pdl_evt_${Date.now()}`;
  const claimed = await claimWebhookEvent(eventId, "paddle", req.body?.event_type || req.body?.eventType);
  if (!claimed) {
    return res.json({ received: true, status: "duplicate_skipped" });
  }

  try {
    const data = req.body?.data || {};
    const custom = data.custom_data || data.customData || {};
    const seekerId = custom.seekerId || "";
    const blueprintId = custom.blueprintId || "";
    const eventType = String(req.body?.event_type || req.body?.eventType || "");

    if (seekerId && (eventType.includes("transaction.completed") || eventType.includes("transaction.paid"))) {
      if (blueprintId === "hidi_plus") {
        await setSubscriptionStatus(seekerId, "plus_subscriber");
      } else if (blueprintId) {
        await grantBlueprintEntitlement({
          seekerId,
          earnerId: custom.earnerId || "marketplace",
          blueprintId,
          blueprintTitle: custom.blueprintTitle || "HIDI Blueprint",
          amount: Number(data.details?.totals?.total || data.amount || 49) / 100 || 49,
          provider: "paddle",
          providerTransactionId: String(data.id || eventId),
        });
      }
    }
  } catch (grantErr) {
    console.error("[BILLING] Paddle entitlement grant failed:", grantErr);
  }

  console.log(`[BILLING AUDIT] Paddle webhook ${eventId}`);
  res.json({ received: true, provider: "paddle", eventId });
}

router.post("/stripe-webhook", handleStripeWebhook);
router.post("/stripe", handleStripeWebhook);
router.post("/paddle-webhook", handlePaddleWebhook);
router.post("/paddle", handlePaddleWebhook);

/** Create Checkout Session — Stripe preferred, Paddle fallback, sandbox last. */
router.post("/checkout", async (req: Request, res: Response) => {
  try {
    const decoded = await authenticateBearer(req);
    if (!decoded) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const seekerId = (decoded as any).uid || decoded.sub;
    const {
      provider = "stripe",
      blueprintId,
      blueprintTitle,
      amount,
      currency = "USD",
      earnerId,
      priceId,
      productType,
      successUrl,
      cancelUrl,
      plan_id,
      item_type,
      amount_usd,
    } = req.body || {};

    const resolvedAmount = amount ?? amount_usd;
    const resolvedBlueprintId = blueprintId || plan_id || "blueprint_unlock";
    const resolvedTitle = blueprintTitle || item_type || "HIDI Blueprint";

    const appUrl =
      process.env.APP_URL ||
      process.env.FRONTEND_URL ||
      process.env.VITE_APP_URL ||
      "https://hidijobs.com";
    const successBase =
      successUrl ||
      `${appUrl}/dashboard?purchase=success&blueprint=${encodeURIComponent(resolvedBlueprintId || "")}`;
    const success = successBase.includes("{CHECKOUT_SESSION_ID}")
      ? successBase
      : `${successBase}${successBase.includes("?") ? "&" : "?"}session_id={CHECKOUT_SESSION_ID}`;
    const cancel = cancelUrl || `${appUrl}/dashboard?purchase=cancelled`;

    const basePrice = resolvedAmount
      ? parseFloat(String(resolvedAmount))
      : resolvedBlueprintId === "insider_session"
        ? 119
        : 49;
    const earnerShare = Math.round(basePrice * 0.7 * 100) / 100;
    const platformShare = Math.round(basePrice * 0.3 * 100) / 100;

    if (provider === "stripe" || !provider) {
      const stripe = await getStripe();
      if (!stripe) {
        if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
          return res.status(503).json({ error: "Stripe not configured", mode: "unavailable" });
        }
        return res.json({
          mode: "sandbox",
          message: "Sandbox checkout — call /api/billing/confirm-sandbox after UI confirmation",
          checkoutUrl: null,
          transactionId: `sandbox_${Date.now()}`,
          session: {
            session_id: `chk_${Date.now()}`,
            plan_id: resolvedBlueprintId,
            amount_usd: basePrice,
            revenue_split: {
              ratio: "70/30",
              earner_payout_usd: earnerShare,
              platform_take_usd: platformShare,
            },
            status: "created",
          },
        });
      }

      const unitAmount = Math.round(Number(basePrice || 0) * 100);
      if (!priceId && (!Number.isFinite(unitAmount) || unitAmount < 50)) {
        return res.status(400).json({
          error: "Invalid checkout amount (minimum $0.50 USD).",
          mode: "unavailable",
        });
      }

      const isPlus = resolvedBlueprintId === "hidi_plus" || productType === "plus";
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        success_url: success,
        cancel_url: cancel,
        customer_email: decoded.email || undefined,
        client_reference_id: seekerId,
        line_items: priceId
          ? [{ price: priceId, quantity: 1 }]
          : [
              {
                quantity: 1,
                price_data: {
                  currency: String(currency).toLowerCase(),
                  unit_amount: unitAmount,
                  product_data: {
                    name: resolvedTitle,
                    metadata: {
                      blueprintId: resolvedBlueprintId || "",
                      earnerId: earnerId || "",
                    },
                  },
                },
              },
            ],
        metadata: {
          seekerId,
          blueprintId: resolvedBlueprintId || "",
          earnerId: earnerId || "",
          blueprintTitle: resolvedTitle || "",
          productType: isPlus ? "plus" : "blueprint",
        },
      });

      return res.json({
        mode: "live",
        provider: "stripe",
        checkoutUrl: session.url,
        transactionId: session.id,
        session: {
          session_id: session.id,
          plan_id: resolvedBlueprintId,
          amount_usd: basePrice,
          revenue_split: {
            ratio: "70/30",
            earner_payout_usd: earnerShare,
            platform_take_usd: platformShare,
          },
          checkout_url: session.url,
          status: "created",
        },
      });
    }

    const paddle = getPaddle();
    const hasPaddle = Boolean(process.env.PADDLE_API_KEY && process.env.PADDLE_API_KEY !== "dummy_key");
    if (!hasPaddle) {
      if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
        return res.status(503).json({ error: "Payment provider not configured", mode: "unavailable" });
      }
      return res.json({
        mode: "sandbox",
        checkoutUrl: null,
        transactionId: `sandbox_${Date.now()}`,
        session: {
          session_id: `chk_${Date.now()}`,
          plan_id: resolvedBlueprintId,
          amount_usd: basePrice,
          revenue_split: {
            ratio: "70/30",
            earner_payout_usd: earnerShare,
            platform_take_usd: platformShare,
          },
          status: "created",
        },
      });
    }

    try {
      const transaction = await paddle.transactions.create({
        items: priceId
          ? [{ priceId, quantity: 1 }]
          : [
              {
                quantity: 1,
                price: {
                  description: resolvedTitle,
                  name: resolvedTitle,
                  unitPrice: {
                    amount: String(Math.round(Number(basePrice || 0) * 100)),
                    currencyCode: currency,
                  },
                  product: {
                    name: resolvedTitle,
                    taxCategory: "standard",
                  },
                } as any,
              },
            ],
        customData: {
          seekerId,
          blueprintId: resolvedBlueprintId || "",
          earnerId: earnerId || "",
          blueprintTitle: resolvedTitle || "",
        },
        checkout: { url: successBase } as any,
      });

      return res.json({
        mode: "live",
        provider: "paddle",
        checkoutUrl: (transaction as any)?.checkout?.url || null,
        transactionId: (transaction as any)?.id || null,
      });
    } catch (paddleErr: any) {
      console.error("[BILLING] Paddle checkout create failed:", paddleErr);
      if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
        return res.status(503).json({
          error: paddleErr?.message || "Payment provider failed",
          mode: "unavailable",
        });
      }
      return res.json({
        mode: "sandbox",
        message: paddleErr?.message || "Paddle checkout failed — falling back to sandbox",
        checkoutUrl: null,
        transactionId: `sandbox_${Date.now()}`,
      });
    }
  } catch (error: any) {
    console.error("[BILLING] Checkout error:", error);
    res.status(500).json({
      error: error?.raw?.message || error?.message || "Failed to create checkout session",
    });
  }
});

router.post("/confirm-session", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const stripe = await getStripe();
    if (!stripe) {
      return res.status(503).json({ error: "Stripe not configured" });
    }

    const sessionId = String(req.body?.sessionId || "").trim();
    if (!sessionId.startsWith("cs_")) {
      return res.status(400).json({ error: "Valid Stripe sessionId required" });
    }

    const uid = (req.user as any)?.uid || req.user?.sub;
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!session) {
      return res.status(404).json({ error: "Checkout session not found" });
    }

    const meta = session.metadata || {};
    const sessionOwner = meta.seekerId || session.client_reference_id || "";
    if (!sessionOwner || sessionOwner !== uid) {
      return res.status(403).json({ error: "This checkout session does not belong to your account" });
    }

    if (session.payment_status !== "paid" && session.status !== "complete") {
      return res.status(402).json({
        error: "Payment not completed yet",
        payment_status: session.payment_status,
        status: session.status,
      });
    }

    if (meta.blueprintId === "hidi_plus" || meta.productType === "plus") {
      await setSubscriptionStatus(uid, "plus_subscriber");
      return res.json({ ok: true, productType: "plus", blueprintId: "hidi_plus" });
    }

    if (!meta.blueprintId) {
      return res.status(400).json({ error: "Session missing blueprint metadata" });
    }

    await grantBlueprintEntitlement({
      seekerId: uid,
      earnerId: meta.earnerId || "marketplace",
      blueprintId: meta.blueprintId,
      blueprintTitle: meta.blueprintTitle || "HIDI Blueprint",
      amount: Number(session.amount_total || 0) / 100 || 15,
      provider: "stripe",
      providerTransactionId: session.id,
    });

    return res.json({ ok: true, productType: "blueprint", blueprintId: meta.blueprintId });
  } catch (error: any) {
    console.error("[BILLING] confirm-session failed:", error);
    res.status(500).json({
      error: error?.raw?.message || error?.message || "Failed to confirm Stripe session",
    });
  }
});

router.post("/confirm-sandbox", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const allowSandbox =
      process.env.ALLOW_SANDBOX_CHECKOUT === "true" || process.env.NODE_ENV !== "production";
    if (!allowSandbox) {
      return res.status(403).json({ error: "Sandbox checkout disabled in production" });
    }

    const {
      blueprintId,
      blueprintTitle,
      amount,
      earnerId,
      transactionId,
      productType,
    } = req.body || {};

    const seekerId = (req.user as any)?.uid || req.user?.sub;
    if (!seekerId) {
      return res.status(401).json({ error: "Missing user id on token" });
    }

    if (productType === "plus" || blueprintId === "hidi_plus") {
      await setSubscriptionStatus(seekerId, "plus_subscriber");
      return res.json({ success: true, type: "plus", ok: true });
    }

    if (blueprintId) {
      await grantBlueprintEntitlement({
        seekerId,
        earnerId: earnerId || "marketplace",
        blueprintId,
        blueprintTitle: blueprintTitle || "HIDI Blueprint",
        amount: Number(amount || 49),
        provider: "sandbox",
        providerTransactionId: transactionId || `sandbox_${Date.now()}`,
      });
    }

    return res.json({
      success: true,
      ok: true,
      type: "blueprint",
      blueprintId,
      mode: "entitlement_granted",
    });
  } catch (error: any) {
    console.error("[BILLING] confirm-sandbox failed:", error);
    res.status(500).json({ error: error?.message || "Sandbox confirmation failed" });
  }
});

router.get("/revenue-model", (_req: Request, res: Response) => {
  res.json({
    model: "70/30 Marketplace Split",
    earner_share_percentage: 70,
    platform_fee_percentage: 30,
    description:
      "Earner Mentors receive 70% net revenue on consultation calls and blueprint downloads. HIDI retains 30% for platform operations, compliance checks, escrow protection, and payment processing.",
    lawyer_model: "Flat Subscription ($149–$349/month) with 0% Referral Commission",
  });
});

router.get("/status", (_req: Request, res: Response) => {
  const paddleConfigured = Boolean(
    process.env.PADDLE_API_KEY && process.env.PADDLE_API_KEY !== "dummy_key"
  );
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);

  res.json({
    status: "active",
    revenue_split: "70/30",
    providers: {
      paddle: { configured: paddleConfigured, env: process.env.PADDLE_ENVIRONMENT || "sandbox" },
      stripe: { configured: stripeConfigured },
    },
  });
});

export default router;
