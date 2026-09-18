import { and, desc, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "../../db/index";
import { jobDigestSends, jobOpportunities, profiles } from "../../db/schema";
import { compareJobsByMatch, dedupeJobsForFeed } from "../../lib/job-feed";
import {
  buildJobDigestHtml,
  buildJobDigestText,
  digestNeedsUpgrade,
  digestSubject,
  digestUnsubscribePath,
  isDigestEmailAddress,
  jobDigestIsDue,
  pickDigestJobs,
  planFromDigestUrl,
  type DigestJob,
  type DigestSeeker,
} from "../../lib/job-digest";
import { wrapHidiEmailHtml, publicAppOrigin, hidiEmailAnchor } from "../../lib/hidi-email";
import { SEEKER_PLANS, formatMonthlyPrice } from "../../config/pricing";
import {
  profileFromOnboarding,
  scoreJobForSeeker,
  seekerFeedFamilies,
  jobFitsSeekerAccount,
} from "./job-intelligence";
import { jobLaneSqlConditions } from "./job-lane-query";
import { normalizeTrack } from "../../lib/route";
import { findMasterCv } from "./cv/store";
import { mergeCvSkills } from "./cv/service";
import { getTokenBudgetForUser } from "./token-spend";
import { getReferralSummary } from "./referral";
import { dispatchTransactionalEmail } from "./email";
import { signJobDigestUnsubscribeToken } from "./job-digest-token";
import { resolveSeekerPlan } from "../../lib/subscription-plan";

const PREFETCH = 80;
const SEEKERS_PER_RUN = 400;

export type JobDigestRunResult = {
  considered: number;
  sent: number;
  skipped: number;
  failed: number;
};

export async function setJobDigestOptOut(uid: string, optOut: boolean) {
  const [row] = await db
    .update(profiles)
    .set({ jobDigestOptOut: optOut, updatedAt: new Date() })
    .where(eq(profiles.id, uid))
    .returning();
  return row || null;
}

async function listDueSeekers(limit: number) {
  const cutoff = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  return db
    .select()
    .from(profiles)
    .where(
      and(
        eq(profiles.accountType, "seeker"),
        eq(profiles.isFirstTimeOnboarding, false),
        eq(profiles.jobDigestOptOut, false),
        or(isNull(profiles.lastJobDigestAt), lt(profiles.lastJobDigestAt, cutoff))
      )
    )
    .orderBy(sql`${profiles.lastJobDigestAt} ASC NULLS FIRST`)
    .limit(limit);
}

async function alreadySentJobIds(seekerId: string): Promise<string[]> {
  const rows = await db
    .select({ jobId: jobDigestSends.jobId })
    .from(jobDigestSends)
    .where(eq(jobDigestSends.seekerId, seekerId));
  return rows.map((r) => r.jobId);
}

async function loadRankedJobsForSeeker(opts: {
  onboarding: Record<string, unknown>;
  uid: string;
}): Promise<DigestJob[]> {
  const master = await findMasterCv(opts.uid);
  const seekerProfile = mergeCvSkills(profileFromOnboarding(opts.onboarding), master);
  const families = seekerFeedFamilies(seekerProfile);
  const destination = String(seekerProfile.destinationCountry || "").trim();
  if (!destination) return [];
  if (!families.length && normalizeTrack(seekerProfile.industryTrack) !== "other") return [];
  const [destinationRows, openRemoteRows] = await Promise.all([
    db
      .select()
      .from(jobOpportunities)
      .where(jobLaneSqlConditions({ families, destination, lane: "destination" }))
      .orderBy(desc(jobOpportunities.postedAt), desc(jobOpportunities.createdAt))
      .limit(PREFETCH),
    db
      .select()
      .from(jobOpportunities)
      .where(jobLaneSqlConditions({ families, destination, lane: "open_remote" }))
      .orderBy(desc(jobOpportunities.postedAt), desc(jobOpportunities.createdAt))
      .limit(PREFETCH),
  ]);
  const seen = new Set<string>();
  const rows: typeof destinationRows = [];
  for (const row of [...destinationRows, ...openRemoteRows]) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    rows.push(row);
  }

  const filtered = rows.filter((job) => jobFitsSeekerAccount(job, seekerProfile, families));

  const scored = filtered.map((job) => {
    const report = scoreJobForSeeker(seekerProfile, job);
    return {
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      remote: job.remoteFlag,
      matchScore: report.matchScore,
      description: job.description,
    };
  });
  scored.sort(compareJobsByMatch);
  return dedupeJobsForFeed(scored);
}

