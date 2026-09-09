/**
 * Create or reuse Stripe Products + monthly Prices for HIDI subscription tiers.
 * Price IDs are printed for STRIPE_PRICE_* env vars — never commit live secrets.
 *
 *   STRIPE_SECRET_KEY=sk_test_... npx tsx scripts/sync-stripe-catalog.ts
 */
import Stripe from "stripe";
import { getPaidPlan } from "../src/config/pricing";
import type { SubscriptionPlanId } from "../src/config/pricing";

const PAID_PLANS: Exclude<SubscriptionPlanId, "free">[] = [
  "starter",
  "pro",
  "premium",
  "legal_solo",
  "legal_featured",
];

async function main() {
  const key = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key || key === "dummy_key") {
    throw new Error("STRIPE_SECRET_KEY is required");
  }
  const stripe = new Stripe(key);
  const envLines: string[] = [];

  for (const planId of PAID_PLANS) {
    const plan = getPaidPlan(planId);
    const products = await stripe.products.search({
      query: `name~"${plan.stripeProductName}"`,
      limit: 1,
    });
    let product = products.data[0];
    if (!product) {
      product = await stripe.products.create({
        name: plan.stripeProductName,
        metadata: { hidi_plan_id: plan.id },
      });
      console.log(`Created product ${product.id} (${plan.stripeProductName})`);
    } else {
      console.log(`Reusing product ${product.id} (${plan.stripeProductName})`);
    }

    const prices = await stripe.prices.list({ product: product.id, active: true, limit: 20 });
    const match = prices.data.find(
      (p) =>
        p.unit_amount === plan.priceCents &&
        p.currency === "usd" &&
        p.recurring?.interval === "month"
    );
    const price =
      match ||
      (await stripe.prices.create({
        product: product.id,
        currency: "usd",
        unit_amount: plan.priceCents,
        recurring: { interval: "month" },
        nickname: plan.stripeProductName,
        metadata: { hidi_plan_id: plan.id },
      }));

    if (!match) console.log(`Created price ${price.id} for ${plan.stripeProductName}`);
    else console.log(`Reusing price ${price.id} for ${plan.stripeProductName}`);

    if (plan.stripePriceEnvKey) {
      envLines.push(`${plan.stripePriceEnvKey}=${price.id}`);
    }
  }

  console.log("\nAdd these to your environment (do not hardcode in source):\n");
  console.log(envLines.join("\n"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
