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
import {
  addWalletLedgerEntry,
  claimWebhookEvent,
  createEngagement,
  createConsultationEngagementWithEscrow,
} from "../lib/data-plane";

const router = Router();

const WALLET_TOPUP_PACKS: Record<string, { cents: number; tokens: number; label: string }> = {
  starter: { cents: 500, tokens: 200, label: "Starter · 200 tokens" },
  blueprint: { cents: 1500, tokens: 650, label: "Blueprint · 650 tokens" },
  standard: { cents: 2500, tokens: 1100, label: "Standard · 1,100 tokens" },
  power: { cents: 5000, tokens: 2400, label: "Power · 2,400 tokens" },
};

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
  const key = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key || key === "dummy_key") return null;
  stripeClient = new Stripe(key);
  return stripeClient;
}

/** Stripe v22+ moved period bounds onto subscription items. */
function subscriptionPeriodEnd(sub: Stripe.Subscription): Date | null {
  const items = sub.items?.data ?? [];
  const ends = items
    .map((item) => item.current_period_end)
    .filter((value): value is number => typeof value === "number");
  if (ends.length === 0) return null;
  return new Date(Math.max(...ends) * 1000);
}

function appBaseUrl(): string {
  return (
    process.env.APP_URL ||
    process.env.FRONTEND_URL ||
    process.env.VITE_APP_URL ||
    "https://hidijobs.com"
  );
}

function withSessionId(successBase: string): string {
  return successBase.includes("{CHECKOUT_SESSION_ID}")
    ? successBase
    : `${successBase}${successBase.includes("?") ? "&" : "?"}session_id={CHECKOUT_SESSION_ID}`;
}

async function applyStripeCheckoutCompleted(session: Stripe.Checkout.Session) {
  const meta = session.metadata || {};
  const seekerId = meta.seekerId || session.client_reference_id || "";
  if (!seekerId) {
    console.warn("[BILLING] Stripe session missing seekerId", session.id);
    return;
  }

  if (meta.productType === "wallet_topup") {
    const tokens =
      Number(meta.topupTokens || 0) ||
      WALLET_TOPUP_PACKS[String(meta.packId || "")]?.tokens ||
      0;
    if (tokens > 0) {
      await addWalletLedgerEntry({
        seekerId,
        entryType: "credit",
        amountCents: tokens,
        ledgerUnit: "tokens",
        description: `Stripe token pack · ${meta.packLabel || "HIDI tokens"}`,
        referenceType: "topup",
        referenceId: session.id,
      });
    }
    return;
  }

  if (meta.blueprintId === "hidi_plus" || meta.productType === "plus" || meta.productType === "subscription") {
    await setSubscriptionStatus(seekerId, "plus_subscriber", {
      stripeCustomerId: typeof session.customer === "string" ? session.customer : undefined,
      stripeSubscriptionId:
        typeof session.subscription === "string" ? session.subscription : undefined,
    });
    return;
  }

  if (meta.blueprintId === "insider_session" || meta.productType === "insider_session") {
    const sale = await grantBlueprintEntitlement({
      seekerId,
      earnerId: meta.earnerId || "marketplace",
      blueprintId: "insider_session",
      blueprintTitle: "Insider Session",
      amount: Number(session.amount_total || 0) / 100 || 119,
      provider: "stripe",
      providerTransactionId: session.id,
    });
    if (meta.engagementId) {
      const { activateInsiderEngagement } = await import("../lib/data-plane");
      await activateInsiderEngagement({
        engagementId: meta.engagementId,
        saleId: sale.saleId,
        seekerId,
      });
    } else {
      await createEngagement({
        seekerId,
        earnerId: meta.earnerId || "marketplace",
        blueprintId: meta.contextBlueprintId || undefined,
        bookingType: "Insider Session",
        milestoneStatus: "application_submitted",
        pipelineStage: "one_on_one_call",
        schedulingUrl: meta.schedulingUrl || "",
      });
    }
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
    amount: Number(session.amount_total || 0) / 100 || 49,
    provider: "stripe",
    providerTransactionId: session.id,
  });
}

