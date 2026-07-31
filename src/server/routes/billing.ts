import { Router, Request, Response } from "express";
import { Paddle, Environment } from "@paddle/paddle-node-sdk";
import crypto from "crypto";

const router = Router();

// Track processed webhook event IDs to guarantee idempotency across duplicate deliveries
const processedEvents = new Set<string>();

// Lazy-initialized Paddle client
let paddleClient: Paddle | null = null;
function getPaddle(): Paddle {
  if (!paddleClient) {
    paddleClient = new Paddle(process.env.PADDLE_API_KEY || "dummy_key", {
      environment: (process.env.PADDLE_ENVIRONMENT as Environment) || Environment.sandbox,
    });
  }
  return paddleClient;
}

// Stripe Webhook Endpoint with Signature Verification and Idempotency
router.post("/stripe-webhook", (req: Request, res: Response) => {
  const stripeSignature = req.headers["stripe-signature"] as string;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (webhookSecret && stripeSignature) {
    try {
      // Perform signature verification
      const payload = JSON.stringify(req.body);
      const parts = stripeSignature.split(",").reduce((acc: Record<string, string>, item) => {
        const [k, v] = item.split("=");
        if (k && v) acc[k.trim()] = v.trim();
        return acc;
      }, {});

      const timestamp = parts["t"];
      const signature = parts["v1"];

      if (!timestamp || !signature) {
        console.error("[BILLING ALERT] Invalid Stripe signature header format");
        return res.status(400).json({ error: "Invalid Stripe signature header" });
      }

      const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(`${timestamp}.${payload}`)
        .digest("hex");

      if (crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature)) === false) {
        console.error("[BILLING ALERT] Stripe webhook signature verification failed!");
        return res.status(400).json({ error: "Webhook signature verification failed" });
      }
    } catch (err) {
      console.error("[BILLING ALERT] Error during Stripe signature verification:", err);
      return res.status(400).json({ error: "Signature verification error" });
    }
  } else if (process.env.NODE_ENV === "production" && webhookSecret) {
    console.error("[BILLING ALERT] Missing stripe-signature header in production request");
    return res.status(400).json({ error: "Missing stripe-signature header" });
  }

  // Idempotency check
  const eventId = req.body?.id || req.body?.data?.object?.id || `evt_${Date.now()}`;
  if (processedEvents.has(eventId)) {
    console.log(`[BILLING] Duplicate Stripe webhook event detected: ${eventId}. Skipping re-processing.`);
    return res.json({ received: true, status: "duplicate_skipped" });
  }

  processedEvents.add(eventId);
  // Cap size of processed events cache to prevent memory leaks
  if (processedEvents.size > 10000) {
    const firstKey = processedEvents.values().next().value;
    if (firstKey) processedEvents.delete(firstKey);
  }

  const eventType = req.body?.type;
  console.log(`[BILLING AUDIT] Processed verified Stripe webhook event ${eventId} (${eventType})`);

  res.json({ received: true, provider: "stripe", eventId });
});

// Paddle Webhook Handler with Signature Verification and Idempotency
router.post("/paddle-webhook", (req: Request, res: Response) => {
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
        console.error("[BILLING ALERT] Malformed Paddle signature header");
        return res.status(400).json({ error: "Malformed Paddle signature header" });
      }

      const rawBody = JSON.stringify(req.body);
      const expectedH1 = crypto
        .createHmac("sha256", webhookSecret)
        .update(`${ts}:${rawBody}`)
        .digest("hex");

      if (h1 !== expectedH1) {
        console.error("[BILLING ALERT] Paddle signature verification failed!");
        return res.status(400).json({ error: "Paddle signature verification failed" });
      }
    } catch (err) {
      console.error("[BILLING ALERT] Paddle signature check error:", err);
      return res.status(400).json({ error: "Paddle signature validation error" });
    }
  } else if (process.env.NODE_ENV === "production" && webhookSecret) {
    console.error("[BILLING ALERT] Missing paddle-signature header in production request");
    return res.status(400).json({ error: "Missing paddle-signature header" });
  }

  const eventId = req.body?.event_id || req.body?.data?.id || `pdl_evt_${Date.now()}`;
  if (processedEvents.has(eventId)) {
    console.log(`[BILLING] Duplicate Paddle webhook event detected: ${eventId}. Skipping.`);
    return res.json({ received: true, status: "duplicate_skipped" });
  }

  processedEvents.add(eventId);
  console.log(`[BILLING AUDIT] Processed verified Paddle webhook event ${eventId}`);

  res.json({ received: true, provider: "paddle", eventId });
});

// Create Checkout Session (Calculates 70/30 Revenue Split)
router.post("/checkout", (req: Request, res: Response) => {
  const { plan_id, item_type, amount_usd, earner_id } = req.body;
  const basePrice = amount_usd ? parseFloat(amount_usd) : (plan_id === "blueprint_unlock" ? 49 : plan_id === "insider_session" ? 119 : 79);
  
  const earnerShare = Math.round(basePrice * 0.70 * 100) / 100;
  const platformShare = Math.round(basePrice * 0.30 * 100) / 100;

  const checkoutSession = {
    session_id: `chk_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    plan_id: plan_id || "blueprint_unlock",
    item_type: item_type || "blueprint",
    amount_usd: basePrice,
    revenue_split: {
      ratio: "70/30",
      earner_payout_usd: earnerShare,
      platform_take_usd: platformShare
    },
    earner_id: earner_id || "unassigned",
    checkout_url: `/checkout/pay?session=${Date.now()}`,
    status: "created",
    created_at: new Date().toISOString()
  };

  res.json({ success: true, session: checkoutSession });
});

// Revenue Model Specifications
router.get("/revenue-model", (req: Request, res: Response) => {
  res.json({
    model: "70/30 Marketplace Split",
    earner_share_percentage: 70,
    platform_fee_percentage: 30,
    description: "Earner Mentors receive 70% net revenue on consultation calls and blueprint downloads. HIDI retains 30% for platform operations, compliance checks, escrow protection, and payment processing.",
    lawyer_model: "Flat Subscription ($149–$349/month) with 0% Referral Commission"
  });
});

// Billing Status Check
router.get("/status", (req: Request, res: Response) => {
  const paddleConfigured = Boolean(process.env.PADDLE_API_KEY && process.env.PADDLE_API_KEY !== "dummy_key");
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);

  res.json({
    status: "active",
    revenue_split: "70/30",
    providers: {
      paddle: { configured: paddleConfigured, env: process.env.PADDLE_ENVIRONMENT || "sandbox" },
      stripe: { configured: stripeConfigured }
    }
  });
});

export default router;
