# Stripe billing deployment checks

The billing fixes are application changes. They do not alter existing live subscriptions or Stripe event destinations when built or tested.

## Required production settings

- `NODE_ENV=production`
- `ALLOW_SANDBOX_CHECKOUT=false`
- `STRIPE_SECRET_KEY`: the server-side live secret key
- `STRIPE_WEBHOOK_SECRET`: the signing secret for the deployed event destination
- `APP_URL=https://hidijobs.com`
- `STRIPE_PRICE_SEEKER_STARTER`, `STRIPE_PRICE_SEEKER_PRO`, `STRIPE_PRICE_SEEKER_PREMIUM`, `STRIPE_PRICE_LEGAL_SOLO`, `STRIPE_PRICE_LEGAL_FEATURED`: active monthly USD prices matching `src/config/pricing.ts`

Subscription checkout now rejects missing or mismatched catalog prices instead of creating an inline fallback price. Incoming price IDs and non-USD currency overrides are rejected.

## Stripe event destination

The API handles `/api/billing/stripe-webhook` (and existing aliases). Verify the deployed destination points to the correct API and signs with the configured secret. Required events:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded` when delayed payment methods are enabled
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`

No new database migration is required. Receipts use the existing `processed_webhook_events` table and commit in the same transaction as fulfillment. Failed transactions return HTTP 500 and remain retryable. Browser confirmation and webhooks share a checkout receipt.

## Plan changes and cancellation

A new subscriber has a durable Stripe customer link before checkout begins. Pending checkouts are reused or expired under a per-account database lock.

An existing subscriber is sent to Stripe's subscription-update confirmation flow. The application creates a scoped portal configuration for the current and target prices with immediate invoicing of prorations, preserving the billing cycle. The server key must permit Billing Portal configuration and session creation. No upgrade charge is submitted by the local tests.

Cancellation updates the Stripe subscription first, then synchronizes local state. Unavailable Stripe access, unresolved billing links, or multiple nonterminal subscriptions produce an error rather than falsely confirming cancellation.

## Verification before rollout

Run `npm run typecheck`, `npm run test:unit`, and `npm run build`.

In a separate Stripe test environment, verify first purchase, failed purchase, authenticated payment, upgrade, repeat checkout clicks, delayed payment completion, and end-of-period cancellation. Confirm that both the success redirect and webhook arriving for the same session grant benefits only once. Check that a failed database update is retried successfully.

After deployment, inspect live event delivery results and confirm a successful payment's customer ID, subscription ID, plan, and period are linked to the correct account.

Historical failed receipts and duplicate subscriptions created before this fix require account-specific review. Do not automatically delete receipts, cancel subscriptions, or refund charges: reconcile Stripe and application state first. Old subscriptions may belong to separate Stripe customer records, so checking only the currently linked customer is insufficient for a historical audit.

For legacy or complimentary paid profiles with neither billing ID, run `npx tsx scripts/repair-unlinked-billing.ts` to audit, then add `--apply` to link customers. This narrowly scoped repair refuses to run if Stripe has any subscriptions (including historical ones) or open checkouts. It matches only exact user-ID metadata, stops on ambiguous customers, and uses the same account lock and customer idempotency key as checkout. It preserves plan access and creates no subscriptions or charges. Accounts with payment history require individual review instead.
