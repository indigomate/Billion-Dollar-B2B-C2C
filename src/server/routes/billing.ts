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
  getProfileById,
} from "../lib/data-plane";
import {
  CATALOG_ITEMS,
  EARNER_PAYOUT,
  LEGAL_PLANS,
  SEEKER_PLANS,
  formatMonthlyPrice,
  getPaidPlan,
  publicPricingPayload,
  type CatalogItemId,
} from "../../config/pricing";
import { payoutTiers } from "../../lib/earner-payouts";
import {
  legacyStatusForPlan,
  parseCheckoutPlanId,
  resolveSubscriptionPlan,
} from "../../lib/subscription-plan";
import {
  applyInvoicePaid,
  applyStripeCheckoutCompleted,
  applySubscriptionDeleted,
  applySubscriptionUpdated,
  redeemCatalogItem,
  WALLET_TOPUP_PACKS,
} from "../lib/billing-events";
import {
  appBaseUrl,
  getStripe,
  getStripePriceIdForPlan,
  stripeCatalogStatus,
  withSessionId,
} from "../lib/stripe";
import { getUsageSnapshot, quoteForUser } from "../lib/subscription-usage";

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
    switch (event.type) {
      case "checkout.session.completed":
        await applyStripeCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case "invoice.paid":
        await applyInvoicePaid(event.data.object as Stripe.Invoice);
        break;
      case "customer.subscription.updated":
      case "customer.subscription.created":
        await applySubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;
      case "customer.subscription.deleted":
        await applySubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;
      default:
        break;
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
          amount: Number(data.details?.totals?.total || data.amount || CATALOG_ITEMS.blueprint.listPriceCents) / 100 ||
            CATALOG_ITEMS.blueprint.listPriceCents / 100,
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

    const requestedPlan =
      parseCheckoutPlanId(plan_id) ||
      parseCheckoutPlanId(blueprintId) ||
      parseCheckoutPlanId(productType);
    const isWalletTopup = productType === "wallet_topup";
    const topupPack = isWalletTopup
      ? WALLET_TOPUP_PACKS[String(pack || "standard")] || WALLET_TOPUP_PACKS.standard
      : null;

    const isInsiderProduct =
      blueprintId === "insider_session" || productType === "insider_session" || item_type === "insider_session";
    const isBlueprintProduct = productType === "blueprint" && !isInsiderProduct && !requestedPlan;
    const isSubscriptionProduct = Boolean(
      requestedPlan && requestedPlan !== "free"
    ) ||
      productType === "subscription" ||
      productType === "plus";

    const resolvedPlanId =
      requestedPlan && requestedPlan !== "free"
        ? requestedPlan
        : isSubscriptionProduct
          ? "pro"
          : null;

    const resolvedBlueprintId = isWalletTopup
      ? `wallet_topup_${pack || "standard"}`
      : resolvedPlanId || blueprintId || plan_id || "pro";
    const paidPlan = resolvedPlanId ? getPaidPlan(resolvedPlanId) : null;
    const resolvedTitle = isWalletTopup
      ? topupPack!.label
      : paidPlan?.name || blueprintTitle || item_type || SEEKER_PLANS.pro.name;

    const catalogQuote = isInsiderProduct
      ? await quoteForUser(seekerId, "insider_session")
      : isBlueprintProduct
        ? await quoteForUser(seekerId, "blueprint")
        : null;

    const appUrl = appBaseUrl();
    const defaultSuccess = isWalletTopup
      ? `${appUrl}/dashboard/wallet?purchase=success`
      : isSubscriptionProduct
        ? `${appUrl}/dashboard/settings?purchase=success&plan=${resolvedPlanId || "pro"}`
        : isInsiderProduct
          ? `${appUrl}/dashboard/consultations?purchase=success`
          : `${appUrl}/dashboard/library?purchase=success&blueprint=${encodeURIComponent(
              String(blueprintId || "")
            )}`;
    const successBase = successUrl || defaultSuccess;
    const success = withSessionId(successBase);
    const cancel =
      cancelUrl ||
      (isWalletTopup
        ? `${appUrl}/dashboard/wallet?purchase=cancelled`
        : `${appUrl}/dashboard/marketplace?purchase=cancelled`);

    if (isBlueprintProduct || isInsiderProduct) {
      const item: CatalogItemId = isInsiderProduct ? "insider_session" : "blueprint";
      if (catalogQuote?.coveredByAllotment) {
        const redeemed = await redeemCatalogItem({
          userId: seekerId,
          item,
          earnerId,
          blueprintId: isInsiderProduct ? undefined : String(blueprintId),
          blueprintTitle: resolvedTitle,
          provider: "allotment",
          providerTransactionId: `allotment_${seekerId}_${item}_${Date.now()}`,
        });
        return res.json({
          mode: "allotment",
          charged_cents: 0,
          quote: redeemed.quote,
          message: "Included in your current plan — no Stripe charge.",
        });
      }
    }

    const resolvedAmount = isWalletTopup
      ? topupPack!.cents / 100
      : catalogQuote
        ? catalogQuote.chargeCents / 100
        : paidPlan
          ? paidPlan.priceCents / 100
          : amount ?? amount_usd;

    if (!isWalletTopup && !isSubscriptionProduct && !isInsiderProduct && !isBlueprintProduct) {
      return res.status(400).json({
        error: "Unknown checkout item. Use a subscription plan, blueprint, or Insider Session.",
        mode: "unavailable",
      });
    }
    const basePrice = parseFloat(String(resolvedAmount));
    const earnerShare = catalogQuote ? catalogQuote.payoutBasisCents * 0.01 : 0;
    const platformShare = catalogQuote
      ? (catalogQuote.chargeCents - Math.round(catalogQuote.payoutBasisCents * (catalogQuote.chargeCents === 0 ? 0 : 1))) / 100
      : basePrice;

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
              ratio: "volume_tiered",
              earner_payout_usd: earnerShare,
              platform_take_usd: platformShare,
            },
            status: "created",
          },
        });
      }

      const configuredPriceId =
        priceId || (resolvedPlanId ? getStripePriceIdForPlan(resolvedPlanId) : null);
      const unitAmount = Math.round(Number(basePrice || 0) * 100);
      if (!configuredPriceId && (!Number.isFinite(unitAmount) || unitAmount < 50)) {
        return res.status(400).json({
          error: "Invalid checkout amount (minimum $0.50 USD).",
          mode: "unavailable",
        });
      }

      const checkoutMode = isSubscriptionProduct ? "subscription" : "payment";
      const sessionParams: Stripe.Checkout.SessionCreateParams = {
        mode: checkoutMode,
        success_url: success,
        cancel_url: cancel,
        customer_email: decoded.email || undefined,
        client_reference_id: seekerId,
        line_items: configuredPriceId
          ? [{ price: configuredPriceId, quantity: 1 }]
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
                          name: paidPlan?.stripeProductName || resolvedTitle,
                          metadata: {
                            planId: resolvedPlanId || "",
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
                            blueprintId: isWalletTopup ? "" : String(blueprintId || resolvedBlueprintId || ""),
                            earnerId: earnerId || "",
                            productType: isWalletTopup
                              ? "wallet_topup"
                              : isInsiderProduct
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
              planId: resolvedPlanId || "",
              blueprintId: isSubscriptionProduct
                ? resolvedPlanId || ""
                : String(blueprintId || resolvedBlueprintId || ""),
              earnerId: earnerId || "",
              blueprintTitle: resolvedTitle || "",
              productType: isSubscriptionProduct
                ? "subscription"
                : isInsiderProduct
                  ? "insider_session"
                  : isBlueprintProduct
                    ? "blueprint"
                    : "subscription",
              contextBlueprintId: req.body?.contextBlueprintId || "",
              schedulingUrl: req.body?.schedulingUrl || "",
              engagementId: req.body?.engagementId || "",
            },
      };
      if (checkoutMode === "subscription") {
        sessionParams.subscription_data = {
          metadata: { seekerId, planId: resolvedPlanId || "pro" },
        };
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
              ratio: "volume_tiered",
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
              ratio: "volume_tiered",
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
      const planId = parseCheckoutPlanId(meta.planId || meta.blueprintId) || "pro";
      await setSubscriptionStatus(uid, legacyStatusForPlan(planId), { subscriptionPlan: planId });
      return res.json({ ok: true, productType: "subscription", plan_id: planId });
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
      amount: Number(session.amount_total || 0) / 100 || CATALOG_ITEMS.blueprint.listPriceCents / 100,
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
      parseCheckoutPlanId(blueprintId) ||
      parseCheckoutPlanId(req.body?.plan_id)
    ) {
      const planId = parseCheckoutPlanId(req.body?.plan_id) || parseCheckoutPlanId(blueprintId) || "pro";
      await setSubscriptionStatus(seekerId, legacyStatusForPlan(planId), { subscriptionPlan: planId });
      return res.json({ success: true, type: "plus", ok: true, plan_id: planId });
    }

    if (productType === "insider_session" || blueprintId === "insider_session") {
      const redeemed = await redeemCatalogItem({
        userId: seekerId,
        item: "insider_session",
        earnerId: earnerId || "marketplace",
        schedulingUrl: req.body?.schedulingUrl || "",
        contextBlueprintId: req.body?.contextBlueprintId,
        provider: "sandbox",
        providerTransactionId: transactionId || `sandbox_${Date.now()}`,
      });
      return res.json({
        success: true,
        type: "insider_session",
        ok: true,
        charged_cents: redeemed.quote.chargeCents,
        covered_by_allotment: redeemed.coveredByAllotment,
      });
    }

    if (blueprintId) {
      const redeemed = await redeemCatalogItem({
        userId: seekerId,
        item: "blueprint",
        earnerId: earnerId || "marketplace",
        blueprintId,
        blueprintTitle: blueprintTitle || CATALOG_ITEMS.blueprint.name,
        provider: "sandbox",
        providerTransactionId: transactionId || `sandbox_${Date.now()}`,
      });
      return res.json({
        success: true,
        ok: true,
        type: "blueprint",
        blueprintId,
        mode: "entitlement_granted",
        charged_cents: redeemed.quote.chargeCents,
        covered_by_allotment: redeemed.coveredByAllotment,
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
    const profile = await getProfileById(uid);
    const subId = profile?.stripeSubscriptionId;

    if (stripe && subId) {
      await stripe.subscriptions.update(subId, { cancel_at_period_end: true });
      await setSubscriptionStatus(uid, legacyStatusForPlan(resolveSubscriptionPlan(profile)), {
        subscriptionPlan: resolveSubscriptionPlan(profile),
        cancelAtPeriodEnd: true,
        stripeSubscriptionId: subId,
      });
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

    const quote = await quoteForUser(uid, "insider_session");
    if (quote.coveredByAllotment) {
      const redeemed = await redeemCatalogItem({
        userId: uid,
        item: "insider_session",
        earnerId: String(earnerId),
        schedulingUrl: schedulingUrl ? String(schedulingUrl) : "",
        engagementId: engagement.id,
        provider: "allotment",
        providerTransactionId: `allotment_session_${uid}_${Date.now()}`,
      });
      return res.json({
        mode: "allotment",
        checkoutUrl: null,
        engagementId: engagement.id,
        charged_cents: 0,
        quote: redeemed.quote,
      });
    }

    const stripe = await getStripe();
    if (!stripe) {
      if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
        return res.status(503).json({ error: "Stripe not configured", engagementId: engagement.id });
      }
      return res.json({
        mode: "sandbox",
        checkoutUrl: null,
        engagementId: engagement.id,
        quote,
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
            unit_amount: quote.chargeCents,
            product_data: { name: CATALOG_ITEMS.insider_session.name },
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
  const tiers = payoutTiers();
  res.json({
    model: "volume_tiered",
    earner_share_tiers: tiers.map((t) => ({
      from: t.from,
      through: t.through,
      earner_share_percentage: t.earnerBps / 100,
    })),
    description:
      `Earner Mentors keep a volume-tiered share of each Blueprint unlock or completed Insider Session. Transactions 1–${EARNER_PAYOUT.tier1Through} in a calendar month pay ${EARNER_PAYOUT.tier1Bps / 100}%, ${EARNER_PAYOUT.tier1Through + 1}–${EARNER_PAYOUT.tier2Through} pay ${EARNER_PAYOUT.tier2Bps / 100}%, and ${EARNER_PAYOUT.tier2Through + 1}+ pay ${EARNER_PAYOUT.tier3Bps / 100}%. The rate is running, not retroactive. Core Earners receive MAX(monthly guarantee, tiered earnings).`,
    lawyer_model: `Flat subscription (${formatMonthlyPrice(LEGAL_PLANS.legal_solo.priceCents)}–${formatMonthlyPrice(LEGAL_PLANS.legal_featured.priceCents)}) with 0% referral commission`,
  });
});

router.get("/pricing", (_req: Request, res: Response) => {
  res.json(publicPricingPayload());
});

router.get("/quote", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const item = String(req.query.item || "blueprint") as CatalogItemId;
    if (item !== "blueprint" && item !== "insider_session") {
      return res.status(400).json({ error: "item must be blueprint or insider_session" });
    }
    const quote = await quoteForUser(uid, item);
    const usage = await getUsageSnapshot(uid);
    res.json({ quote, usage, plan_id: usage.planId });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Quote failed" });
  }
});

router.get("/usage", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const usage = await getUsageSnapshot(uid);
    res.json(usage);
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Usage failed" });
  }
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
    revenue_split: "volume_tiered",
    catalog: publicPricingPayload(),
    stripe_prices: stripeCatalogStatus(),
    providers: {
      paddle: { configured: paddleConfigured, env: process.env.PADDLE_ENVIRONMENT || "sandbox" },
      stripe: { configured: stripeConfigured, webhookConfigured, mode: stripeMode },
    },
    sandboxAllowed,
  });
});

export default router;
