/** One-time repair for complimentary/legacy paid profiles. Dry-run unless --apply. */
import "dotenv/config";
import postgres from "postgres";
import Stripe from "stripe";

const apply = process.argv.includes("--apply");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const sql = postgres(process.env.DATABASE_URL!, { ssl: "require", max: 1 });

async function verifyNoPayments() {
  // This intentionally refuses accounts with any subscriptions, including historical
  // ones. Those need individual reconciliation, never a guessed customer match.
  const subscriptions = await stripe.subscriptions.list({ status: "all", limit: 1 });
  const sessions = await stripe.checkout.sessions.list({ status: "open", limit: 1 });
  if (subscriptions.data.length || sessions.data.length) {
    throw new Error("Stripe has subscriptions or open checkouts; individual reconciliation is required.");
  }
}

try {
  await verifyNoPayments();
  const customers: Stripe.Customer[] = [];
  for await (const customer of stripe.customers.list({ limit: 100 })) customers.push(customer);
  const profiles = await sql`
    SELECT id, email FROM profiles
    WHERE (subscription_plan <> 'free' OR subscription_status <> 'free')
      AND stripe_customer_id IS NULL AND stripe_subscription_id IS NULL`;
  for (const profile of profiles) {
    const matches = customers.filter(customer => customer.metadata.seekerId === profile.id);
    if (matches.length > 1) throw new Error(`Multiple customers for profile ${profile.id}; stopped.`);
  }
  console.log(`${apply ? "Repairing" : "Dry-run:"} ${profiles.length} unlinked paid profiles; plans will be preserved.`);
  if (apply) {
    for (const profile of profiles) {
      await sql.begin(async tx => {
        await tx`SELECT pg_advisory_xact_lock(hashtextextended(${`billing:${profile.id}`}, 0))`;
        const [current] = await tx`SELECT stripe_customer_id, stripe_subscription_id FROM profiles WHERE id = ${profile.id} FOR UPDATE`;
        if (!current || current.stripe_customer_id || current.stripe_subscription_id) return;
        await verifyNoPayments();
        const customer = customers.find(candidate => candidate.metadata.seekerId === profile.id)
          || await stripe.customers.create({ email: profile.email || undefined, metadata: { seekerId: profile.id } },
            { idempotencyKey: `hidi:customer:${profile.id}` });
        await tx`UPDATE profiles SET stripe_customer_id = ${customer.id}
          WHERE id = ${profile.id} AND stripe_customer_id IS NULL AND stripe_subscription_id IS NULL`;
        console.log(`Linked profile ${profile.id}; no subscription or charge created.`);
      });
    }
  }
} finally {
  await sql.end();
}
