import pricingTokens from "../../pricing_tokens.json";
import Stripe from "stripe";
import { grantBlueprintEntitlement, setSubscriptionStatus } from "../../lib/firebaseAdmin";
import {
  addWalletLedgerEntry,
  createEngagement,
  createConsultationEngagementWithEscrow,
  getProfileById,
} from "./data-plane";
import {
  CATALOG_ITEMS,
  SEEKER_PLANS,
  formatMonthlyPrice,
  isSeekerPlanId,
  type CatalogItemId,
  type SubscriptionPlanId,
} from "../../config/pricing";
import { legacyStatusForPlan, parseCheckoutPlanId, resolveSeekerPlan } from "../../lib/subscription-plan";
import { isPaidSeekerPlanId } from "../../lib/referral";
import {
  findProfileByStripeCustomer,
  findProfileByStripeSubscription,
  incrementUsage,
  quoteForUser,
  resetTokensUsedForCurrentPeriod,
  resetUsageForNewPeriod,
} from "./subscription-usage";
import { creditReferralOnPaidPlan } from "./referral";
import {
  subscriptionPeriodBounds,
  getStripe,
} from "./stripe";
import { processBillingOnce, withBillingLock } from "./billing-transaction";
import { checkoutIsPaid, reconcileCheckoutSubscription, subscriptionPlanFromPrice } from "./stripe-subscriptions";

export const WALLET_TOPUP_PACKS: Record<string, { cents: number; tokens: number; label: string }> =
  Object.fromEntries(
    Object.entries(pricingTokens.token_packs).map(([id, pack]) => [
      id,
      {
        cents: pack.priceCents,
        tokens: pack.tokens,
        label: `${pack.name} · ${pack.tokens.toLocaleString()} tokens`,
      },
    ])
  );

export async function applySubscriptionPlan(opts: {
  userId: string;
  planId: SubscriptionPlanId;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string | null;
  periodStart?: Date | null;
  periodEnd?: Date | null;
  cancelAtPeriodEnd?: boolean;
}) {
  const existing = await getProfileById(opts.userId);
  const prevPlan = resolveSeekerPlan(existing);
  await setSubscriptionStatus(opts.userId, legacyStatusForPlan(opts.planId), {
    stripeCustomerId: opts.stripeCustomerId,
    stripeSubscriptionId: opts.stripeSubscriptionId,
    subscriptionPeriodStart: opts.periodStart,
    subscriptionPeriodEnd: opts.periodEnd,
    subscriptionPlan: opts.planId,
    cancelAtPeriodEnd: opts.cancelAtPeriodEnd,
  });

  const nextPlan = opts.planId === "free" || isSeekerPlanId(opts.planId) ? opts.planId : prevPlan;
  if (
    isSeekerPlanId(nextPlan) &&
    SEEKER_PLANS[nextPlan].includedTokens > SEEKER_PLANS[prevPlan].includedTokens
  ) {
    await resetTokensUsedForCurrentPeriod(opts.userId);
  }

  if (!isPaidSeekerPlanId(prevPlan) && isPaidSeekerPlanId(opts.planId)) {
    try {
      await creditReferralOnPaidPlan({ userId: opts.userId, planId: opts.planId });
    } catch (err) {
      console.error("[REFERRAL] credit on paid plan failed", opts.userId, err);
    }
  }
}

export async function applyStripeCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (!checkoutIsPaid(session)) return;
  const userId = session.metadata?.seekerId || session.client_reference_id;
  if (!userId) throw new Error("Stripe checkout is missing its account reference");
  await withBillingLock(userId, async () => {
    await processBillingOnce(`stripe:checkout:${session.id}`, "checkout.fulfilled", () => fulfillStripeCheckout(session));
  });
}

