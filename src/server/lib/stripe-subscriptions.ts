import type Stripe from "stripe";
import { getPaidPlan } from "../../config/pricing";
import { getStripePriceIdForPlan, planIdFromStripePriceId } from "./stripe";
import { parseCheckoutPlanId } from "../../lib/subscription-plan";
import type { SubscriptionPlanId } from "../../config/pricing";

export class BillingError extends Error {
  constructor(message: string, public status = 409) { super(message); }
}

export function stripeObjectId(value: string | { id: string } | null | undefined) {
  return typeof value === "string" ? value : value?.id;
}

export function checkoutIsPaid(session: Stripe.Checkout.Session) {
  return session.status === "complete" &&
    (session.payment_status === "paid" || session.payment_status === "no_payment_required");
}

export function subscriptionPlanFromPrice(sub: Stripe.Subscription) {
  const price = sub.items.data[0]?.price;
  const planId = planIdFromStripePriceId(price?.id) || parseCheckoutPlanId(sub.metadata.planId);
  if (!planId || planId === "free" || !price || sub.items.data.length !== 1) {
    throw new BillingError("Unrecognized subscription price", 503);
  }
  const plan = getPaidPlan(planId);
  if (price.currency !== "usd" || price.unit_amount !== plan.priceCents ||
      price.recurring?.interval !== "month" || price.recurring.interval_count !== 1) {
    throw new BillingError("Subscription price does not match the plan", 503);
  }
  return planId;
}

export async function validatedPlanPrice(stripe: Stripe, planId: Exclude<SubscriptionPlanId, "free">) {
  const id = getStripePriceIdForPlan(planId);
  if (!id) throw new BillingError("Subscription pricing is not configured. Please contact support.", 503);
  const price = await stripe.prices.retrieve(id);
  const plan = getPaidPlan(planId);
  if (!price.active || price.currency !== "usd" || price.unit_amount !== plan.priceCents ||
      price.recurring?.interval !== "month" || price.recurring.interval_count !== 1 ||
      price.recurring.usage_type !== "licensed") {
    throw new BillingError("Subscription price does not match the configured plan.", 503);
  }
  return price;
}

type BillingProfile = { stripeCustomerId?: string | null; stripeSubscriptionId?: string | null };

/** Recover older customers from a stored subscription; never match users by email alone. */
export async function customerForProfile(stripe: Stripe, profile: BillingProfile, userId: string) {
  if (profile.stripeSubscriptionId) {
    const sub = await stripe.subscriptions.retrieve(profile.stripeSubscriptionId);
    if (sub.metadata.seekerId && sub.metadata.seekerId !== userId) {
      throw new BillingError("Subscription account mismatch. Please contact support.");
    }
    const customer = stripeObjectId(sub.customer)!;
    if (profile.stripeCustomerId && profile.stripeCustomerId !== customer) {
      throw new BillingError("Billing account mismatch. Please contact support.");
    }
    return customer;
  }
  return profile.stripeCustomerId || null;
}

export async function currentSubscriptions(stripe: Stripe, customer: string) {
  const subscriptions: Stripe.Subscription[] = [];
  for await (const sub of stripe.subscriptions.list({ customer, status: "all", limit: 100 })) {
    if (sub.status !== "canceled" && sub.status !== "incomplete_expired") subscriptions.push(sub);
  }
  return subscriptions;
}