function rawWebhookBody(req: Request): Buffer {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === "string") return Buffer.from(req.body, "utf8");
  return Buffer.from(JSON.stringify(req.body ?? {}), "utf8");
}

async function handleStripeWebhook(req: Request, res: Response) {
  const stripeSignature = req.headers["stripe-signature"] as string | undefined;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const stripe = await getStripe();

  let event: Stripe.Event;

  if (webhookSecret) {
    if (!stripeSignature) {
      return res.status(400).json({ error: "Missing stripe-signature header" });
    }
    if (!stripe) {
      return res.status(503).json({ error: "Stripe not configured" });
    }
    try {
      event = stripe.webhooks.constructEvent(
        rawWebhookBody(req),
        stripeSignature,
        webhookSecret
      );
    } catch (err: any) {
      console.error("[BILLING ALERT] Stripe signature error:", err?.message || err);
      return res.status(400).json({ error: "Webhook signature verification failed" });
    }
  } else if (process.env.NODE_ENV === "production") {
    return res.status(500).json({ error: "STRIPE_WEBHOOK_SECRET not configured" });
  } else {
    // Local/dev without webhook secret — accept JSON or raw body.
    try {
      const parsed = Buffer.isBuffer(req.body)
        ? JSON.parse(req.body.toString("utf8"))
        : req.body;
      event = parsed as Stripe.Event;
    } catch {
      return res.status(400).json({ error: "Invalid webhook payload" });
    }
  }

  const eventId = event.id || `evt_${Date.now()}`;
  const claimed = await claimWebhookEvent(eventId, "stripe", event.type);
  if (!claimed) {
    return res.json({ received: true, status: "duplicate_skipped" });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      await applyStripeCheckoutCompleted(session);
    } else if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.created"
    ) {
      const sub = event.data.object as Stripe.Subscription;
      const seekerId = sub.metadata?.seekerId || "";
      if (seekerId) {
        const periodEnd = subscriptionPeriodEnd(sub);
        const active = sub.status === "active" || sub.status === "trialing";
        await setSubscriptionStatus(seekerId, active ? "plus_subscriber" : "free", {
          stripeCustomerId: typeof sub.customer === "string" ? sub.customer : undefined,
          stripeSubscriptionId: sub.id,
          subscriptionPeriodEnd: periodEnd,
        });
      }
    } else if (event.type === "customer.subscription.deleted") {
      const sub = event.data.object as Stripe.Subscription;
      const seekerId = sub.metadata?.seekerId || "";
      if (seekerId) {
        await setSubscriptionStatus(seekerId, "free", {
          stripeSubscriptionId: null,
          subscriptionPeriodEnd: null,
        });
      }
    }
  } catch (grantErr) {
    console.error("[BILLING] Stripe entitlement grant failed:", grantErr);
  }

  console.log(`[BILLING AUDIT] Stripe webhook ${eventId} (${event.type})`);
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
      pack,
    } = req.body || {};

    const isWalletTopup = productType === "wallet_topup";
    const topupPack = isWalletTopup
      ? WALLET_TOPUP_PACKS[String(pack || "standard")] || WALLET_TOPUP_PACKS.standard
      : null;

    const resolvedAmount = isWalletTopup
      ? (topupPack!.cents / 100)
      : amount ?? amount_usd;
    const resolvedBlueprintId = isWalletTopup
      ? `wallet_topup_${pack || "standard"}`
      : blueprintId || plan_id || "hidi_plus";
    const resolvedTitle = isWalletTopup
      ? topupPack!.label
      : blueprintTitle || item_type || "HIDI Pro";

    const appUrl = appBaseUrl();
    const isSubscriptionProduct =
      productType === "subscription" ||
      productType === "plus" ||
      resolvedBlueprintId === "hidi_pro_subscription" ||
      resolvedBlueprintId === "pathway_subscription" ||
      resolvedBlueprintId === "hidi_plus";
    const isInsiderProduct =
      resolvedBlueprintId === "insider_session" || productType === "insider_session";
    const defaultSuccess = isWalletTopup
      ? `${appUrl}/dashboard/wallet?purchase=success`
      : isSubscriptionProduct
        ? `${appUrl}/dashboard/settings?purchase=success&plan=hidi_pro_subscription`
        : isInsiderProduct
          ? `${appUrl}/dashboard/consultations?purchase=success`
          : `${appUrl}/dashboard/library?purchase=success&blueprint=${encodeURIComponent(
              String(resolvedBlueprintId || "")
            )}`;
    const successBase = successUrl || defaultSuccess;
    const success = withSessionId(successBase);
    const cancel =
      cancelUrl ||
      (isWalletTopup
        ? `${appUrl}/dashboard/wallet?purchase=cancelled`
        : `${appUrl}/dashboard/marketplace?purchase=cancelled`);

    const basePrice = resolvedAmount
      ? parseFloat(String(resolvedAmount))
      : isInsiderProduct
        ? 119
        : isSubscriptionProduct
          ? 24.99
          : 24.99;

    if (!isWalletTopup && !isSubscriptionProduct && !isInsiderProduct) {
      return res.status(400).json({
        error: "Blueprint unlocks use HIDI tokens or HIDI Pro. Open the marketplace or wallet to continue.",
        mode: "tokens_required",
      });
    }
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

      const isPlus =
        resolvedBlueprintId === "hidi_plus" ||
        resolvedBlueprintId === "pathway_subscription" ||
        productType === "plus" ||
        productType === "subscription";
      const isInsider = resolvedBlueprintId === "insider_session" || productType === "insider_session";
      const checkoutMode = isPlus ? "subscription" : "payment";
      const sessionParams: Stripe.Checkout.SessionCreateParams = {
        mode: checkoutMode,
        success_url: success,
        cancel_url: cancel,
        customer_email: decoded.email || undefined,
        client_reference_id: seekerId,
        line_items: priceId
          ? [{ price: priceId, quantity: 1 }]
          : [
              {
                quantity: 1,
                ...(checkoutMode === "subscription"
                  ? {
                      price_data: {
                        currency: String(currency).toLowerCase(),
                        unit_amount: unitAmount,
                        recurring: { interval: "month" },
                        product_data: {
                          name: resolvedTitle,
                          metadata: {
                            blueprintId: resolvedBlueprintId || "",
                            productType: "subscription",
                          },
                        },
                      },
                    }
                  : {
                      price_data: {
                        currency: String(currency).toLowerCase(),
                        unit_amount: unitAmount,
                        product_data: {
                          name: resolvedTitle,
                          metadata: {
                            blueprintId: isWalletTopup ? "" : resolvedBlueprintId || "",
                            earnerId: earnerId || "",
                            productType: isWalletTopup
                              ? "wallet_topup"
                              : isPlus
                                ? "plus"
                                : isInsider
                                  ? "insider_session"
                                  : "blueprint",
                          },
                        },
                      },
                    }),
              },
            ],
        metadata: isWalletTopup
          ? {
              seekerId,
              productType: "wallet_topup",
              topupTokens: String(topupPack!.tokens),
              topupCents: String(unitAmount),
              packId: String(pack || "standard"),
              packLabel: topupPack!.label,
              blueprintId: "",
              earnerId: "",
              blueprintTitle: "",
            }
          : {
              seekerId,
              blueprintId: resolvedBlueprintId || "",
              earnerId: earnerId || "",
              blueprintTitle: resolvedTitle || "",
              productType: isPlus ? "subscription" : isInsider ? "insider_session" : "blueprint",
              contextBlueprintId: req.body?.contextBlueprintId || "",
              schedulingUrl: req.body?.schedulingUrl || "",
              engagementId: req.body?.engagementId || "",
            },
      };
      if (checkoutMode === "subscription") {
        sessionParams.subscription_data = { metadata: { seekerId } };
      }
      const session = await stripe.checkout.sessions.create(sessionParams);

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
            earner_payout_usd: isWalletTopup ? 0 : earnerShare,
            platform_take_usd: isWalletTopup ? basePrice : platformShare,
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

    if (meta.productType === "wallet_topup") {
      const tokens =
        Number(meta.topupTokens || 0) ||
        WALLET_TOPUP_PACKS[String(meta.packId || "")]?.tokens ||
        0;
      if (tokens > 0) {
        await addWalletLedgerEntry({
          seekerId: uid,
          entryType: "credit",
          amountCents: tokens,
          ledgerUnit: "tokens",
          description: `Stripe token pack · ${meta.packLabel || "HIDI tokens"}`,
          referenceType: "topup",
          referenceId: session.id,
        });
      }
      return res.json({
        ok: true,
        productType: "wallet_topup",
        credited_tokens: tokens,
        packId: meta.packId || null,
      });
    }

    if (meta.productType === "consultation_booking") {
      const earnerId = meta.earnerId || "";
      if (!earnerId) {
        return res.status(400).json({ error: "Session missing earner metadata" });
      }
      const amountCents =
        Number(meta.amountCents || 0) || Number(session.amount_total || 0) || 0;
      const { row } = await createConsultationEngagementWithEscrow({
        seekerId: uid,
        earnerId,
        blueprintId: meta.blueprintId || undefined,
        bookingType: meta.bookingType || "1-on-1 consultation",
        amountCents,
      });
      return res.json({
        ok: true,
        productType: "consultation_booking",
        engagement_id: row.id,
      });
    }

    if (meta.blueprintId === "hidi_plus" || meta.productType === "plus" || meta.productType === "subscription") {
      await setSubscriptionStatus(uid, "plus_subscriber");
      return res.json({ ok: true, productType: "subscription", blueprintId: "pathway_subscription" });
    }

    if (meta.blueprintId === "insider_session" || meta.productType === "insider_session") {
      const row = await createEngagement({
        seekerId: uid,
        earnerId: meta.earnerId || "marketplace",
        blueprintId: meta.contextBlueprintId || undefined,
        bookingType: "Insider Session",
        milestoneStatus: "application_submitted",
        pipelineStage: "one_on_one_call",
        schedulingUrl: meta.schedulingUrl || "",
      });
      return res.json({ ok: true, productType: "insider_session", engagement_id: row.id });
    }

    if (!meta.blueprintId) {
      return res.status(400).json({ error: "Session missing blueprint metadata" });
    }

    await grantBlueprintEntitlement({
      seekerId: uid,
      earnerId: meta.earnerId || "marketplace",
      blueprintId: meta.blueprintId,
      blueprintTitle: meta.blueprintTitle || "HIDI Blueprint",
      amount: Number(session.amount_total || 0) / 100 || 49,
      provider: "stripe",
      providerTransactionId: session.id,
    });

    return res.json({
      ok: true,
      productType: "blueprint",
      blueprintId: meta.blueprintId,
    });
  } catch (error: any) {
    console.error("[BILLING] confirm-session failed:", error);
    res.status(500).json({ error: error?.message || "Session confirmation failed" });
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

    if (
      productType === "plus" ||
      productType === "subscription" ||
      blueprintId === "hidi_plus" ||
      blueprintId === "pathway_subscription"
    ) {
      await setSubscriptionStatus(seekerId, "plus_subscriber");
      return res.json({ success: true, type: "plus", ok: true });
    }

    if (productType === "insider_session" || blueprintId === "insider_session") {
      await createEngagement({
        seekerId,
        earnerId: earnerId || "marketplace",
        blueprintId: req.body?.contextBlueprintId || undefined,
        bookingType: "Insider Session",
        milestoneStatus: "application_submitted",
        pipelineStage: "one_on_one_call",
        schedulingUrl: req.body?.schedulingUrl || "",
      });
      return res.json({ success: true, type: "insider_session", ok: true });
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

router.post("/cancel-subscription", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const stripe = await getStripe();
    const { getProfileById } = await import("../lib/data-plane");
    const profile = await getProfileById(uid);
    const subId = profile?.stripeSubscriptionId;

    if (stripe && subId) {
      await stripe.subscriptions.update(subId, { cancel_at_period_end: true });
      return res.json({ ok: true, mode: "stripe", cancel_at_period_end: true });
    }

    await setSubscriptionStatus(uid, "free", {
      stripeSubscriptionId: null,
      subscriptionPeriodEnd: null,
    });
    return res.json({ ok: true, mode: "immediate" });
  } catch (error: any) {
    console.error("[BILLING] cancel-subscription failed:", error);
    res.status(500).json({ error: error?.message || "Failed to cancel subscription" });
  }
});