async function fulfillStripeCheckout(session: Stripe.Checkout.Session) {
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

  const isSubscription =
    session.mode === "subscription" ||
    meta.productType === "plus" ||
    meta.productType === "subscription" ||
    Boolean(parseCheckoutPlanId(meta.planId));

  if (isSubscription && meta.productType !== "insider_session" && meta.productType !== "blueprint") {
    const stripe = await getStripe();
    if (!stripe) throw new Error("Stripe not configured");
    // Read current state so old success URLs cannot restore an expired plan.
    await reconcileCheckoutSubscription(stripe, session, seekerId, applySubscriptionUpdated);
    return;
  }

  if (meta.productType === "consultation_booking") {
    if (!meta.earnerId) throw new Error("Consultation is missing its earner");
    await createConsultationEngagementWithEscrow({
      seekerId, earnerId: meta.earnerId, blueprintId: meta.blueprintId || undefined,
      bookingType: meta.bookingType || "1-on-1 consultation",
      amountCents: Number(session.amount_total || 0),
    });
    return;
  }

  if (meta.blueprintId === "insider_session" || meta.productType === "insider_session") {
    const charged = Number(session.amount_total || 0) / 100;
    const sale = await grantBlueprintEntitlement({
      seekerId,
      earnerId: meta.earnerId || "marketplace",
      blueprintId: "insider_session",
      blueprintTitle: CATALOG_ITEMS.insider_session.name,
      amount: charged,
      provider: "stripe",
      providerTransactionId: session.id,
    });
    await incrementUsage(seekerId, "insider_session");
    if (meta.engagementId) {
      const { activateInsiderEngagement } = await import("./data-plane");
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
    blueprintTitle: meta.blueprintTitle || CATALOG_ITEMS.blueprint.name,
    amount: Number(session.amount_total || 0) / 100,
    provider: "stripe",
    providerTransactionId: session.id,
  });
  if (meta.productType === "blueprint") {
    await incrementUsage(seekerId, "blueprint");
  }
}

export async function applySubscriptionUpdated(sub: Stripe.Subscription) {
  const seekerId =
    sub.metadata?.seekerId ||
    (await resolveUserIdFromSubscription(sub));
  if (!seekerId) return;

  const profile = await getProfileById(seekerId);
  if (profile?.stripeSubscriptionId && profile.stripeSubscriptionId !== sub.id) {
    // A late event from an older subscription must not replace the current plan.
    const stripe = await getStripe();
    if (!stripe) throw new Error("Stripe not configured");
    const current = await stripe.subscriptions.retrieve(profile.stripeSubscriptionId);
    if (current.status !== "canceled" && current.status !== "incomplete_expired") return;
  }

  const bounds = subscriptionPeriodBounds(sub);

  const active = sub.status === "active" || sub.status === "trialing";
  const cancelAtPeriodEnd = Boolean(sub.cancel_at_period_end);

  if (!active) {
    await applySubscriptionPlan({
      userId: seekerId,
      planId: "free",
      stripeCustomerId: typeof sub.customer === "string" ? sub.customer : undefined,
      stripeSubscriptionId: sub.id,
      periodStart: bounds.start,
      periodEnd: bounds.end,
      cancelAtPeriodEnd: false,
    });
    return;
  }

  // Cancel-at-period-end keeps the current plan and already-redeemed usage.
  const planId = subscriptionPlanFromPrice(sub);
  await applySubscriptionPlan({
    userId: seekerId,
    planId,
    stripeCustomerId: typeof sub.customer === "string" ? sub.customer : undefined,
    stripeSubscriptionId: sub.id,
    periodStart: bounds.start,
    periodEnd: bounds.end,
    cancelAtPeriodEnd,
  });
}

export async function applySubscriptionDeleted(sub: Stripe.Subscription) {
  const seekerId = sub.metadata?.seekerId || (await resolveUserIdFromSubscription(sub));
  if (!seekerId) return;
  const profile = await getProfileById(seekerId);
  if (profile?.stripeSubscriptionId && profile.stripeSubscriptionId !== sub.id) return;
  await applySubscriptionPlan({
    userId: seekerId,
    planId: "free",
    stripeCustomerId: typeof sub.customer === "string" ? sub.customer : undefined,
    stripeSubscriptionId: null,
    periodStart: null,
    periodEnd: null,
    cancelAtPeriodEnd: false,
  });
}

function invoiceSubscriptionId(invoice: Stripe.Invoice): string {
  const raw = invoice as Stripe.Invoice & {
    subscription?: string | Stripe.Subscription | null;
    parent?: { subscription_details?: { subscription?: string | Stripe.Subscription | null } };
  };
  if (typeof raw.subscription === "string") return raw.subscription;
  if (raw.subscription && typeof raw.subscription === "object" && "id" in raw.subscription) {
    return raw.subscription.id;
  }
  const parentSub = raw.parent?.subscription_details?.subscription;
  if (typeof parentSub === "string") return parentSub;
  if (parentSub && typeof parentSub === "object" && "id" in parentSub) return parentSub.id;
  return "";
}

function invoicePeriod(invoice: Stripe.Invoice): { start: Date; end: Date } {
  const raw = invoice as Stripe.Invoice & { period_start?: number; period_end?: number };
  const line = invoice.lines?.data?.[0]?.period;
  const startUnix = line?.start || raw.period_start;
  const endUnix = line?.end || raw.period_end;
  return {
    start: startUnix ? new Date(startUnix * 1000) : new Date(),
    end: endUnix ? new Date(endUnix * 1000) : new Date(),
  };
}