async function recordDigestSend(seekerId: string, jobIds: string[]) {
  if (jobIds.length) {
    await db
      .insert(jobDigestSends)
      .values(jobIds.map((jobId) => ({ seekerId, jobId })))
      .onConflictDoNothing();
  }
  await db
    .update(profiles)
    .set({ lastJobDigestAt: new Date(), updatedAt: new Date() })
    .where(eq(profiles.id, seekerId));
}

export async function sendJobDigestForSeeker(profile: typeof profiles.$inferSelect): Promise<"sent" | "skipped" | "failed"> {
  if (!isDigestEmailAddress(profile.email)) return "skipped";
  if (profile.jobDigestOptOut) return "skipped";
  if (!jobDigestIsDue(profile.lastJobDigestAt)) return "skipped";

  const onboarding = (profile.onboardingData || {}) as Record<string, unknown>;
  const [ranked, sentIds, budget, referral] = await Promise.all([
    loadRankedJobsForSeeker({ onboarding, uid: profile.id }),
    alreadySentJobIds(profile.id),
    getTokenBudgetForUser(profile.id),
    getReferralSummary(profile.id).catch(() => null),
  ]);
  const jobs = pickDigestJobs(ranked, sentIds);
  if (jobs.length === 0) return "skipped";

  const seeker: DigestSeeker = {
    fullName: profile.fullName,
    origin: String(onboarding.origin_country || onboarding.originCountry || ""),
    destination: String(onboarding.destination_country || onboarding.destinationCountry || ""),
    targetRole: String(onboarding.target_role || onboarding.targetRole || onboarding.currentRole || ""),
    planId: resolveSeekerPlan(profile),
    spendableTokens: budget.unlimited ? 10_000 : budget.spendable,
    inviteJoinUrl: referral?.join_url || null,
  };

  const origin = publicAppOrigin();
  const unsubToken = signJobDigestUnsubscribeToken(profile.id);
  const unsubscribeUrl = `${origin.replace(/\/$/, "")}${digestUnsubscribePath(unsubToken)}`;
  const needsUpgrade = digestNeedsUpgrade(seeker);
  const subject = digestSubject(jobs, seeker);
  const text = buildJobDigestText({ jobs, seeker, origin, unsubscribeUrl });
  const html = wrapHidiEmailHtml({
    innerHtml: buildJobDigestHtml({ jobs, seeker, origin }),
    cta: needsUpgrade
      ? {
          href: planFromDigestUrl(origin),
          label: seeker.planId === "free" ? `Start Starter to apply — ${formatMonthlyPrice(SEEKER_PLANS.starter.priceCents)}` : "Upgrade to keep applying",
        }
      : { href: `${origin.replace(/\/$/, "")}/dashboard/opportunities?from=digest`, label: "Open your job board" },
    footerHtml: `You get this at most once every 3 days because you have a HIDI corridor. ${hidiEmailAnchor(
      unsubscribeUrl,
      "Unsubscribe from job emails",
      "color:#94a3b8;text-decoration:underline;"
    )}`,
  });

  const log = await dispatchTransactionalEmail({
    to: profile.email,
    fullName: profile.fullName,
    subject,
    body: text,
    html,
    type: "job_digest",
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });

  if (log.status === "failed") return "failed";
  await recordDigestSend(
    profile.id,
    jobs.map((j) => j.id)
  );
  return "sent";
}

export async function runJobDigestCampaign(opts?: { limit?: number }): Promise<JobDigestRunResult> {
  const seekers = await listDueSeekers(Math.min(200, Math.max(1, opts?.limit ?? SEEKERS_PER_RUN)));
  const result: JobDigestRunResult = { considered: seekers.length, sent: 0, skipped: 0, failed: 0 };
  for (const seeker of seekers) {
    try {
      const status = await sendJobDigestForSeeker(seeker);
      if (status === "sent") result.sent += 1;
      else if (status === "failed") result.failed += 1;
      else result.skipped += 1;
    } catch (err) {
      console.error("[DIGEST] seeker failed", seeker.id, err);
      result.failed += 1;
    }
  }
  return result;
}
