import crypto from "crypto";
import { and, count, eq, gte, isNull } from "drizzle-orm";
import { db } from "../../db/index";
import { profiles, seekerReferrals } from "../../db/schema";
import { publicAppOrigin } from "../../lib/hidi-email";
import {
  REFERRAL_MONTHLY_CAP,
  REFERRAL_REWARD_TOKENS,
  joinPath,
  joinUrl,
  normalizeReferralCode,
  referralCreditDecision,
  utcMonthStart,
} from "../../lib/referral";
import { seekerRouteFromOnboarding } from "../../lib/route";
import { addWalletLedgerEntry } from "./data-plane";

function mintReferralCode(fullName: string): string {
  const prefix = normalizeReferralCode(fullName).slice(0, 4) || "hidi";
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.randomBytes(6);
  let suffix = "";
  for (const b of bytes) suffix += alphabet[b % alphabet.length];
  return (prefix + suffix).slice(0, 12);
}

export async function getOrCreateReferralCode(userId: string): Promise<string> {
  const [existing] = await db.select().from(profiles).where(eq(profiles.id, userId)).limit(1);
  const already = normalizeReferralCode(existing?.referralCode);
  if (already) return already;

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = mintReferralCode(existing?.fullName || "hidi");
    try {
      const [updated] = await db
        .update(profiles)
        .set({ referralCode: code, updatedAt: new Date() })
        .where(and(eq(profiles.id, userId), isNull(profiles.referralCode)))
        .returning({ referralCode: profiles.referralCode });
      const saved = normalizeReferralCode(updated?.referralCode);
      if (saved) return saved;
    } catch {
      /* unique collision — retry */
    }
    const [fresh] = await db.select().from(profiles).where(eq(profiles.id, userId)).limit(1);
    const won = normalizeReferralCode(fresh?.referralCode);
    if (won) return won;
  }

  throw new Error("Could not allocate a referral code");
}

export async function attachReferralCode(refereeId: string, rawCode: string | null | undefined) {
  const code = normalizeReferralCode(rawCode);
  if (!code) return { attached: false as const, reason: "missing" as const };

  const [referee] = await db.select().from(profiles).where(eq(profiles.id, refereeId)).limit(1);
  if (!referee) return { attached: false as const, reason: "missing_profile" as const };
  if (referee.referredByUserId) return { attached: false as const, reason: "already" as const };

  const [referrer] = await db.select().from(profiles).where(eq(profiles.referralCode, code)).limit(1);
  if (!referrer) return { attached: false as const, reason: "unknown_code" as const };
  if (referrer.id === refereeId) return { attached: false as const, reason: "self" as const };

  await db
    .update(profiles)
    .set({ referredByUserId: referrer.id, updatedAt: new Date() })
    .where(and(eq(profiles.id, refereeId), isNull(profiles.referredByUserId)));

  return { attached: true as const, referrerId: referrer.id };
}

async function creditedReferralsThisMonth(referrerId: string, now = new Date()): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(seekerReferrals)
    .where(
      and(
        eq(seekerReferrals.referrerId, referrerId),
        eq(seekerReferrals.referrerCredited, true),
        gte(seekerReferrals.creditedAt, utcMonthStart(now))
      )
    );
  return Number(row?.n || 0);
}

export async function creditReferralOnPaidPlan(opts: {
  userId: string;
  planId: string;
}) {
  const [referee] = await db.select().from(profiles).where(eq(profiles.id, opts.userId)).limit(1);
  if (!referee?.referredByUserId) return { decision: "skip" as const };

  const [already] = await db
    .select()
    .from(seekerReferrals)
    .where(eq(seekerReferrals.refereeId, opts.userId))
    .limit(1);
  if (already) return { decision: "skip" as const };

  const [referrer] = await db.select().from(profiles).where(eq(profiles.id, referee.referredByUserId)).limit(1);
  if (!referrer) return { decision: "skip" as const };

  const creditedThisMonth = await creditedReferralsThisMonth(referrer.id);
  const legalReferrer = referrer.accountType === "legal_partner";
  const decision = legalReferrer
    ? "credit_referee_only"
    : referralCreditDecision({ alreadyCredited: false, creditedThisMonth });

  const creditReferrer = decision === "credit_both";
  const [row] = await db
    .insert(seekerReferrals)
    .values({
      referrerId: referrer.id,
      refereeId: referee.id,
      planId: opts.planId,
      referrerCredited: creditReferrer,
      refereeCredited: true,
    })
    .onConflictDoNothing()
    .returning();
  if (!row) return { decision: "skip" as const };

  await addWalletLedgerEntry({
    seekerId: referee.id,
    entryType: "credit",
    amountCents: REFERRAL_REWARD_TOKENS,
    ledgerUnit: "tokens",
    description: `Corridor invite bonus · ${REFERRAL_REWARD_TOKENS} tokens for starting ${opts.planId}`,
    referenceType: "referral_bonus",
    referenceId: `referral:${row.id}:referee`,
  });

  if (creditReferrer) {
    await addWalletLedgerEntry({
      seekerId: referrer.id,
      entryType: "credit",
      amountCents: REFERRAL_REWARD_TOKENS,
      ledgerUnit: "tokens",
      description: `Corridor invite bonus · ${REFERRAL_REWARD_TOKENS} tokens when a referred seeker started ${opts.planId}`,
      referenceType: "referral_bonus",
      referenceId: `referral:${row.id}:referrer`,
    });
  }

  return { decision, referralId: row.id };
}

export async function getReferralSummary(userId: string) {
  const [profile] = await db.select().from(profiles).where(eq(profiles.id, userId)).limit(1);
  if (!profile) return null;
  const code = await getOrCreateReferralCode(userId);
  const route = seekerRouteFromOnboarding(profile.onboardingData);
  const creditedThisMonth = await creditedReferralsThisMonth(profile.id);
  const originHost = publicAppOrigin();
  const path = joinPath({
    origin: route.origin,
    destination: route.destination,
    track: route.track,
    referralCode: code,
  });
  return {
    code,
    join_path: path,
    join_url: joinUrl(
      {
        origin: route.origin,
        destination: route.destination,
        track: route.track,
        referralCode: code,
      },
      originHost
    ),
    origin: route.origin || "",
    destination: route.destination || "",
    track: route.track || "",
    reward_tokens: REFERRAL_REWARD_TOKENS,
    monthly_cap: REFERRAL_MONTHLY_CAP,
    credited_this_month: creditedThisMonth,
    remaining_this_month: Math.max(0, REFERRAL_MONTHLY_CAP - creditedThisMonth),
    referred_by_attached: Boolean(profile.referredByUserId),
  };
}