export async function applyInvoicePaid(invoice: Stripe.Invoice) {
  const subscriptionId = invoiceSubscriptionId(invoice);
  if (!subscriptionId) return;
  const stripe = await getStripe();
  if (!stripe) throw new Error("Stripe not configured");
  const snapshot = await stripe.subscriptions.retrieve(subscriptionId);
  const userId = await resolveUserIdFromSubscription(snapshot);
  if (!userId) throw new Error("Invoice subscription has no linked account");

  await withBillingLock(userId, async () => {
    await processBillingOnce(`stripe:invoice:${invoice.id}`, "invoice.fulfilled", async () => {
      // Refresh within the lock: events can arrive before checkout or out of order.
      const sub = await stripe.subscriptions.retrieve(subscriptionId);
      await applySubscriptionUpdated(sub);
      const profile = await getProfileById(userId);
      if (profile?.stripeSubscriptionId !== sub.id) return;
      if (invoice.billing_reason !== "subscription_cycle") return;
      const { start: periodStart, end: periodEnd } = invoicePeriod(invoice);
      const current = subscriptionPeriodBounds(sub);
      if (current.start && periodStart < current.start) return;
      await resetUsageForNewPeriod({ userId, periodStart, periodEnd });
    });
  });
}

async function resolveUserIdFromSubscription(sub: Stripe.Subscription): Promise<string> {
  if (sub.metadata?.seekerId) return sub.metadata.seekerId;
  const bySub = await findProfileByStripeSubscription(sub.id);
  if (bySub) return bySub.id;
  const customerId = typeof sub.customer === "string" ? sub.customer : "";
  if (!customerId) return "";
  const byCustomer = await findProfileByStripeCustomer(customerId);
  return byCustomer?.id || "";
}

export async function redeemCatalogItem(opts: {
  userId: string;
  item: CatalogItemId;
  earnerId?: string;
  blueprintId?: string;
  blueprintTitle?: string;
  engagementId?: string;
  schedulingUrl?: string;
  contextBlueprintId?: string;
  provider?: "stripe" | "sandbox" | "allotment";
  providerTransactionId: string;
  forceChargeCents?: number;
}) {
  const quote = await quoteForUser(opts.userId, opts.item);
  const chargeCents = opts.forceChargeCents ?? quote.chargeCents;
  const payoutBasisDollars = quote.payoutBasisCents / 100;
  const chargedDollars = chargeCents / 100;

  if (opts.item === "blueprint") {
    const blueprintId = opts.blueprintId;
    if (!blueprintId) throw new Error("blueprintId required");
    await grantBlueprintEntitlement({
      seekerId: opts.userId,
      earnerId: opts.earnerId || "marketplace",
      blueprintId,
      blueprintTitle: opts.blueprintTitle || CATALOG_ITEMS.blueprint.name,
      amount: quote.coveredByAllotment ? payoutBasisDollars : chargedDollars,
      provider: quote.coveredByAllotment ? "allotment" : opts.provider || "stripe",
      providerTransactionId: opts.providerTransactionId,
    });
    await incrementUsage(opts.userId, "blueprint");
    return { quote, chargedDollars, coveredByAllotment: quote.coveredByAllotment };
  }

  await grantBlueprintEntitlement({
    seekerId: opts.userId,
    earnerId: opts.earnerId || "marketplace",
    blueprintId: "insider_session",
    blueprintTitle: CATALOG_ITEMS.insider_session.name,
    amount: quote.coveredByAllotment ? payoutBasisDollars : chargedDollars,
    provider: quote.coveredByAllotment ? "allotment" : opts.provider || "stripe",
    providerTransactionId: opts.providerTransactionId,
  });
  await incrementUsage(opts.userId, "insider_session");
  if (opts.engagementId) {
    const { activateInsiderEngagement } = await import("./data-plane");
    await activateInsiderEngagement({
      engagementId: opts.engagementId,
      saleId: undefined,
      seekerId: opts.userId,
    });
  } else if (opts.earnerId) {
    await createEngagement({
      seekerId: opts.userId,
      earnerId: opts.earnerId,
      blueprintId: opts.contextBlueprintId || undefined,
      bookingType: "Insider Session",
      milestoneStatus: "application_submitted",
      pipelineStage: "one_on_one_call",
      schedulingUrl: opts.schedulingUrl || "",
    });
  }
  return { quote, chargedDollars, coveredByAllotment: quote.coveredByAllotment };
}

export function proPriceLabel(): string {
  return formatMonthlyPrice(SEEKER_PLANS.pro.priceCents);
}

export async function assertUserExists(userId: string) {
  return getProfileById(userId);
}