router.post("/insider-session", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const { earnerId, schedulingUrl } = req.body || {};
    if (!earnerId) return res.status(400).json({ error: "earnerId required" });

    const { createPendingInsiderEngagement } = await import("../lib/data-plane");
    const engagement = await createPendingInsiderEngagement({
      seekerId: uid,
      earnerId: String(earnerId),
      schedulingUrl: schedulingUrl ? String(schedulingUrl) : "",
    });

    const stripe = await getStripe();
    if (!stripe) {
      if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
        return res.status(503).json({ error: "Stripe not configured", engagementId: engagement.id });
      }
      return res.json({
        mode: "sandbox",
        checkoutUrl: null,
        engagementId: engagement.id,
        message: "Call /api/billing/confirm-sandbox with productType insider_session",
      });
    }

    const appUrl = appBaseUrl();
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      success_url: withSessionId(`${appUrl}/dashboard/consultations?purchase=success`),
      cancel_url: `${appUrl}/dashboard/consultations?purchase=cancelled`,
      customer_email: req.user?.email || undefined,
      client_reference_id: uid,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: 11900,
            product_data: { name: "Insider Session (45 min)" },
          },
        },
      ],
      metadata: {
        seekerId: uid,
        blueprintId: "insider_session",
        productType: "insider_session",
        earnerId: String(earnerId),
        schedulingUrl: schedulingUrl ? String(schedulingUrl) : "",
        engagementId: engagement.id,
      },
    });

    return res.json({
      mode: "live",
      provider: "stripe",
      checkoutUrl: session.url,
      engagementId: engagement.id,
    });
  } catch (error: any) {
    console.error("[BILLING] insider-session failed:", error);
    res.status(500).json({ error: error?.message || "Failed to create insider session checkout" });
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
  const stripeKey = (process.env.STRIPE_SECRET_KEY || "").trim();
  const stripeConfigured = Boolean(stripeKey) && stripeKey !== "dummy_key";
  const webhookConfigured = Boolean((process.env.STRIPE_WEBHOOK_SECRET || "").trim());
  const stripeMode = stripeKey.startsWith("sk_test")
    ? "test"
    : stripeKey.startsWith("sk_live")
      ? "live"
      : stripeConfigured
        ? "unknown"
        : "unconfigured";
  const sandboxAllowed =
    process.env.ALLOW_SANDBOX_CHECKOUT === "true" ||
    process.env.NODE_ENV !== "production" ||
    stripeMode === "test";

  res.json({
    status: "active",
    revenue_split: "70/30",
    providers: {
      paddle: { configured: paddleConfigured, env: process.env.PADDLE_ENVIRONMENT || "sandbox" },
      stripe: { configured: stripeConfigured, webhookConfigured, mode: stripeMode },
    },
    sandboxAllowed,
  });
});

export default router;
