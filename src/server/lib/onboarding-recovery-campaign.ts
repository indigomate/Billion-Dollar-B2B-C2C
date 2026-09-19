import { and, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db/index";
import { profiles } from "../../db/schema";
import { isDigestEmailAddress } from "../../lib/job-digest";
import { publicAppOrigin } from "../../lib/hidi-email";
import {
  onboardingRecoveryHtml,
  onboardingRecoverySubject,
  onboardingRecoveryText,
  profileNeedsCorridorRecovery,
} from "../../lib/onboarding-recovery";
import { dispatchTransactionalEmail } from "./email";

export const ONBOARDING_RECOVERY_PER_RUN = 400;

export type OnboardingRecoveryRunResult = {
  considered: number;
  sent: number;
  skipped: number;
  failed: number;
  dryRun: boolean;
  emails: string[];
};

export async function listIncompleteCorridorSeekers(limit: number) {
  return db
    .select()
    .from(profiles)
    .where(
      and(
        eq(profiles.accountType, "seeker"),
        isNull(profiles.onboardingRecoverySentAt),
        or(
          eq(profiles.isFirstTimeOnboarding, true),
          sql`coalesce(${profiles.onboardingData}->>'destination_country', ${profiles.onboardingData}->>'destinationCountry', ${profiles.onboardingData}->>'destination', '') = ''`
        )
      )
    )
    .orderBy(sql`${profiles.createdAt} ASC NULLS FIRST`)
    .limit(limit);
}

async function markRecoverySent(uid: string): Promise<void> {
  await db
    .update(profiles)
    .set({ onboardingRecoverySentAt: new Date(), updatedAt: new Date() })
    .where(eq(profiles.id, uid));
}

export async function runOnboardingRecoveryCampaign(opts?: {
  limit?: number;
  dryRun?: boolean;
}): Promise<OnboardingRecoveryRunResult> {
  const limit = Math.min(
    1000,
    Math.max(1, opts?.limit ?? ONBOARDING_RECOVERY_PER_RUN)
  );
  const dryRun = Boolean(opts?.dryRun);
  const origin = publicAppOrigin();
  const rows = await listIncompleteCorridorSeekers(limit);
  const result: OnboardingRecoveryRunResult = {
    considered: rows.length,
    sent: 0,
    skipped: 0,
    failed: 0,
    dryRun,
    emails: [],
  };

  for (const row of rows) {
    if (
      !profileNeedsCorridorRecovery({
        email: row.email,
        accountType: row.accountType,
        isFirstTimeOnboarding: row.isFirstTimeOnboarding,
        onboardingData: row.onboardingData,
      })
    ) {
      result.skipped += 1;
      continue;
    }
    if (!isDigestEmailAddress(row.email)) {
      result.skipped += 1;
      continue;
    }
    result.emails.push(row.email);
    if (dryRun) {
      result.skipped += 1;
      continue;
    }
    const log = await dispatchTransactionalEmail({
      to: row.email,
      fullName: row.fullName,
      subject: onboardingRecoverySubject(),
      body: onboardingRecoveryText({
        fullName: row.fullName,
        email: row.email,
        origin,
      }),
      html: onboardingRecoveryHtml({
        fullName: row.fullName,
        email: row.email,
        origin,
      }),
      type: "onboarding_recovery",
    });
    if (log.status === "delivered") {
      await markRecoverySent(row.id);
      result.sent += 1;
    } else {
      result.failed += 1;
    }
  }

  return result;
}
