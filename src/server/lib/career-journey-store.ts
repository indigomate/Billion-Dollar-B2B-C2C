import { count, desc, eq } from "drizzle-orm";
import { db } from "../../db/index";
import {
  careerJourneys,
  careerVaultArtifacts,
  entitlements,
  engagements,
  jobApplications,
} from "../../db/schema";
import { profileFromOnboarding } from "./job-intelligence";
import { getProfileById } from "./data-plane";
import {
  computeMarketValueScore,
  isJourneyMode,
  isVaultKind,
  resolveJourney,
  type JourneyMilestoneId,
  type JourneyMode,
  type VaultKind,
} from "../../lib/career-journey";
import { readCorridorFromOnboarding } from "../../lib/corridor-profile";

export type VaultArtifactRow = {
  id: string;
  kind: string;
  title: string;
  body: string;
  sourceType: string | null;
  sourceId: string | null;
  tokenCost: number;
  createdAt: string | null;
};

export async function getOrCreateJourney(seekerId: string) {
  const [existing] = await db
    .select()
    .from(careerJourneys)
    .where(eq(careerJourneys.seekerId, seekerId))
    .limit(1);
  if (existing) return existing;

  const profile = await getProfileById(seekerId);
  const corridor = readCorridorFromOnboarding(profile?.onboardingData);
  const [created] = await db
    .insert(careerJourneys)
    .values({
      seekerId,
      originCountry: corridor.origin || null,
      destinationCountry: corridor.destination || null,
    })
    .onConflictDoNothing({ target: careerJourneys.seekerId })
    .returning();
  if (created) return created;
  const [again] = await db
    .select()
    .from(careerJourneys)
    .where(eq(careerJourneys.seekerId, seekerId))
    .limit(1);
  if (!again) throw new Error("Could not create career journey");
  return again;
}

export async function saveVaultArtifact(opts: {
  seekerId: string;
  kind: VaultKind;
  title: string;
  body: string;
  sourceType?: string;
  sourceId?: string;
  tokenCost?: number;
  metadata?: Record<string, unknown>;
}): Promise<VaultArtifactRow> {
  const journey = await getOrCreateJourney(opts.seekerId);
  const kind = isVaultKind(opts.kind) ? opts.kind : "blueprint_note";
  const milestoneForKind: Partial<Record<VaultKind, JourneyMilestoneId>> = {
    deep_report: "deep_report",
    tailored_cv: "tailored_cv",
    application: "apply",
    mock_interview: "mock_interview",
    recruiter_targeting: "recruiter_targeting",
    interview_debrief: "pipeline_update",
    check_in: "day_30",
  };
  const milestone = milestoneForKind[kind];
  if (milestone) {
    await markMilestone(opts.seekerId, milestone);
  }
  const [row] = await db
    .insert(careerVaultArtifacts)
    .values({
      seekerId: opts.seekerId,
      journeyId: journey.id,
      kind,
      title: opts.title.slice(0, 240),
      body: opts.body.slice(0, 12000),
      sourceType: opts.sourceType ?? null,
      sourceId: opts.sourceId ?? null,
      tokenCost: opts.tokenCost ?? 0,
      metadata: opts.metadata ?? {},
    })
    .returning();
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    sourceType: row.sourceType,
    sourceId: row.sourceId,
    tokenCost: row.tokenCost,
    createdAt: row.createdAt?.toISOString() ?? null,
  };
}

export async function markMilestone(seekerId: string, milestone: JourneyMilestoneId): Promise<void> {
  const journey = await getOrCreateJourney(seekerId);
  const current = journey.completedMilestones ?? [];
  if (current.includes(milestone)) return;
  await db
    .update(careerJourneys)
    .set({
      completedMilestones: [...current, milestone],
      updatedAt: new Date(),
    })
    .where(eq(careerJourneys.id, journey.id));
}

export async function listVaultArtifacts(seekerId: string, limit = 40): Promise<VaultArtifactRow[]> {
  const rows = await db
    .select()
    .from(careerVaultArtifacts)
    .where(eq(careerVaultArtifacts.seekerId, seekerId))
    .orderBy(desc(careerVaultArtifacts.createdAt))
    .limit(Math.min(80, Math.max(1, limit)));
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    sourceType: row.sourceType,
    sourceId: row.sourceId,
    tokenCost: row.tokenCost,
    createdAt: row.createdAt?.toISOString() ?? null,
  }));
}

