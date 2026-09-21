import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type Stripe from "stripe";
import {
  BillingError, checkoutIsPaid, subscriptionCheckout, validatedPlanPrice,
  subscriptionPlanFromPrice, cancelStripeSubscription, customerForProfile, reconcileCheckoutSubscription,
} from "./stripe-subscriptions";

const price = { id: "price_premium", active: true, product: "prod_premium", currency: "usd",
  unit_amount: 7999, recurring: { interval: "month", interval_count: 1, usage_type: "licensed" } };
const subscription = { id: "sub_existing", status: "active", customer: "cus_owner",
  metadata: { seekerId: "user", planId: "starter" },
  items: { data: [{ id: "si_existing", price: { ...price, id: "price_starter", product: "prod_starter", unit_amount: 999 } }] } };
function fixture(overrides: { subscriptions?: any[]; sessions?: any[]; price?: any } = {}) {
  const calls: { action: string; params: any }[] = [];
  const page = (rows: any[]) => ({ async *[Symbol.asyncIterator]() { yield* rows; } });
  const stripe = {
    prices: { retrieve: async () => overrides.price || price },
    subscriptions: {
      list: () => page(overrides.subscriptions || []),
      retrieve: async () => subscription,
      update: async (id: string, params: any) => {
        calls.push({ action: "cancel", params: { id, ...params } });
        return { ...subscription, cancel_at_period_end: true };
      },
    },
    checkout: { sessions: {
      list: () => page(overrides.sessions || []),
      create: async (params: any) => { calls.push({ action: "checkout", params }); return { id: "cs_new", url: "https://checkout.stripe.com/new" }; },
      expire: async (id: string) => { calls.push({ action: "expire", params: id }); },
    } },
    billingPortal: {
      configurations: { create: async (params: any) => { calls.push({ action: "configuration", params }); return { id: "bpc_scoped" }; } },
      sessions: { create: async (params: any) => { calls.push({ action: "portal", params }); return { id: "bps_update", url: "https://billing.stripe.com/update" }; } },
    },
  } as unknown as Stripe;
  return { stripe, calls };
}
const options = { customer: "cus_owner", userId: "user", planId: "premium" as const,
  returnUrl: "https://hidijobs.com/dashboard/wallet",
  params: { mode: "subscription", client_reference_id: "user", metadata: { planId: "premium", seekerId: "user" } } as Stripe.Checkout.SessionCreateParams };