/** Caller holds the user's billing lock; the customer link is already durable. */
export async function subscriptionCheckout(
  stripe: Stripe,
  opts: { customer: string; userId: string; planId: Exclude<SubscriptionPlanId, "free">;
    params: Stripe.Checkout.SessionCreateParams; returnUrl: string },
) {
  const price = await validatedPlanPrice(stripe, opts.planId);
  const subscriptions = await currentSubscriptions(stripe, opts.customer);
  if (subscriptions.length > 1) {
    throw new BillingError("Multiple subscriptions need review. Please contact support before changing plans.");
  }
  const existing = subscriptions[0];
  if (existing) {
    if (existing.status !== "active" && existing.status !== "trialing") {
      throw new BillingError("Resolve your existing subscription payment before changing plans.");
    }
    if (existing.items.data.length !== 1 || existing.schedule || existing.pending_update) {
      throw new BillingError("Your subscription has a pending or scheduled change. Please contact support.");
    }
    if (existing.items.data[0].price.id === price.id) {
      throw new BillingError("You already have this subscription.");
    }
    const products = new Map<string, string[]>();
    for (const option of [existing.items.data[0].price, price]) {
      const productId = stripeObjectId(option.product);
      if (!productId) throw new BillingError("Subscription product is missing", 503);
      products.set(productId, [...(products.get(productId) || []), option.id]);
    }
    const configuration = await stripe.billingPortal.configurations.create({
      business_profile: { headline: "Manage your HIDI subscription" },
      features: {
        subscription_update: {
          enabled: true, default_allowed_updates: ["price"],
          products: [...products].map(([product, prices]) => ({ product, prices })),
          proration_behavior: "always_invoice", billing_cycle_anchor: "unchanged",
        },
      },
    }, { idempotencyKey: `hidi:plan-change-portal:v1:${existing.items.data[0].price.id}:${price.id}` });
    const portal = await stripe.billingPortal.sessions.create({
      configuration: configuration.id,
      customer: opts.customer,
      return_url: opts.returnUrl,
      flow_data: {
        type: "subscription_update_confirm",
        subscription_update_confirm: {
          subscription: existing.id,
          items: [{ id: existing.items.data[0].id, price: price.id, quantity: 1 }],
        },
        after_completion: { type: "redirect", redirect: { return_url: opts.returnUrl } },
      },
    });
    return { id: portal.id, url: portal.url };
  }

  // Reuse open checkouts, and expire a different pending plan before replacing it.
  let reusable: Stripe.Checkout.Session | undefined;
  for await (const session of stripe.checkout.sessions.list({ customer: opts.customer, status: "open", limit: 100 })) {
    if (session.mode !== "subscription") continue;
    if (session.client_reference_id !== opts.userId) {
      throw new BillingError("Billing account has another pending checkout. Please contact support.");
    }
    if (!reusable && session.metadata?.planId === opts.planId && session.metadata?.priceId === price.id) {
      reusable = session;
    } else {
      // If payment completed concurrently, expiration fails: do not create another subscription.
      await stripe.checkout.sessions.expire(session.id);
    }
  }
  if (reusable) return reusable;
  // An open checkout can complete while Stripe is listing sessions.
  if ((await currentSubscriptions(stripe, opts.customer)).length) {
    throw new BillingError("A subscription payment just completed. Refresh your plan before continuing.");
  }
  return stripe.checkout.sessions.create({
    ...opts.params, customer_email: undefined, customer: opts.customer,
    line_items: [{ price: price.id, quantity: 1 }],
    metadata: { ...opts.params.metadata, priceId: price.id },
  });
}

/** Local cancellation state changes only after Stripe confirms the remote change. */
export async function cancelStripeSubscription(stripe: Stripe | null, opts: {
  profile: BillingProfile; userId: string; hasPaidPlan: boolean;
  applySubscription: (sub: Stripe.Subscription) => Promise<void>;
  clearSubscription: () => Promise<void>;
}) {
  const hasBilling = Boolean(opts.profile.stripeCustomerId || opts.profile.stripeSubscriptionId);
  if (!stripe && hasBilling) throw new BillingError("Billing is temporarily unavailable. Cancellation was not completed.", 503);
  const customer = stripe ? await customerForProfile(stripe, opts.profile, opts.userId) : null;
  const subscriptions = stripe && customer ? await currentSubscriptions(stripe, customer) : [];
  if (subscriptions.length > 1) throw new BillingError("Multiple subscriptions need review. Please contact support to cancel billing.");
  if (stripe && subscriptions[0]) {
    const updated = await stripe.subscriptions.update(subscriptions[0].id, { cancel_at_period_end: true });
    await opts.applySubscription(updated);
    return { ok: true, mode: "stripe", cancel_at_period_end: true };
  }
  if (!customer && opts.hasPaidPlan) {
    throw new BillingError("Cannot verify your subscription. Please contact support; billing has not been cancelled.");
  }
  await opts.clearSubscription();
  return { ok: true, mode: "immediate" };
}

export async function reconcileCheckoutSubscription(
  stripe: Stripe, session: Stripe.Checkout.Session, userId: string,
  apply: (sub: Stripe.Subscription) => Promise<void>,
) {
  const subscriptionId = stripeObjectId(session.subscription);
  if (!subscriptionId) throw new BillingError("Checkout is missing its Stripe subscription", 503);
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  if (sub.metadata.seekerId !== userId || stripeObjectId(sub.customer) !== stripeObjectId(session.customer)) {
    throw new BillingError("Subscription does not belong to this checkout", 403);
  }
  await apply(sub);
}