export async function setJourneyMode(
  seekerId: string,
  mode: JourneyMode,
  extras?: { landedRoleTitle?: string; landedCompany?: string }
) {
  const journey = await getOrCreateJourney(seekerId);
  const landedAt =
    mode === "first_90_days" ? journey.landedAt ?? new Date() : journey.landedAt;
  const phase = mode === "first_90_days" ? "insurance" : journey.phase;
  const [updated] = await db
    .update(careerJourneys)
    .set({
      mode,
      phase,
      landedAt,
      landedRoleTitle: extras?.landedRoleTitle ?? journey.landedRoleTitle,
      landedCompany: extras?.landedCompany ?? journey.landedCompany,
      phaseStartedAt: phase !== journey.phase ? new Date() : journey.phaseStartedAt,
      updatedAt: new Date(),
    })
    .where(eq(careerJourneys.id, journey.id))
    .returning();
  return updated;
}

export async function buildJourneyPayload(seekerId: string) {
  const journey = await getOrCreateJourney(seekerId);
  const profile = await getProfileById(seekerId);
  const corridor = readCorridorFromOnboarding(profile?.onboardingData);
  const seekerProfile = profileFromOnboarding(
    (profile?.onboardingData as Record<string, unknown>) ?? {}
  );

  const [unlockRows, engRows, appRows, vaultRows] = await Promise.all([
    db.select({ n: count() }).from(entitlements).where(eq(entitlements.seekerId, seekerId)),
    db
      .select()
      .from(engagements)
      .where(eq(engagements.seekerId, seekerId))
      .orderBy(desc(engagements.createdAt))
      .limit(1),
    db.select({ n: count() }).from(jobApplications).where(eq(jobApplications.seekerId, seekerId)),
    db
      .select({ n: count() })
      .from(careerVaultArtifacts)
      .where(eq(careerVaultArtifacts.seekerId, seekerId)),
  ]);

  const unlockedCount = Number(unlockRows[0]?.n ?? 0);
  const applicationCount = Number(appRows[0]?.n ?? 0);
  const vaultCount = Number(vaultRows[0]?.n ?? 0);
  const pipelineStage = engRows[0]?.pipelineStage ?? null;
  const score = computeMarketValueScore({
    hasCorridor: corridor.hasCorridor,
    skillCount: seekerProfile.skills?.length ?? 0,
    topMatchScore: undefined,
    unlockedCount,
    applicationCount,
  });

  const mode = isJourneyMode(journey.mode) ? journey.mode : "job_search";
  const resolved = resolveJourney({
    now: new Date(),
    startedAt: journey.startedAt ?? new Date(),
    mode,
    landedAt: journey.landedAt,
    hasCorridor: corridor.hasCorridor,
    unlockedCount,
    consultationCount: engRows.length,
    jobCount: applicationCount + vaultCount + unlockedCount,
    applicationCount,
    vaultCount,
    pipelineStage,
    completedMilestones: (journey.completedMilestones ?? []).filter(Boolean) as JourneyMilestoneId[],
    marketValueScore: journey.marketValueScore ?? score,
  });

  if (resolved.phase !== journey.phase || (journey.marketValueScore ?? 0) !== score) {
    await db
      .update(careerJourneys)
      .set({
        phase: resolved.phase,
        marketValueScore: score,
        originCountry: corridor.origin || journey.originCountry,
        destinationCountry: corridor.destination || journey.destinationCountry,
        phaseStartedAt: resolved.phase !== journey.phase ? new Date() : journey.phaseStartedAt,
        updatedAt: new Date(),
      })
      .where(eq(careerJourneys.id, journey.id));
  }

  const vault = await listVaultArtifacts(seekerId, 8);
  return {
    journey: {
      id: journey.id,
      mode,
      phase: resolved.phase,
      startedAt: journey.startedAt?.toISOString() ?? null,
      landedAt: journey.landedAt?.toISOString() ?? null,
      landedRoleTitle: journey.landedRoleTitle,
      landedCompany: journey.landedCompany,
      marketValueScore: score,
      originCountry: corridor.origin || journey.originCountry,
      destinationCountry: corridor.destination || journey.destinationCountry,
    },
    resolved,
    vault,
  };
}

export function assertPhase(value: string | null | undefined) {
  return isJourneyPhase(value);
}
