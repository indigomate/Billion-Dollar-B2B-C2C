import Stripe from "stripe";
import {
  STRIPE_PRICE_ENV_KEYS,
  getPaidPlan,
  type SubscriptionPlanId,
} from "../../config/pricing";
import { parseCheckoutPlanId } from "../../lib/subscription-plan";

let stripeClient: Stripe | null = null;

export async function getStripe(): Promise<Stripe | null> {
  if (stripeClient) return stripeClient;
  const key = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key || key === "dummy_key") return null;
  stripeClient = new Stripe(key);
  return stripeClient;
}

export function appBaseUrl(): string {
  return (
    process.env.APP_URL ||
    process.env.FRONTEND_URL ||
    process.env.VITE_APP_URL ||
    "https://hidijobs.com"
  );
}

export function withSessionId(successBase: string): string {
  return successBase.includes("{CHECKOUT_SESSION_ID}")
    ? successBase
    : `${successBase}${successBase.includes("?") ? "&" : "?"}session_id={CHECKOUT_SESSION_ID}`;
}

export function stripeConnectClientId(): string {
  return (process.env.STRIPE_CONNECT_CLIENT_ID || "").trim();
}

export function getStripePriceIdForPlan(planId: Exclude<SubscriptionPlanId, "free">): string | null {
  const plan = getPaidPlan(planId);
  const envKey = plan.stripePriceEnvKey;
  if (!envKey) return null;
  const value = (process.env[envKey] || "").trim();
  return value || null;
}

export function planIdFromStripePriceId(priceId: string | null | undefined): SubscriptionPlanId | null {
  if (!priceId) return null;
  for (const [planId, envKey] of Object.entries(STRIPE_PRICE_ENV_KEYS)) {
    if (!envKey) continue;
    const configured = (process.env[envKey] || "").trim();
    if (configured && configured === priceId) {
      return parseCheckoutPlanId(planId);
    }
  }
  return null;
}

export function stripeCatalogStatus() {
  return {
    seeker_starter: Boolean((process.env.STRIPE_PRICE_SEEKER_STARTER || "").trim()),
    seeker_pro: Boolean((process.env.STRIPE_PRICE_SEEKER_PRO || "").trim()),
    seeker_premium: Boolean((process.env.STRIPE_PRICE_SEEKER_PREMIUM || "").trim()),
    legal_solo: Boolean((process.env.STRIPE_PRICE_LEGAL_SOLO || "").trim()),
    legal_featured: Boolean((process.env.STRIPE_PRICE_LEGAL_FEATURED || "").trim()),
    connect_client_id: Boolean(stripeConnectClientId()),
  };
}

/** Stripe v22+ moved period bounds onto subscription items. */
export function subscriptionPeriodBounds(sub: Stripe.Subscription): {
  start: Date | null;
  end: Date | null;
} {
  const items = sub.items?.data ?? [];
  const starts = items
    .map((item) => item.current_period_start)
    .filter((value): value is number => typeof value === "number");
  const ends = items
    .map((item) => item.current_period_end)
    .filter((value): value is number => typeof value === "number");
  return {
    start: starts.length ? new Date(Math.min(...starts) * 1000) : null,
    end: ends.length ? new Date(Math.max(...ends) * 1000) : null,
  };
}