describe("Stripe subscription safety", () => {
  let oldPremium: string | undefined;
  let oldStarter: string | undefined;
  before(() => {
    oldPremium = process.env.STRIPE_PRICE_SEEKER_PREMIUM;
    oldStarter = process.env.STRIPE_PRICE_SEEKER_STARTER;
    process.env.STRIPE_PRICE_SEEKER_PREMIUM = "price_premium";
    process.env.STRIPE_PRICE_SEEKER_STARTER = "price_starter";
  });
  after(() => {
    if (oldPremium === undefined) delete process.env.STRIPE_PRICE_SEEKER_PREMIUM;
    else process.env.STRIPE_PRICE_SEEKER_PREMIUM = oldPremium;
    if (oldStarter === undefined) delete process.env.STRIPE_PRICE_SEEKER_STARTER;
    else process.env.STRIPE_PRICE_SEEKER_STARTER = oldStarter;
  });
  it("rejects an unpaid completed checkout and accepts settled or free completed checkouts", () => {
    for (const status of ["open", "expired", "complete"]) {
      assert.equal(checkoutIsPaid({ status, payment_status: "unpaid" } as any), false);
    }
    assert.equal(checkoutIsPaid({ status: "open", payment_status: "paid" } as any), false);
    assert.equal(checkoutIsPaid({ status: "complete", payment_status: "paid" } as any), true);
    assert.equal(checkoutIsPaid({ status: "complete", payment_status: "no_payment_required" } as any), true);
  });
  it("uses the server catalog even if incoming checkout parameters contain a cheaper price", async () => {
    const { stripe, calls } = fixture();
    await subscriptionCheckout(stripe, { ...options, params: { ...options.params, line_items: [{ price: "price_cheap", quantity: 1 }] } });
    const create = calls.find(c => c.action === "checkout")!.params;
    assert.deepEqual(create.line_items, [{ price: "price_premium", quantity: 1 }]);
    assert.equal(create.customer, "cus_owner");
    assert.equal(create.customer_email, undefined);
  });
  it("rejects missing and mismatched catalog prices", async () => {
    for (const change of [{ unit_amount: 999 }, { currency: "zar" }, { active: false },
      { recurring: { interval: "year", interval_count: 1 } }]) {
      await assert.rejects(validatedPlanPrice(fixture({ price: { ...price, ...change } }).stripe, "premium"), BillingError);
    }
    delete process.env.STRIPE_PRICE_SEEKER_PREMIUM;
    await assert.rejects(validatedPlanPrice(fixture().stripe, "premium"), BillingError);
    process.env.STRIPE_PRICE_SEEKER_PREMIUM = "price_premium";
  });
  it("upgrades the existing subscription through a scoped portal instead of creating another", async () => {
    const { stripe, calls } = fixture({ subscriptions: [subscription] });
    await subscriptionCheckout(stripe, options);
    assert.equal(calls.some(c => c.action === "checkout"), false);
    const flow = calls.find(c => c.action === "portal")!.params.flow_data;
    assert.equal(flow.subscription_update_confirm.subscription, "sub_existing");
    assert.deepEqual(flow.subscription_update_confirm.items, [{ id: "si_existing", price: "price_premium", quantity: 1 }]);
    assert.equal(calls.find(c => c.action === "configuration")!.params.features.subscription_update.proration_behavior, "always_invoice");
  });
  it("does not silently create more subscriptions for delinquent or duplicate accounts", async () => {
    for (const rows of [[{ ...subscription, status: "past_due" }], [subscription, { ...subscription, id: "sub_second" }],
      [{ ...subscription, pending_update: {} }]]) {
      const { stripe, calls } = fixture({ subscriptions: rows });
      await assert.rejects(subscriptionCheckout(stripe, options), BillingError);
      assert.equal(calls.length, 0);
    }
  });
  it("reuses a matching open checkout", async () => {
    const session = { id: "cs_open", mode: "subscription", client_reference_id: "user",
      metadata: { planId: "premium", priceId: "price_premium" } };
    const { stripe, calls } = fixture({ sessions: [session] });
    assert.equal((await subscriptionCheckout(stripe, options)).id, "cs_open");
    assert.equal(calls.length, 0);
  });
  it("expires a different pending plan before creating a new checkout", async () => {
    const { stripe, calls } = fixture({ sessions: [{ id: "cs_old", mode: "subscription",
      client_reference_id: "user", metadata: { planId: "starter" } }] });
    await subscriptionCheckout(stripe, options);
    assert.deepEqual(calls.map(c => c.action), ["expire", "checkout"]);
  });
  it("fails closed when a concurrent payment prevents expiration", async () => {
    const { stripe, calls } = fixture({ sessions: [{ id: "cs_old", mode: "subscription",
      client_reference_id: "user", metadata: { planId: "starter" } }] });
    stripe.checkout.sessions.expire = async () => { throw new Error("already completed"); };
    await assert.rejects(subscriptionCheckout(stripe, options), /already completed/);
    assert.equal(calls.some(c => c.action === "checkout"), false);
  });
  it("takes the new price over stale subscription metadata after a portal upgrade", () => {
    const upgraded = { ...subscription, items: { data: [{ price }] } };
    assert.equal(subscriptionPlanFromPrice(upgraded as any), "premium");
    const spoofed = { ...subscription, metadata: { planId: "premium" },
      items: { data: [{ price: { ...price, id: "price_unknown", unit_amount: 1 } }] } };
    assert.throws(() => subscriptionPlanFromPrice(spoofed as any), BillingError);
  });
  it("recovers a missing customer link from the stored subscription and rejects account mismatches", async () => {
    const { stripe } = fixture();
    assert.equal(await customerForProfile(stripe, { stripeSubscriptionId: "sub_existing" }, "user"), "cus_owner");
    await assert.rejects(customerForProfile(stripe, { stripeSubscriptionId: "sub_existing" }, "another-user"), BillingError);
    await assert.rejects(customerForProfile(stripe, { stripeSubscriptionId: "sub_existing", stripeCustomerId: "cus_wrong" }, "user"), BillingError);
  });
  it("never downgrades locally when Stripe cancellation fails or Stripe is unavailable", async () => {
    const { stripe } = fixture({ subscriptions: [subscription] });
    let updates = 0;
    const opts = { profile: { stripeCustomerId: "cus_owner" }, userId: "user", hasPaidPlan: true,
      applySubscription: async () => { updates++; }, clearSubscription: async () => { updates++; } };
    stripe.subscriptions.update = async () => { throw new Error("network failure"); };
    await assert.rejects(cancelStripeSubscription(stripe, opts), /network failure/);
    await assert.rejects(cancelStripeSubscription(null, opts), BillingError);
    assert.equal(updates, 0);
  });
  it("stores Stripe's acknowledged cancellation and keeps local paid access until period end", async () => {
    const { stripe } = fixture({ subscriptions: [subscription] });
    let saved: any;
    const result = await cancelStripeSubscription(stripe, { profile: { stripeCustomerId: "cus_owner" },
      userId: "user", hasPaidPlan: true, applySubscription: async sub => { saved = sub; },
      clearSubscription: async () => { assert.fail("must not downgrade"); } });
    assert.equal(result.cancel_at_period_end, true);
    assert.equal(saved.id, "sub_existing");
    assert.equal(saved.status, "active");
    assert.equal(saved.cancel_at_period_end, true);
  });
  it("refuses to claim cancellation when a paid account has no recoverable Stripe link", async () => {
    await assert.rejects(cancelStripeSubscription(fixture().stripe, { profile: {}, userId: "user", hasPaidPlan: true,
      applySubscription: async () => assert.fail(), clearSubscription: async () => assert.fail() }), BillingError);
  });

  it("reconciles the current subscription and its billing IDs instead of trusting old checkout metadata", async () => {
    const { stripe } = fixture();
    const latest = { ...subscription, status: "canceled" };
    stripe.subscriptions.retrieve = async () => latest as any;
    let saved: any;
    await reconcileCheckoutSubscription(stripe, {
      subscription: { id: "sub_existing" }, customer: { id: "cus_owner" }, metadata: { planId: "premium" },
    } as any, "user", async sub => { saved = sub; });
    assert.equal(saved.id, "sub_existing");
    assert.equal(saved.customer, "cus_owner");
    assert.equal(saved.status, "canceled");
  });
  it("refuses to reconcile a subscription belonging to a different customer or account", async () => {
    const { stripe } = fixture();
    for (const [userId, customer] of [["another-user", "cus_owner"], ["user", "cus_wrong"]]) {
      await assert.rejects(reconcileCheckoutSubscription(stripe, {
        subscription: "sub_existing", customer,
      } as any, userId, async () => assert.fail("must not grant access")), BillingError);
    }
  });
  it("does not create a checkout if another payment completes between Stripe list calls", async () => {
    const { stripe, calls } = fixture();
    let lists = 0;
    stripe.subscriptions.list = (() => ({
      async *[Symbol.asyncIterator]() { if (++lists > 1) yield subscription; },
    })) as any;
    await assert.rejects(subscriptionCheckout(stripe, options), /just completed/);
    assert.equal(calls.some(c => c.action === "checkout"), false);
  });
});
