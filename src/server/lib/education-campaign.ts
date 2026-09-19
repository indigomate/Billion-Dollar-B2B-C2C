import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { CORRIDOR_GUIDES } from "../../data/corridor-education";
import { db } from "../../db/index";
import { profiles } from "../../db/schema";
import {
  educationIsDue,
  educationSeekerFromOnboarding,
  educationUnsubscribePath,
  matchCorridorGuide,
  nextEducationModule,
  WELCOME_INTERVAL_MS,
  type CorridorGuide,
  type EducationModule,
} from "../../lib/corridor-education";
import {
  buildEducationEmailHtml,
  buildEducationEmailText,
  educationCtaHref,
  educationSubject,
  type EducationMailSeeker,
} from "../../lib/corridor-education-mail";
import { wrapHidiEmailHtml, publicAppOrigin, hidiEmailAnchor } from "../../lib/hidi-email";
import { resolveSeekerPlan } from "../../lib/subscription-plan";
import { isDigestEmailAddress } from "../../lib/job-digest";
import { dispatchTransactionalEmail } from "./email";
import { signJobDigestUnsubscribeToken } from "./job-digest-token";
import {
  alreadySentEducationModuleIds,
  recordEducationSend,
  setEducationOptOut,
} from "./education-store";

export { setEducationOptOut };

export const EDUCATION_SEEKERS_PER_RUN = 400;

export type EducationBrief = {
  guide: CorridorGuide;
  module: EducationModule;
  seeker: EducationMailSeeker;
  unread: boolean;
};

export type EducationRunResult = {
  considered: number;
  sent: number;
  skipped: number;
  failed: number;
  attached: number;
  standalone: number;
};

export async function listDueEducationSeekers(limit: number) {
  const cutoff = new Date(Date.now() - WELCOME_INTERVAL_MS);
  return db
    .select()
    .from(profiles)
    .where(
      and(
        eq(profiles.accountType, "seeker"),
        eq(profiles.isFirstTimeOnboarding, false),
        eq(profiles.educationOptOut, false),
        or(isNull(profiles.lastEducationAt), lt(profiles.lastEducationAt, cutoff))
      )
    )
    .orderBy(sql`${profiles.lastEducationAt} ASC NULLS FIRST`)
    .limit(limit);
}

export async function loadEducationBrief(
  profile: typeof profiles.$inferSelect
): Promise<EducationBrief | null> {
  if (profile.educationOptOut) return null;
  const planId = resolveSeekerPlan(profile);
  const onboarding = (profile.onboardingData || {}) as Record<string, unknown>;
  const seeker: EducationMailSeeker = {
    ...educationSeekerFromOnboarding(onboarding, planId),
    fullName: profile.fullName,
  };
  const guide = matchCorridorGuide(CORRIDOR_GUIDES, seeker);
  if (!guide) return null;
  const sentIds = await alreadySentEducationModuleIds(profile.id);
  const module = nextEducationModule(guide, sentIds, planId);
  if (!module) return null;
  return {
    guide,
    module,
    seeker,
    unread: !sentIds.includes(module.id),
  };
}

/** Next unread welcome module only — library rides the 3-day job digest. */
export async function loadStandaloneWelcome(
  profile: typeof profiles.$inferSelect
): Promise<EducationBrief | null> {
  if (profile.educationOptOut) return null;
  if (!educationIsDue(profile.lastEducationAt)) return null;
  const brief = await loadEducationBrief(profile);
  if (!brief || brief.module.series !== "welcome" || !brief.unread) return null;
  return brief;
}

export async function sendStandaloneEducation(
  profile: typeof profiles.$inferSelect,
  brief: EducationBrief
): Promise<"sent" | "failed"> {
  const origin = publicAppOrigin();
  const unsubToken = signJobDigestUnsubscribeToken(profile.id, undefined, "education");
  const unsubscribeUrl = `${origin.replace(/\/$/, "")}${educationUnsubscribePath(unsubToken)}`;
  const ctaHref = educationCtaHref(brief.module, origin);
  const subject = educationSubject(brief.guide, brief.module);
  const text = buildEducationEmailText({
    guide: brief.guide,
    module: brief.module,
    seeker: brief.seeker,
    origin,
    unsubscribeUrl,
  });
  const html = wrapHidiEmailHtml({
    innerHtml: buildEducationEmailHtml({
      guide: brief.guide,
      module: brief.module,
      seeker: brief.seeker,
      origin,
    }),
    cta: { href: ctaHref, label: brief.module.ctaLabel },
    footerHtml: `HIDI explains corridor process from public sources. It is not your immigration lawyer. ${hidiEmailAnchor(
      unsubscribeUrl,
      "Stop corridor briefs",
      "color:#94a3b8;text-decoration:underline;"
    )}`,
  });

  const log = await dispatchTransactionalEmail({
    to: profile.email,
    fullName: profile.fullName,
    subject,
    body: text,
    html,
    type: "education_brief",
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });
  if (log.status === "failed") return "failed";
  await recordEducationSend(profile.id, brief.unread ? brief.module.id : null);
  return "sent";
}

export async function sendEducationForSeeker(
  profile: typeof profiles.$inferSelect
): Promise<"sent" | "skipped" | "failed"> {
  if (!isDigestEmailAddress(profile.email)) return "skipped";
  if (profile.educationOptOut) return "skipped";
  const brief = await loadStandaloneWelcome(profile);
  if (!brief) return "skipped";
  return sendStandaloneEducation(profile, brief);
}

/** Daily source watch is a later job. MVP keeps the table and a no-op scanner. */
export async function scrapeEducationChangeEvents(): Promise<{ scanned: number; inserted: number }> {
  return { scanned: 0, inserted: 0 };
}
