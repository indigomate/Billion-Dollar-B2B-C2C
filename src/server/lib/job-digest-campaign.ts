import { and, desc, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "../../db/index";
import { jobDigestSends, jobOpportunities, profiles } from "../../db/schema";
import { compareJobsByMatch, dedupeJobsForFeed } from "../../lib/job-feed";
import {
  JOB_DIGEST_INTERVAL_MS,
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
import { buildDigestEducationHtml, buildDigestEducationText } from "../../lib/corridor-education-mail";
import { educationIsDue } from "../../lib/corridor-education";
import { recordEducationSend, upsertCorridorEducationSeed } from "./education-store";
import {
  listDueEducationSeekers,
  loadEducationBrief,
  scrapeEducationChangeEvents,
  sendStandaloneEducation,
  type EducationRunResult,
} from "./education-campaign";

const PREFETCH = 80;
const SEEKERS_PER_RUN = 400;

export type JobDigestRunResult = {
  considered: number;
  sent: number;
  skipped: number;
  failed: number;
};

export type CorridorMailRunResult = {
  digest: JobDigestRunResult;
  education: EducationRunResult;
};

export async function setJobDigestOptOut(uid: string, optOut: boolean) {
  const [row] = await db
    .update(profiles)
    .set({ jobDigestOptOut: optOut, updatedAt: new Date() })
    .where(eq(profiles.id, uid))
    .returning();
  return row || null;
}

async function listDueDigestSeekers(limit: number) {
  const cutoff = new Date(Date.now() - JOB_DIGEST_INTERVAL_MS);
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

async function listDueMailSeekers(limit: number) {
  const [digestRows, educationRows] = await Promise.all([
    listDueDigestSeekers(limit),
    listDueEducationSeekers(limit),
  ]);
  const byId = new Map<string, typeof profiles.$inferSelect>();
  for (const row of [...digestRows, ...educationRows]) {
    if (!byId.has(row.id)) byId.set(row.id, row);
  }
  return [...byId.values()].slice(0, Math.min(200, Math.max(1, limit)));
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

type MailSendStatus = "skipped" | "failed" | "attached" | "standalone";

export async function sendCorridorMailForSeeker(profile: typeof profiles.$inferSelect): Promise<{
  digest: "sent" | "skipped" | "failed";
  education: MailSendStatus;
}> {
  if (!isDigestEmailAddress(profile.email)) {
    return { digest: "skipped", education: "skipped" };
  }

  const digestDue = !profile.jobDigestOptOut && jobDigestIsDue(profile.lastJobDigestAt);
  const educationDue = !profile.educationOptOut && educationIsDue(profile.lastEducationAt);
  if (!digestDue && !educationDue) {
    return { digest: "skipped", education: "skipped" };
  }

  const onboarding = (profile.onboardingData || {}) as Record<string, unknown>;
  const [ranked, sentIds, budget, referral, brief] = await Promise.all([
    digestDue ? loadRankedJobsForSeeker({ onboarding, uid: profile.id }) : Promise.resolve([] as DigestJob[]),
    digestDue ? alreadySentJobIds(profile.id) : Promise.resolve([] as string[]),
    getTokenBudgetForUser(profile.id),
    getReferralSummary(profile.id).catch(() => null),
    profile.educationOptOut ? Promise.resolve(null) : loadEducationBrief(profile),
  ]);
  const jobs = digestDue ? pickDigestJobs(ranked, sentIds) : [];

  if (digestDue && jobs.length > 0) {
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
    const attachEducation = Boolean(brief);
    const educationHtml = brief
      ? buildDigestEducationHtml({
          guide: brief.guide,
          module: brief.module,
          seeker: brief.seeker,
          origin,
        })
      : null;
    const educationText = brief
      ? buildDigestEducationText({
          guide: brief.guide,
          module: brief.module,
          seeker: brief.seeker,
          origin,
        })
      : null;
    const subject = digestSubject(jobs, seeker);
    const text = buildJobDigestText({ jobs, seeker, origin, unsubscribeUrl, educationText });
    const html = wrapHidiEmailHtml({
      innerHtml: buildJobDigestHtml({ jobs, seeker, origin, educationHtml }),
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

    if (log.status === "failed") return { digest: "failed", education: attachEducation ? "failed" : "skipped" };
    await recordDigestSend(
      profile.id,
      jobs.map((j) => j.id)
    );
    if (brief) {
      await recordEducationSend(profile.id, brief.unread ? brief.module.id : null);
    }
    return { digest: "sent", education: attachEducation ? "attached" : "skipped" };
  }

  if (brief && brief.module.series === "welcome" && brief.unread && educationDue) {
    const status = await sendStandaloneEducation(profile, brief);
    return { digest: "skipped", education: status === "sent" ? "standalone" : status };
  }

  return { digest: "skipped", education: "skipped" };
}

export async function sendJobDigestForSeeker(
  profile: typeof profiles.$inferSelect
): Promise<"sent" | "skipped" | "failed"> {
  const result = await sendCorridorMailForSeeker(profile);
  if (result.digest === "failed") return "failed";
  if (result.digest === "sent") return "sent";
  return "skipped";
}

export async function runJobDigestCampaign(opts?: { limit?: number }): Promise<CorridorMailRunResult> {
  try {
    await upsertCorridorEducationSeed();
  } catch (err) {
    console.error("[EDUCATION] seed upsert failed", err);
  }
  try {
    await scrapeEducationChangeEvents();
  } catch (err) {
    console.error("[EDUCATION] change scan failed", err);
  }

  const seekers = await listDueMailSeekers(opts?.limit ?? SEEKERS_PER_RUN);
  const digest: JobDigestRunResult = { considered: 0, sent: 0, skipped: 0, failed: 0 };
  const education: EducationRunResult = {
    considered: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
    attached: 0,
    standalone: 0,
  };

  for (const seeker of seekers) {
    const digestDue = !seeker.jobDigestOptOut && jobDigestIsDue(seeker.lastJobDigestAt);
    const educationDue = !seeker.educationOptOut && educationIsDue(seeker.lastEducationAt);
    if (digestDue) digest.considered += 1;
    if (educationDue || digestDue) education.considered += 1;
    try {
      const status = await sendCorridorMailForSeeker(seeker);
      if (status.digest === "sent") digest.sent += 1;
      else if (status.digest === "failed") digest.failed += 1;
      else if (digestDue) digest.skipped += 1;

      switch (status.education) {
        case "attached":
          education.sent += 1;
          education.attached += 1;
          break;
        case "standalone":
          education.sent += 1;
          education.standalone += 1;
          break;
        case "failed":
          education.failed += 1;
          break;
        case "skipped":
          education.skipped += 1;
          break;
        default: {
          const exhaustive: never = status.education;
          void exhaustive;
        }
      }
    } catch (err) {
      console.error("[DIGEST] seeker failed", seeker.id, err);
      if (digestDue) digest.failed += 1;
      education.failed += 1;
    }
  }
  return { digest, education };
}
