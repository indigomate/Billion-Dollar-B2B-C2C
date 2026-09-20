import { eq } from "drizzle-orm";
import { CORRIDOR_GUIDES } from "../../data/corridor-education";
import { db } from "../../db/index";
import { educationGuides, educationModules, educationSends, profiles } from "../../db/schema";

export async function upsertCorridorEducationSeed(): Promise<{ guides: number; modules: number }> {
  let modules = 0;
  for (const guide of CORRIDOR_GUIDES) {
    await db
      .insert(educationGuides)
      .values({
        id: guide.id,
        slug: guide.slug,
        origin: guide.origin,
        destination: guide.destination,
        visaRoute: guide.visaRoute,
        track: guide.track,
        title: guide.title,
        h1: guide.h1,
        description: guide.description,
        lastChecked: guide.lastChecked,
        faqs: guide.faqs,
        relatedPlaybookSlugs: guide.relatedPlaybookSlugs,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: educationGuides.id,
        set: {
          slug: guide.slug,
          origin: guide.origin,
          destination: guide.destination,
          visaRoute: guide.visaRoute,
          track: guide.track,
          title: guide.title,
          h1: guide.h1,
          description: guide.description,
          lastChecked: guide.lastChecked,
          faqs: guide.faqs,
          relatedPlaybookSlugs: guide.relatedPlaybookSlugs,
          updatedAt: new Date(),
        },
      });
    for (const module of guide.modules) {
      await db
        .insert(educationModules)
        .values({
          id: module.id,
          guideId: module.guideId,
          series: module.series,
          kind: module.kind,
          step: module.step,
          minPlan: module.minPlan,
          subject: module.subject,
          headline: module.headline,
          teaser: module.teaser,
          body: module.body,
          procedure: module.procedure,
          ctaLabel: module.ctaLabel,
          ctaPath: module.ctaPath,
          sources: module.sources,
        })
        .onConflictDoUpdate({
          target: educationModules.id,
          set: {
            guideId: module.guideId,
            series: module.series,
            kind: module.kind,
            step: module.step,
            minPlan: module.minPlan,
            subject: module.subject,
            headline: module.headline,
            teaser: module.teaser,
            body: module.body,
            procedure: module.procedure,
            ctaLabel: module.ctaLabel,
            ctaPath: module.ctaPath,
            sources: module.sources,
          },
        });
      modules += 1;
    }
  }
  return { guides: CORRIDOR_GUIDES.length, modules };
}

export async function alreadySentEducationModuleIds(seekerId: string): Promise<string[]> {
  const rows = await db
    .select({ moduleId: educationSends.moduleId })
    .from(educationSends)
    .where(eq(educationSends.seekerId, seekerId));
  return rows.map((row) => row.moduleId);
}

export async function recordEducationSend(seekerId: string, moduleId: string | null) {
  if (moduleId) {
    await db
      .insert(educationSends)
      .values({ seekerId, moduleId })
      .onConflictDoNothing();
  }
  await db
    .update(profiles)
    .set({ lastEducationAt: new Date(), updatedAt: new Date() })
    .where(eq(profiles.id, seekerId));
}

export async function setEducationOptOut(uid: string, optOut: boolean) {
  const [row] = await db
    .update(profiles)
    .set({ educationOptOut: optOut, updatedAt: new Date() })
    .where(eq(profiles.id, uid))
    .returning();
  return row || null;
}
