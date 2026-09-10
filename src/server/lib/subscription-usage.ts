import { and, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "../../db/index";
import { profiles, subscriptionUsage } from "../../db/schema";
import {
  CATALOG_ITEMS,
  quoteCatalogItem,
  type CatalogItemId,
  type CatalogQuote,
  type SeekerPlanId,
} from "../../config/pricing";
import { resolveSeekerPlan } from "../../lib/subscription-plan";
import { calendarMonthBounds } from "../../lib/earner-payouts";
async function getProfileById(id: string) {
  const rows = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
  return rows[0] || null;
}

export type UsageSnapshot = {
  planId: SeekerPlanId;
  periodStart: Date;
  periodEnd: Date;
  blueprintUnlocksUsed: number;
  insiderSessionsUsed: number;
  tokensUsed: number;
};

function periodFromProfile(profile: NonNullable<Awaited<ReturnType<typeof getProfileById>>>): {
  start: Date;
  end: Date;
} {
  if (profile.subscriptionPeriodStart && profile.subscriptionPeriodEnd) {
    return { start: profile.subscriptionPeriodStart, end: profile.subscriptionPeriodEnd };
  }
  return calendarMonthBounds(new Date());
}

export async function getOrCreateUsageRow(userId: string, periodStart: Date, periodEnd: Date) {
  const [existing] = await db
    .select()
    .from(subscriptionUsage)
    .where(and(eq(subscriptionUsage.userId, userId), eq(subscriptionUsage.periodStart, periodStart)))
    .limit(1);
  if (existing) return existing;

  try {
    const [created] = await db
      .insert(subscriptionUsage)
      .values({
        userId,
        periodStart,
        periodEnd,
        blueprintUnlocksUsed: 0,
        insiderSessionsUsed: 0,
        tokensUsed: 0,
      })
      .returning();
    return created;
  } catch {
    const [race] = await db
      .select()
      .from(subscriptionUsage)
      .where(and(eq(subscriptionUsage.userId, userId), eq(subscriptionUsage.periodStart, periodStart)))
      .limit(1);
    if (race) return race;
    throw new Error("Failed to create subscription usage row");
  }
}

export async function getUsageSnapshot(userId: string): Promise<UsageSnapshot> {
  const profile = await getProfileById(userId);
  const planId = resolveSeekerPlan(profile);
  const period = profile ? periodFromProfile(profile) : calendarMonthBounds(new Date());
  const row = await getOrCreateUsageRow(userId, period.start, period.end);
  return {
    planId,
    periodStart: row.periodStart,
    periodEnd: row.periodEnd,
    blueprintUnlocksUsed: row.blueprintUnlocksUsed,
    insiderSessionsUsed: row.insiderSessionsUsed,
    tokensUsed: row.tokensUsed ?? 0,
  };
}

export async function quoteForUser(userId: string, item: CatalogItemId): Promise<CatalogQuote> {
  const usage = await getUsageSnapshot(userId);
  const used = item === "blueprint" ? usage.blueprintUnlocksUsed : usage.insiderSessionsUsed;
  return quoteCatalogItem({ item, planId: usage.planId, usedThisPeriod: used });
}

export async function incrementUsage(userId: string, item: CatalogItemId): Promise<UsageSnapshot> {
  const usage = await getUsageSnapshot(userId);
  switch (item) {
    case "blueprint":
      await db
        .update(subscriptionUsage)
        .set({
          blueprintUnlocksUsed: sql`${subscriptionUsage.blueprintUnlocksUsed} + 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(subscriptionUsage.userId, userId),
            eq(subscriptionUsage.periodStart, usage.periodStart)
          )
        );
      break;
    case "insider_session":
      await db
        .update(subscriptionUsage)
        .set({
          insiderSessionsUsed: sql`${subscriptionUsage.insiderSessionsUsed} + 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(subscriptionUsage.userId, userId),
            eq(subscriptionUsage.periodStart, usage.periodStart)
          )
        );
      break;
    default: {
      const exhaustive: never = item;
      throw new Error(`Unhandled catalog item: ${exhaustive}`);
    }
  }
  return getUsageSnapshot(userId);
}

export async function incrementTokensUsed(userId: string, amount: number): Promise<UsageSnapshot> {
  const usage = await getUsageSnapshot(userId);
  if (amount <= 0) return usage;
  await db
    .update(subscriptionUsage)
    .set({
      tokensUsed: sql`${subscriptionUsage.tokensUsed} + ${amount}`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(subscriptionUsage.userId, userId),
        eq(subscriptionUsage.periodStart, usage.periodStart)
      )
    );
  return getUsageSnapshot(userId);
}

/** Upgrade to a larger grant: remaining included tokens jump to the new allotment. */
export async function resetTokensUsedForCurrentPeriod(userId: string): Promise<void> {
  const usage = await getUsageSnapshot(userId);
  await db
    .update(subscriptionUsage)
    .set({
      tokensUsed: 0,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(subscriptionUsage.userId, userId),
        eq(subscriptionUsage.periodStart, usage.periodStart)
      )
    );
}

/** invoice.paid: reset included allotment counters for the new billing period. */
export async function resetUsageForNewPeriod(opts: {
  userId: string;
  periodStart: Date;
  periodEnd: Date;
}): Promise<void> {
  await db
    .insert(subscriptionUsage)
    .values({
      userId: opts.userId,
      periodStart: opts.periodStart,
      periodEnd: opts.periodEnd,
      blueprintUnlocksUsed: 0,
      insiderSessionsUsed: 0,
      tokensUsed: 0,
    })
    .onConflictDoUpdate({
      target: [subscriptionUsage.userId, subscriptionUsage.periodStart],
      set: {
        periodEnd: opts.periodEnd,
        blueprintUnlocksUsed: 0,
        insiderSessionsUsed: 0,
        tokensUsed: 0,
        updatedAt: new Date(),
      },
    });

  await db
    .update(profiles)
    .set({
      subscriptionPeriodStart: opts.periodStart,
      subscriptionPeriodEnd: opts.periodEnd,
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, opts.userId));
}

export function catalogListPriceCents(item: CatalogItemId): number {
  return CATALOG_ITEMS[item].listPriceCents;
}

export async function findProfileByStripeCustomer(customerId: string) {
  const [row] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.stripeCustomerId, customerId))
    .limit(1);
  return row || null;
}

export async function findProfileByStripeSubscription(subscriptionId: string) {
  const [row] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.stripeSubscriptionId, subscriptionId))
    .limit(1);
  return row || null;
}

export async function listUsageInRange(userId: string, from: Date, to: Date) {
  return db
    .select()
    .from(subscriptionUsage)
    .where(
      and(
        eq(subscriptionUsage.userId, userId),
        gte(subscriptionUsage.periodStart, from),
        lt(subscriptionUsage.periodStart, to)
      )
    );
}
