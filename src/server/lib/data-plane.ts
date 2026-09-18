import { and, count, desc, eq, gte, inArray, lte, lt, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import crypto from "crypto";
import { calcWeightedProgress } from "../../lib/workspace-progress";
import type { ProgressBreakdown } from "../../lib/workspace-types";
import { resolveLegalChecklist } from "../../lib/legal-pathways";
import { isEditableBlueprintStatus, type BlueprintSubmission } from "../../lib/blueprint-submission";
import { ingestBlueprintDocument } from "./blueprint-document";
import { db } from "../../db/index";
import { resolveInsertAccountType, resolveWritableAccountType } from "../../config/launch";
import { resolveSeekerPlan, isTokenExemptProfile, legacyStatusForPlan } from "../../lib/subscription-plan";
import type { SubscriptionPlanId } from "../../config/pricing";
import { CATALOG_ITEMS } from "../../config/pricing";
import {
  earnerAmountCents,
  earnerShareBpsForTransactionNumber,
} from "../../lib/earner-payouts";
import {
  entitlements,
  escrow,
  engagements,
  intakeBlueprints,
  blueprintWorkspaces,
  lawyerInquiries,
  payoutRequests,
  processedWebhookEvents,
  profiles,
  sales,
  savedBlueprints,
  verificationSubmissions,
  walletLedger,
  conversations,
  chatMessages,
  adminAuditLog,
  notifications,
  earnerPayoutLedger,
} from "../../db/schema";
import {
  blueprintRoute,
  dedupeRoutes,
  earnerProfileRoute,
  hasRoute,
  isOnRoute,
  routeLabel,
  routeMatch,
  seekerRouteFromOnboarding,
  type Route,
} from "../../lib/route";

export const PIPELINE_STAGES = [
  "corridor_match",
  "one_on_one_call",
  "blueprint_ready",
  "application_submitted",
  "interviewing",
  "offer",
  "visa_filed",
  "visa_approved",
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

/** sales/entitlements/workspaces store blueprint_id as text; intake/engagements use uuid */
function eqBlueprintTextToUuid(
  textCol: typeof sales.blueprintId,
  uuidCol: typeof intakeBlueprints.id
) {
  return sql`${textCol}::uuid = ${uuidCol}`;
}

function eqEngagementBlueprintToSales() {
  return sql`${engagements.blueprintId} = ${sales.blueprintId}::uuid`;
}

function eqEngagementBlueprintId(blueprintId: string) {
  return sql`${engagements.blueprintId} = ${blueprintId}::uuid`;
}

function eqIntakeBlueprintId(blueprintId: string) {
  return sql`${intakeBlueprints.id} = ${blueprintId}::uuid`;
}

const SERVER_PROTECTED_PROFILE_KEYS = new Set([
  "subscription_status",
  "subscriptionStatus",
  "subscription_plan",
  "subscriptionPlan",
  "unlocked_blueprints",
  "is_core_earner",
  "isCoreEarner",
  "monthly_guarantee_amount_cents",
  "monthlyGuaranteeAmountCents",
  "stripe_customer_id",
  "stripeCustomerId",
  "stripe_subscription_id",
  "stripeSubscriptionId",
  "referral_code",
  "referralCode",
  "referred_by_user_id",
  "referredByUserId",
]);

export function stripClientEntitlementFields<T extends Record<string, unknown>>(updates: T): Partial<T> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(updates)) {
    if (SERVER_PROTECTED_PROFILE_KEYS.has(key)) continue;
    cleaned[key] = value;
  }
  return cleaned as Partial<T>;
}

export async function ensureProfileStub(opts: {
  id: string;
  email: string;
  fullName?: string;
  accountType?: string;
}) {
  const existing = await db.select().from(profiles).where(eq(profiles.id, opts.id)).limit(1);
  if (existing[0]) return existing[0];

  const [created] = await db
    .insert(profiles)
    .values({
      id: opts.id,
      email: opts.email.toLowerCase(),
      fullName: opts.fullName || "HIDI User",
      accountType: opts.accountType || "seeker",
      isFirstTimeOnboarding: true,
    })
    .onConflictDoNothing()
    .returning();

  if (created) return created;
  const again = await db.select().from(profiles).where(eq(profiles.id, opts.id)).limit(1);
  return again[0]!;
}

export async function getProfileById(id: string) {
  const rows = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
  return rows[0] || null;
}

export async function getProfilesByIds(ids: string[]) {
  const unique = [...new Set(ids.map((id) => String(id || "").trim()).filter(Boolean))];
  if (unique.length === 0) return [];
  return db
    .select({
      id: profiles.id,
      fullName: profiles.fullName,
      accountType: profiles.accountType,
    })
    .from(profiles)
    .where(inArray(profiles.id, unique));
}

export async function upsertProfile(
  id: string,
  data: {
    email: string;
    fullName?: string;
    accountType?: string;
    currentCompany?: string | null;
    isFirstTimeOnboarding?: boolean;
    onboardingData?: unknown;
    consultationRateCents?: number | null;
    schedulingUrl?: string | null;
  }
) {
  const existing = await getProfileById(id);
  if (!existing) {
    const [created] = await db
      .insert(profiles)
      .values({
        id,
        email: data.email.toLowerCase(),
        fullName: data.fullName || "HIDI User",
        accountType: resolveInsertAccountType(data.accountType),
        currentCompany: data.currentCompany ?? null,
        isFirstTimeOnboarding: data.isFirstTimeOnboarding ?? true,
        onboardingData: data.onboardingData ?? null,
        consultationRateCents: data.consultationRateCents ?? null,
        schedulingUrl: data.schedulingUrl ?? null,
      })
      .returning();
    return created;
  }

  const [updated] = await db
    .update(profiles)
    .set({
      email: data.email.toLowerCase(),
      fullName: data.fullName ?? existing.fullName,
      accountType: resolveWritableAccountType(existing.accountType, data.accountType),
      currentCompany: data.currentCompany !== undefined ? data.currentCompany : existing.currentCompany,
      isFirstTimeOnboarding:
        data.isFirstTimeOnboarding !== undefined
          ? data.isFirstTimeOnboarding
          : existing.isFirstTimeOnboarding,
      onboardingData: data.onboardingData !== undefined ? data.onboardingData : existing.onboardingData,
      consultationRateCents:
        data.consultationRateCents !== undefined
          ? data.consultationRateCents
          : existing.consultationRateCents,
      schedulingUrl:
        data.schedulingUrl !== undefined ? data.schedulingUrl : existing.schedulingUrl,
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, id))
    .returning();
  return updated;
}

export async function setSubscriptionStatusPg(
  uid: string,
  status: "free" | "plus_subscriber",
  opts?: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string | null;
    subscriptionPeriodEnd?: Date | null;
    subscriptionPeriodStart?: Date | null;
    subscriptionPlan?: SubscriptionPlanId;
    cancelAtPeriodEnd?: boolean;
  }
): Promise<void> {
  await ensureProfileStub({ id: uid, email: `${uid}@hidijobs.local`, fullName: "HIDI User" });
  const plan: SubscriptionPlanId =
    opts?.subscriptionPlan || (status === "plus_subscriber" ? "pro" : "free");
  const legacy = legacyStatusForPlan(plan);
  await db
    .update(profiles)
    .set({
      subscriptionStatus: legacy,
      subscriptionPlan: plan,
      ...(opts?.stripeCustomerId !== undefined ? { stripeCustomerId: opts.stripeCustomerId } : {}),
      ...(opts?.stripeSubscriptionId !== undefined
        ? { stripeSubscriptionId: opts.stripeSubscriptionId }
        : {}),
      ...(opts?.subscriptionPeriodEnd !== undefined
        ? { subscriptionPeriodEnd: opts.subscriptionPeriodEnd }
        : {}),
      ...(opts?.subscriptionPeriodStart !== undefined
        ? { subscriptionPeriodStart: opts.subscriptionPeriodStart }
        : {}),
      ...(opts?.cancelAtPeriodEnd !== undefined ? { cancelAtPeriodEnd: opts.cancelAtPeriodEnd } : {}),
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, uid));
}

export async function grantBlueprintEntitlementPg(opts: {
  seekerId: string;
  earnerId: string;
  blueprintId: string;
  blueprintTitle: string;
  amount: number;
  currency?: string;
  provider: "paddle" | "stripe" | "sandbox" | "wallet" | "allotment";
  providerTransactionId: string;
}): Promise<{ saleId: string }> {
  await ensureProfileStub({
    id: opts.seekerId,
    email: `${opts.seekerId}@hidijobs.local`,
    fullName: "HIDI User",
  });

  const existingSale = await db
    .select()
    .from(sales)
    .where(
      and(eq(sales.provider, opts.provider), eq(sales.providerTransactionId, opts.providerTransactionId))
    )
    .limit(1);

  if (existingSale[0]) {
    await db
      .insert(entitlements)
      .values({
        seekerId: opts.seekerId,
        blueprintId: opts.blueprintId,
        saleId: existingSale[0].id,
      })
      .onConflictDoNothing();

    // Ensure ledger has a debit for this sale (idempotent — skip if already logged)
    const existingLedger = await db
      .select({ id: walletLedger.id })
      .from(walletLedger)
      .where(
        and(
          eq(walletLedger.seekerId, opts.seekerId),
          eq(walletLedger.referenceType, "sale"),
          eq(walletLedger.referenceId, existingSale[0].id)
        )
      )
      .limit(1);
    if (!existingLedger[0]) {
      const amountCents = Math.round(Number(existingSale[0].amount) * 100);
      // Only wallet purchases debit ledger; card/Stripe/Paddle are external payment.
      if (amountCents > 0 && opts.provider === "wallet") {
        await db.insert(walletLedger).values({
          seekerId: opts.seekerId,
          entryType: "debit",
          amountCents,
          currency: existingSale[0].currency || opts.currency || "USD",
          description: `Purchase: ${opts.blueprintTitle || existingSale[0].blueprintTitle}`,
          referenceType: "sale",
          referenceId: existingSale[0].id,
        });
      }
    }
    if (opts.earnerId && opts.earnerId !== "marketplace") {
      try {
        await ensureEngagementForBlueprint({
          seekerId: opts.seekerId,
          earnerId: opts.earnerId,
          blueprintId: opts.blueprintId,
          bookingType: "blueprint_purchase",
        });
      } catch (err) {
        console.warn("[ENTITLEMENT] idempotent engagement skipped:", err);
      }
    }
    return { saleId: existingSale[0].id };
  }

  const [sale] = await db
    .insert(sales)
    .values({
      seekerId: opts.seekerId,
      earnerId: opts.earnerId || "marketplace",
      blueprintId: opts.blueprintId,
      blueprintTitle: opts.blueprintTitle,
      amount: String(opts.amount),
      currency: opts.currency || "USD",
      provider: opts.provider,
      providerTransactionId: opts.providerTransactionId,
    })
    .returning();

  await db
    .insert(entitlements)
    .values({
      seekerId: opts.seekerId,
      blueprintId: opts.blueprintId,
      saleId: sale.id,
    })
    .onConflictDoNothing();

  const amountCents = Math.round(Number(opts.amount) * 100);
  if (amountCents > 0 && opts.provider === "wallet") {
    await db.insert(walletLedger).values({
      seekerId: opts.seekerId,
      entryType: "debit",
      amountCents,
      currency: opts.currency || "USD",
      description: `Purchase: ${opts.blueprintTitle}`,
      referenceType: "sale",
      referenceId: sale.id,
    });
  }

  if (opts.earnerId && opts.earnerId !== "marketplace") {
    await createNotification({
      userId: opts.earnerId,
      type: "blueprint_sold",
      title: `New unlock: ${opts.blueprintTitle || "your blueprint"}`,
      body:
        amountCents > 0
          ? `A seeker paid $${(amountCents / 100).toFixed(2)}. They now appear under Guide seekers.`
          : "A seeker unlocked it with their plan allotment. They now appear under Guide seekers.",
      metadata: { blueprint_id: opts.blueprintId, seeker_id: opts.seekerId, sale_id: sale.id },
    }).catch((err) => console.warn("[ENTITLEMENT] notification skipped:", err));
    try {
      const { recordEarnerTransaction } = await import("./payout-ledger");
      await recordEarnerTransaction({
        earnerId: opts.earnerId,
        sourceType: opts.blueprintId === "insider_session" ? "insider_session" : "blueprint",
        sourceId: opts.blueprintId,
        saleId: sale.id,
        chargedCents: amountCents,
      });
    } catch (err) {
      console.warn("[ENTITLEMENT] payout ledger skipped:", err);
    }
  }

  if (opts.earnerId && opts.earnerId !== "marketplace") {
    try {
      const engagement = await ensureEngagementForBlueprint({
        seekerId: opts.seekerId,
        earnerId: opts.earnerId,
        blueprintId: opts.blueprintId,
        bookingType: "blueprint_purchase",
      });
      const workspace = await getOrCreateBlueprintWorkspace(opts.seekerId, opts.blueprintId);
      const welcome: EarnerGuidanceItem = {
        id: crypto.randomUUID(),
        message:
          "Welcome! Start with Step 1: read the blueprint document, then message me with your top 3 questions about this corridor.",
        pipeline_stage: "blueprint_ready",
        at: new Date().toISOString(),
        from_earner_id: opts.earnerId,
      };
      const extras = appendWorkspaceActivity(
        {
          ...workspace.extras,
          engagement_id: engagement.id,
          earner_guidance: [...workspace.extras.earner_guidance, welcome],
        },
        "purchase",
        "Blueprint unlocked — earner guidance started"
      );
      await updateBlueprintWorkspace(opts.seekerId, opts.blueprintId, { extras });
    } catch (err) {
      console.warn("[ENTITLEMENT] auto-engagement skipped:", err);
    }
  }

  return { saleId: sale.id };
}

export async function listEntitlementBlueprintIds(seekerId: string): Promise<string[]> {
  const rows = await db
    .select({ blueprintId: entitlements.blueprintId })
    .from(entitlements)
    .where(eq(entitlements.seekerId, seekerId));
  return rows.map((r) => r.blueprintId);
}

export async function seekerHasBlueprintEntitlement(
  seekerId: string,
  blueprintId: string
): Promise<boolean> {
  // Spec conflict: Pro used to unlock every blueprint. Allotments now grant
  // specific entitlements; paid plans no longer imply global access.
  const [row] = await db
    .select({ id: entitlements.id })
    .from(entitlements)
    .where(and(eq(entitlements.seekerId, seekerId), eq(entitlements.blueprintId, blueprintId)))
    .limit(1);
  return Boolean(row);
}

export async function seekerHasPlusSubscription(seekerId: string): Promise<boolean> {
  const profile = await getProfileById(seekerId);
  if (!profile) return false;
  const plan = resolveSeekerPlan(profile);
  if (plan === "free") return false;
  if (profile.subscriptionPeriodEnd && profile.subscriptionPeriodEnd < new Date()) return false;
  return true;
}

export async function seekerIsTokenExempt(seekerId: string): Promise<boolean> {
  const profile = await getProfileById(seekerId);
  if (!profile) return false;
  if (profile.subscriptionPeriodEnd && profile.subscriptionPeriodEnd < new Date()) return false;
  return isTokenExemptProfile(profile);
}

export async function getBlueprintById(blueprintId: string) {
  const [row] = await db
    .select({
      blueprint: intakeBlueprints,
      earnerName: profiles.fullName,
      earnerCompany: profiles.currentCompany,
      earnerVerified: profiles.profileVerified,
      earnerSuccessScore: profiles.successScore,
    })
    .from(intakeBlueprints)
    .leftJoin(profiles, eq(intakeBlueprints.earnerId, profiles.id))
    .where(eqIntakeBlueprintId(blueprintId))
    .limit(1);
  if (!row) return null;
  return {
    ...row.blueprint,
    earnerName: row.earnerName,
    earnerCompany: row.earnerCompany || row.blueprint.companyName,
    earnerVerified: row.earnerVerified,
    earnerSuccessScore: row.earnerSuccessScore,
  };
}

export type ChecklistItem = { id: string; text: string; done: boolean; due_date?: string | null };
export type AiChatMessage = { role: "user" | "assistant"; content: string; at: string };
export type WorkspaceDeadline = {
  id: string;
  title: string;
  due_date: string;
  done: boolean;
  track?: "application" | "legal" | "interview";
};
export type WorkspaceContact = { id: string; name: string; role: string; email: string; notes: string };
export type WorkspaceDocLink = {
  id: string;
  label: string;
  url: string;
  category?: "cv" | "cover_letter" | "legal" | "offer" | "other";
};
export type WorkspaceActivity = { at: string; type: string; message: string };
export type EarnerGuidanceItem = {
  id: string;
  message: string;
  pipeline_stage?: string | null;
  at: string;
  from_earner_id: string;
};

export type ApplicationStatus =
  | "not_started"
  | "preparing"
  | "applied"
  | "interviewing"
  | "offer"
  | "closed";

export type WorkspaceExtras = {
  application_status: ApplicationStatus;
  deadlines: WorkspaceDeadline[];
  contacts: WorkspaceContact[];
  document_links: WorkspaceDocLink[];
  activity: WorkspaceActivity[];
  engagement_id: string | null;
  cv_draft: string;
  match_score: number | null;
  match_reasons: string[];
  earner_guidance: EarnerGuidanceItem[];
  guidance_read_ids: string[];
  last_active_tab: string | null;
  coach_marks_dismissed: boolean;
  match_computed_at: string | null;
  onboarding_hash: string | null;
  work_auth_status?: "unknown" | "eu_citizen" | "authorized" | "needs_permit";
  legal_checklist?: { id: string; label: string; done: boolean; doc_type?: string }[];
  legal_milestone?: "not_started" | "assessing" | "docs_gathered" | "filed" | "approved";
  counsel_inquiry_id?: string | null;
  legal_disclaimer_ack_at?: string | null;
  playbook_sections_done?: string[];
  pinned_notes?: string[];
};

const DEFAULT_EXTRAS: WorkspaceExtras = {
  application_status: "not_started",
  deadlines: [],
  contacts: [],
  document_links: [],
  activity: [],
  engagement_id: null,
  cv_draft: "",
  match_score: null,
  match_reasons: [],
  earner_guidance: [],
  guidance_read_ids: [],
  last_active_tab: null,
  coach_marks_dismissed: false,
  match_computed_at: null,
  onboarding_hash: null,
  work_auth_status: "unknown",
  legal_checklist: [],
  legal_milestone: "not_started",
  counsel_inquiry_id: null,
  legal_disclaimer_ack_at: null,
  playbook_sections_done: [],
  pinned_notes: [],
};

const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { id: "review", text: "Review the full blueprint document", done: false },
  { id: "cv", text: "Tailor your CV for this role and corridor", done: false },
  { id: "cover", text: "Draft a corridor-specific cover letter", done: false },
  { id: "earner", text: "Message your earner with questions", done: false },
  { id: "apply", text: "Submit your application", done: false },
  { id: "interview", text: "Complete interview prep checklist", done: false },
];

function normalizeExtras(raw: unknown): WorkspaceExtras {
  const o = raw && typeof raw === "object" ? (raw as Partial<WorkspaceExtras>) : {};
  return {
    application_status: o.application_status || DEFAULT_EXTRAS.application_status,
    deadlines: Array.isArray(o.deadlines) ? o.deadlines : [],
    contacts: Array.isArray(o.contacts) ? o.contacts : [],
    document_links: Array.isArray(o.document_links) ? o.document_links : [],
    activity: Array.isArray(o.activity) ? o.activity.slice(-50) : [],
    engagement_id: o.engagement_id ?? null,
    cv_draft: o.cv_draft || "",
    match_score: o.match_score ?? null,
    match_reasons: Array.isArray(o.match_reasons) ? o.match_reasons : [],
    earner_guidance: Array.isArray(o.earner_guidance) ? o.earner_guidance : [],
    guidance_read_ids: Array.isArray(o.guidance_read_ids) ? o.guidance_read_ids : [],
    last_active_tab: o.last_active_tab ?? null,
    coach_marks_dismissed: Boolean(o.coach_marks_dismissed),
    match_computed_at: o.match_computed_at ?? null,
    onboarding_hash: o.onboarding_hash ?? null,
    work_auth_status: o.work_auth_status || "unknown",
    legal_checklist: Array.isArray(o.legal_checklist) ? o.legal_checklist : [],
    legal_milestone: o.legal_milestone || "not_started",
    counsel_inquiry_id: o.counsel_inquiry_id ?? null,
    legal_disclaimer_ack_at: o.legal_disclaimer_ack_at ?? null,
    playbook_sections_done: Array.isArray(o.playbook_sections_done) ? o.playbook_sections_done : [],
    pinned_notes: Array.isArray(o.pinned_notes) ? o.pinned_notes : [],
  };
}

function calcProgress(checklist: ChecklistItem[]): number {
  if (!checklist.length) return 0;
  const done = checklist.filter((c) => c.done).length;
  return Math.round((done / checklist.length) * 100);
}

export function appendWorkspaceActivity(
  extras: WorkspaceExtras,
  type: string,
  message: string
): WorkspaceExtras {
  return {
    ...extras,
    activity: [
      ...extras.activity,
      { at: new Date().toISOString(), type, message },
    ].slice(-50),
  };
}

export function mapWorkspaceRow(row: typeof blueprintWorkspaces.$inferSelect) {
  const checklist = (Array.isArray(row.checklist) ? row.checklist : []) as ChecklistItem[];
  const aiChat = (Array.isArray(row.aiChat) ? row.aiChat : []) as AiChatMessage[];
  const extras = normalizeExtras(row.extras);
  const base = {
    notes: row.notes || "",
    checklist,
    ai_summary: row.aiSummary || null,
    ai_chat: aiChat,
    folder_label: row.folderLabel || null,
    extras,
    progress_percent: 0,
    updated_at: row.updatedAt?.toISOString(),
  };
  const breakdown = calcWeightedProgress(base);
  return {
    ...base,
    progress_percent: breakdown.total,
    progress_breakdown: breakdown,
    updated_at: row.updatedAt?.toISOString(),
  };
}

export async function getOrCreateBlueprintWorkspace(seekerId: string, blueprintId: string) {
  const [existing] = await db
    .select()
    .from(blueprintWorkspaces)
    .where(
      and(eq(blueprintWorkspaces.seekerId, seekerId), eq(blueprintWorkspaces.blueprintId, blueprintId))
    )
    .limit(1);
  if (existing) {
    const mapped = mapWorkspaceRow(existing);
    if (!mapped.extras.legal_checklist?.length) {
      const blueprint = await getBlueprintById(blueprintId);
      const legal_checklist = resolveLegalChecklist(blueprint?.targetCountry || "global");
      const updated = await updateBlueprintWorkspace(seekerId, blueprintId, {
        extras: { ...mapped.extras, legal_checklist },
      });
      return updated || mapped;
    }
    return mapped;
  }

  const blueprint = await getBlueprintById(blueprintId);
  const corridor = blueprint?.targetCountry || "global";
  const legalExtras: WorkspaceExtras = {
    ...DEFAULT_EXTRAS,
    legal_checklist: resolveLegalChecklist(corridor),
  };

  const [created] = await db
    .insert(blueprintWorkspaces)
    .values({
      seekerId,
      blueprintId,
      checklist: DEFAULT_CHECKLIST,
      aiChat: [],
      extras: legalExtras,
    })
    .returning();
  return mapWorkspaceRow(created!);
}

export async function backfillWelcomeGuidance(opts: {
  seekerId: string;
  blueprintId: string;
  earnerId: string;
}) {
  const workspace = await getOrCreateBlueprintWorkspace(opts.seekerId, opts.blueprintId);
  if (workspace.extras.earner_guidance.length > 0) return workspace;

  const welcome: EarnerGuidanceItem = {
    id: crypto.randomUUID(),
    message:
      "Welcome! Start with Step 1: read the blueprint document, then message me with your top 3 questions about this corridor.",
    pipeline_stage: "blueprint_ready",
    at: new Date().toISOString(),
    from_earner_id: opts.earnerId,
  };
  const extras = appendWorkspaceActivity(
    { ...workspace.extras, earner_guidance: [welcome] },
    "guidance",
    "Welcome guidance from your earner"
  );
  return (
    (await updateBlueprintWorkspace(opts.seekerId, opts.blueprintId, { extras })) || workspace
  );
}

export async function hashOnboardingData(data: unknown): Promise<string> {
  const raw = JSON.stringify(data ?? {});
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 16);
}

export async function getEngagementForBlueprint(seekerId: string, blueprintId: string) {
  const rows = await db
    .select()
    .from(engagements)
    .where(and(eq(engagements.seekerId, seekerId), eqEngagementBlueprintId(blueprintId)))
    .orderBy(desc(engagements.createdAt))
    .limit(1);
  return rows[0] || null;
}

export async function ensureEngagementForBlueprint(opts: {
  seekerId: string;
  earnerId: string;
  blueprintId: string;
  bookingType?: string;
}) {
  const existing = await getEngagementForBlueprint(opts.seekerId, opts.blueprintId);
  if (existing) return existing;

  await ensureProfileStub({
    id: opts.seekerId,
    email: `${opts.seekerId}@hidijobs.local`,
    fullName: "HIDI Seeker",
  });
  await ensureProfileStub({
    id: opts.earnerId,
    email: `${opts.earnerId}@hidijobs.local`,
    accountType: "earner",
  });

  return createEngagement({
    seekerId: opts.seekerId,
    earnerId: opts.earnerId,
    blueprintId: opts.blueprintId,
    bookingType: opts.bookingType || "blueprint_workspace",
    pipelineStage: "blueprint_ready",
  });
}

export async function listWorkspaceSummaries(seekerId: string) {
  const rows = await db
    .select({
      blueprintId: blueprintWorkspaces.blueprintId,
      checklist: blueprintWorkspaces.checklist,
      extras: blueprintWorkspaces.extras,
      folderLabel: blueprintWorkspaces.folderLabel,
      updatedAt: blueprintWorkspaces.updatedAt,
    })
    .from(blueprintWorkspaces)
    .where(eq(blueprintWorkspaces.seekerId, seekerId));
  return rows.map((r) => {
    const checklist = (Array.isArray(r.checklist) ? r.checklist : []) as ChecklistItem[];
    const extras = normalizeExtras(r.extras);
    const nextDeadline = extras.deadlines
      .filter((d) => !d.done && d.due_date)
      .sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
    return {
      blueprint_id: r.blueprintId,
      progress_percent: calcWeightedProgress({
        notes: "",
        checklist,
        ai_summary: null,
        ai_chat: [],
        folder_label: r.folderLabel,
        extras,
        progress_percent: 0,
      }).total,
      application_status: extras.application_status,
      folder_label: r.folderLabel,
      next_deadline: nextDeadline || null,
      updated_at: r.updatedAt,
      last_active_tab: extras.last_active_tab,
      unread_guidance_count: Math.max(
        0,
        extras.earner_guidance.length - extras.guidance_read_ids.length
      ),
      pipeline_stage: null as string | null,
    };
  });
}

const seekerProfile = alias(profiles, "seeker_profile");

export async function listEarnerBuyers(earnerId: string) {
  const rows = await db
    .select({
      sale: sales,
      seekerName: seekerProfile.fullName,
      seekerEmail: seekerProfile.email,
      blueprint: intakeBlueprints,
      workspace: blueprintWorkspaces,
      engagement: engagements,
    })
    .from(sales)
    .innerJoin(intakeBlueprints, eqBlueprintTextToUuid(sales.blueprintId, intakeBlueprints.id))
    .innerJoin(seekerProfile, eq(sales.seekerId, seekerProfile.id))
    .leftJoin(
      blueprintWorkspaces,
      and(
        eq(blueprintWorkspaces.seekerId, sales.seekerId),
        eq(blueprintWorkspaces.blueprintId, sales.blueprintId)
      )
    )
    .leftJoin(
      engagements,
      and(eq(engagements.seekerId, sales.seekerId), eqEngagementBlueprintToSales())
    )
    .where(eq(intakeBlueprints.earnerId, earnerId))
    .orderBy(desc(sales.createdAt))
    .limit(200);

  return rows.map((r) => {
    const checklist = (Array.isArray(r.workspace?.checklist) ? r.workspace!.checklist : []) as ChecklistItem[];
    const extras = normalizeExtras(r.workspace?.extras);
    return {
      sale_id: r.sale.id,
      seeker_id: r.sale.seekerId,
      seeker_name: r.seekerName || "Seeker",
      seeker_email: r.seekerEmail,
      blueprint_id: r.sale.blueprintId,
      blueprint_title: r.blueprint.title || r.blueprint.roleTitle,
      destination_country: r.blueprint.targetCountry,
      amount: r.sale.amount,
      purchased_at: r.sale.createdAt,
      progress_percent: calcProgress(checklist),
      application_status: extras.application_status,
      workspace_opened: Boolean(r.workspace?.id),
      pipeline_stage: r.engagement?.pipelineStage || "blueprint_ready",
      engagement_id: r.engagement?.id || extras.engagement_id,
      cv_draft_length: extras.cv_draft?.length || 0,
      guidance_count: extras.earner_guidance.length,
      last_guidance_at: extras.earner_guidance[extras.earner_guidance.length - 1]?.at || null,
      last_activity: extras.activity[extras.activity.length - 1]?.at || null,
    };
  });
}

export async function getEarnerBuyerDetail(
  earnerId: string,
  seekerId: string,
  blueprintId: string
) {
  const blueprint = await getBlueprintById(blueprintId);
  if (!blueprint || blueprint.earnerId !== earnerId) return null;

  const owned = await seekerHasBlueprintEntitlement(seekerId, blueprintId);
  if (!owned) return null;

  const [seeker] = await db.select().from(profiles).where(eq(profiles.id, seekerId)).limit(1);
  const workspace = await getOrCreateBlueprintWorkspace(seekerId, blueprintId);
  const engagement = await getEngagementForBlueprint(seekerId, blueprintId);

  return {
    seeker: seeker
      ? { id: seeker.id, full_name: seeker.fullName, email: seeker.email }
      : { id: seekerId, full_name: "Seeker", email: null },
    blueprint: {
      id: blueprint.id,
      title: blueprint.title,
      role_title: blueprint.roleTitle,
      target_country: blueprint.targetCountry,
      company_name: blueprint.companyName,
    },
    workspace,
    engagement: engagement
      ? {
          id: engagement.id,
          pipeline_stage: engagement.pipelineStage,
          status: engagement.status,
          created_at: engagement.createdAt,
        }
      : null,
  };
}

export async function pushEarnerGuidance(opts: {
  earnerId: string;
  seekerId: string;
  blueprintId: string;
  message: string;
  pipelineStage?: string;
  checklistItem?: string;
}) {
  const blueprint = await getBlueprintById(opts.blueprintId);
  if (!blueprint || blueprint.earnerId !== opts.earnerId) {
    throw new Error("Blueprint not found or not owned by earner");
  }
  const owned = await seekerHasBlueprintEntitlement(opts.seekerId, opts.blueprintId);
  if (!owned) throw new Error("Seeker has not unlocked this blueprint");

  let workspace = await getOrCreateBlueprintWorkspace(opts.seekerId, opts.blueprintId);
  const item: EarnerGuidanceItem = {
    id: crypto.randomUUID(),
    message: opts.message.slice(0, 2000),
    pipeline_stage: opts.pipelineStage || null,
    at: new Date().toISOString(),
    from_earner_id: opts.earnerId,
  };

  let checklist = workspace.checklist;
  if (opts.checklistItem) {
    checklist = [
      ...checklist,
      {
        id: crypto.randomUUID(),
        text: opts.checklistItem.slice(0, 500),
        done: false,
      },
    ];
  }

  let extras = appendWorkspaceActivity(
    {
      ...workspace.extras,
      earner_guidance: [...workspace.extras.earner_guidance, item],
    },
    "earner_guidance",
    "New guidance from your earner"
  );

  if (opts.pipelineStage && workspace.extras.engagement_id) {
    // Check-ins restate the current stage; only a real move should ping the seeker.
    const current = await getEngagementById(workspace.extras.engagement_id);
    if (!current || current.pipelineStage !== opts.pipelineStage) {
      await updateEngagementMilestone(workspace.extras.engagement_id, {
        pipelineStage: opts.pipelineStage,
      });
    }
  } else if (opts.pipelineStage) {
    const eng = await ensureEngagementForBlueprint({
      seekerId: opts.seekerId,
      earnerId: opts.earnerId,
      blueprintId: opts.blueprintId,
    });
    await updateEngagementMilestone(eng.id, { pipelineStage: opts.pipelineStage });
    extras = { ...extras, engagement_id: eng.id };
  }

  workspace =
    (await updateBlueprintWorkspace(opts.seekerId, opts.blueprintId, {
      extras,
      checklist,
    })) || workspace;

  const earner = await getProfileById(opts.earnerId);
  await createNotification({
    userId: opts.seekerId,
    type: "earner_guidance",
    title: `${earner?.fullName || "Your earner"} sent you guidance`,
    body: item.message.length > 140 ? `${item.message.slice(0, 137)}…` : item.message,
    metadata: { blueprint_id: opts.blueprintId, guidance_id: item.id },
  }).catch((err) => console.warn("[GUIDANCE] notification skipped:", err));

  return { guidance: item, workspace };
}

export async function updateBlueprintWorkspace(
  seekerId: string,
  blueprintId: string,
  patch: {
    notes?: string;
    checklist?: ChecklistItem[];
    ai_summary?: string | null;
    ai_chat?: AiChatMessage[];
    folder_label?: string | null;
    extras?: WorkspaceExtras;
  }
) {
  await getOrCreateBlueprintWorkspace(seekerId, blueprintId);

  const set: Partial<typeof blueprintWorkspaces.$inferInsert> = { updatedAt: new Date() };
  if (patch.notes !== undefined) set.notes = patch.notes;
  if (patch.checklist !== undefined) set.checklist = patch.checklist;
  if (patch.ai_summary !== undefined) set.aiSummary = patch.ai_summary;
  if (patch.ai_chat !== undefined) set.aiChat = patch.ai_chat;
  if (patch.folder_label !== undefined) set.folderLabel = patch.folder_label;
  if (patch.extras !== undefined) set.extras = patch.extras;

  const [updated] = await db
    .update(blueprintWorkspaces)
    .set(set)
    .where(
      and(eq(blueprintWorkspaces.seekerId, seekerId), eq(blueprintWorkspaces.blueprintId, blueprintId))
    )
    .returning();
  return updated ? mapWorkspaceRow(updated) : null;
}

export async function claimWebhookEvent(
  eventId: string,
  provider: string,
  eventType?: string
): Promise<boolean> {
  try {
    await db.insert(processedWebhookEvents).values({
      id: eventId,
      provider,
      eventType: eventType || null,
    });
    return true;
  } catch {
    return false;
  }
}

export async function listActiveBlueprints(opts: {
  limit: number;
  cursor?: string;
  earnerId?: string;
  includeArchived?: boolean;
}) {
  const limit = Math.min(Math.max(opts.limit, 1), 100);
  const conditions = [];
  if (opts.earnerId) {
    conditions.push(eq(intakeBlueprints.earnerId, opts.earnerId));
    if (!opts.includeArchived) {
      conditions.push(inArray(intakeBlueprints.status, ["active", "pending"]));
    }
  } else {
    conditions.push(eq(intakeBlueprints.status, "active"));
  }
  if (opts.cursor) {
    conditions.push(lt(intakeBlueprints.createdAt, new Date(opts.cursor)));
  }
  const rows = await db
    .select({
      blueprint: intakeBlueprints,
      earnerName: profiles.fullName,
      earnerCompany: profiles.currentCompany,
    })
    .from(intakeBlueprints)
    .leftJoin(profiles, eq(intakeBlueprints.earnerId, profiles.id))
    .where(and(...conditions))
    .orderBy(desc(intakeBlueprints.createdAt))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const sliced = hasMore ? rows.slice(0, limit) : rows;
  const items = sliced.map((r) => ({
    ...r.blueprint,
    earnerName: r.earnerName,
    earnerCompany: r.earnerCompany || r.blueprint.companyName,
  }));
  const nextCursor =
    hasMore && items.length
      ? items[items.length - 1]!.createdAt?.toISOString() || null
      : null;
  return { items, nextCursor };
}

export async function archiveBlueprint(blueprintId: string, earnerId: string) {
  const [row] = await db
    .update(intakeBlueprints)
    .set({ status: "archived" })
    .where(and(eqIntakeBlueprintId(blueprintId), eq(intakeBlueprints.earnerId, earnerId)))
    .returning();
  return row || null;
}

export async function updateBlueprintPlaybookSections(
  blueprintId: string,
  sections: Array<{ id: string; title: string; items: string[]; anchor?: string; body_md?: string }>
) {
  await db
    .update(intakeBlueprints)
    .set({ playbookSections: sections })
    .where(eqIntakeBlueprintId(blueprintId));
}

type BlueprintWriteInput = {
  title: string;
  descriptionText?: string;
  industryTrack?: string;
  targetCountry?: string;
  companyName?: string;
  roleTitle?: string;
  documentUrl?: string;
  tokenPrice?: string;
  submission?: BlueprintSubmission;
  sponsorshipRequired?: boolean;
};

/** Every new blueprint waits for a manual admin decision before seekers can see it. */
export async function createBlueprint(opts: BlueprintWriteInput & { earnerId: string }) {
  const [row] = await db
    .insert(intakeBlueprints)
    .values({
      earnerId: opts.earnerId,
      title: opts.title,
      descriptionText: opts.descriptionText || null,
      industryTrack: opts.industryTrack || "general",
      targetCountry: opts.targetCountry || "global",
      companyName: opts.companyName || null,
      roleTitle: opts.roleTitle || null,
      documentUrl: opts.documentUrl || null,
      tokenPrice: opts.tokenPrice || "0.00",
      submission: opts.submission ?? {},
      sponsorshipRequired: opts.sponsorshipRequired ?? false,
      status: "pending",
      submittedAt: new Date(),
    })
    .returning();
  if (row && opts.documentUrl) {
    await ingestBlueprintDocument({
      blueprintId: row.id,
      documentUrl: opts.documentUrl,
    }).catch((err) => console.warn("[BLUEPRINT] document ingest skipped:", err));
  }
  return row;
}

/**
 * Earner edits a pending or rejected blueprint. Any edit re-enters the review
 * queue so a rejected listing cannot go live by editing around the decision.
 */
export async function resubmitBlueprint(opts: BlueprintWriteInput & { id: string; earnerId: string }) {
  const [existing] = await db
    .select({ status: intakeBlueprints.status, documentUrl: intakeBlueprints.documentUrl })
    .from(intakeBlueprints)
    .where(and(eqIntakeBlueprintId(opts.id), eq(intakeBlueprints.earnerId, opts.earnerId)))
    .limit(1);
  if (!existing) return null;
  if (!isEditableBlueprintStatus(existing.status)) {
    throw new Error("Only blueprints under review or needing changes can be edited");
  }
  const [row] = await db
    .update(intakeBlueprints)
    .set({
      title: opts.title,
      descriptionText: opts.descriptionText || null,
      industryTrack: opts.industryTrack || "general",
      targetCountry: opts.targetCountry || "global",
      companyName: opts.companyName || null,
      roleTitle: opts.roleTitle || null,
      documentUrl: opts.documentUrl || null,
      tokenPrice: opts.tokenPrice || "0.00",
      submission: opts.submission ?? {},
      sponsorshipRequired: opts.sponsorshipRequired ?? false,
      status: "pending",
      reviewerNotes: null,
      reviewedAt: null,
      submittedAt: new Date(),
    })
    .where(and(eqIntakeBlueprintId(opts.id), eq(intakeBlueprints.earnerId, opts.earnerId)))
    .returning();
  if (row && opts.documentUrl && opts.documentUrl !== existing.documentUrl) {
    await ingestBlueprintDocument({
      blueprintId: row.id,
      documentUrl: opts.documentUrl,
    }).catch((err) => console.warn("[BLUEPRINT] document ingest skipped:", err));
  }
  return row;
}

/** Only approved listings can be unlocked; blocks direct-ID purchases of unreviewed ones. */
export async function isBlueprintPurchasable(blueprintId: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(blueprintId)) return false;
  const [row] = await db
    .select({ status: intakeBlueprints.status })
    .from(intakeBlueprints)
    .where(eqIntakeBlueprintId(blueprintId))
    .limit(1);
  return row?.status === "active";
}

export async function listBlueprintsForReview(status: "pending" | "all", limit = 100) {
  const conditions = status === "pending" ? [eq(intakeBlueprints.status, "pending")] : [];
  return db
    .select({
      blueprint: intakeBlueprints,
      earnerName: profiles.fullName,
      earnerEmail: profiles.email,
      earnerCompany: profiles.currentCompany,
      earnerVerified: profiles.profileVerified,
      earnerOnboarding: profiles.onboardingData,
    })
    .from(intakeBlueprints)
    .leftJoin(profiles, eq(intakeBlueprints.earnerId, profiles.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(intakeBlueprints.submittedAt), desc(intakeBlueprints.createdAt))
    .limit(Math.min(limit, 200));
}

/**
 * Admin decision. Approval is also the manual confirmation of the earner:
 * the first approved blueprint flips their profile to verified.
 */
export async function reviewBlueprint(opts: {
  id: string;
  decision: "approved" | "rejected";
  reviewerNotes?: string;
}) {
  const [row] = await db
    .update(intakeBlueprints)
    .set({
      status: opts.decision === "approved" ? "active" : "rejected",
      reviewerNotes: opts.reviewerNotes?.trim() || null,
      reviewedAt: new Date(),
    })
    .where(and(eqIntakeBlueprintId(opts.id), eq(intakeBlueprints.status, "pending")))
    .returning();
  if (!row) return null;

  if (opts.decision === "approved") {
    await db
      .update(profiles)
      .set({ profileVerified: true, badgeVisible: true, updatedAt: new Date() })
      .where(eq(profiles.id, row.earnerId));
    // Approval is the moment the route lights up for seekers who chose it.
    notifySeekersOfNewBlueprint(row).catch((err) => console.warn("[REVIEW] route ping skipped:", err));
  }

  await createNotification({
    userId: row.earnerId,
    type: opts.decision === "approved" ? "blueprint_approved" : "blueprint_rejected",
    title:
      opts.decision === "approved"
        ? `"${row.title}" is live in the marketplace`
        : `"${row.title}" needs changes before it can go live`,
    body: opts.reviewerNotes?.trim() || undefined,
    metadata: { blueprint_id: row.id },
  }).catch((err) => console.warn("[BLUEPRINT] notification skipped:", err));

  return row;
}

export async function listEngagementsForUser(
  userId: string,
  role: "seeker" | "earner",
  opts: { limit: number; cursor?: string }
) {
  const limit = Math.min(Math.max(opts.limit, 1), 100);
  const seekerProfile = alias(profiles, "seeker_profile");
  const earnerProfile = alias(profiles, "earner_profile");
  const roleCond = role === "seeker" ? eq(engagements.seekerId, userId) : eq(engagements.earnerId, userId);
  const conditions = [roleCond];
  if (opts.cursor) {
    conditions.push(lt(engagements.createdAt, new Date(opts.cursor)));
  }
  const rows = await db
    .select({
      engagement: engagements,
      seekerName: seekerProfile.fullName,
      seekerEmail: seekerProfile.email,
      earnerName: earnerProfile.fullName,
      earnerEmail: earnerProfile.email,
      earnerCompany: earnerProfile.currentCompany,
    })
    .from(engagements)
    .leftJoin(seekerProfile, eq(engagements.seekerId, seekerProfile.id))
    .leftJoin(earnerProfile, eq(engagements.earnerId, earnerProfile.id))
    .where(and(...conditions))
    .orderBy(desc(engagements.createdAt))
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  const sliced = hasMore ? rows.slice(0, limit) : rows;
  const items = sliced.map((r) => ({
    ...r.engagement,
    seekerName: r.seekerName,
    seekerEmail: r.seekerEmail,
    earnerName: r.earnerName,
    earnerEmail: r.earnerEmail,
    earnerCompany: r.earnerCompany,
  }));
  const nextCursor =
    hasMore && items.length ? items[items.length - 1]!.createdAt?.toISOString() || null : null;
  return { items, nextCursor };
}

export async function getEngagementById(engagementId: string) {
  const rows = await db.select().from(engagements).where(eq(engagements.id, engagementId)).limit(1);
  return rows[0] || null;
}

export async function createEngagement(opts: {
  seekerId: string;
  earnerId: string;
  blueprintId?: string;
  schedulingUrl?: string;
  bookingType?: string;
  milestoneStatus?: string;
  pipelineStage?: string;
}) {
  const [row] = await db
    .insert(engagements)
    .values({
      seekerId: opts.seekerId,
      earnerId: opts.earnerId,
      blueprintId: opts.blueprintId || null,
      schedulingUrl: opts.schedulingUrl || null,
      bookingType: opts.bookingType || null,
      milestoneStatus: opts.milestoneStatus || "application_submitted",
      pipelineStage: opts.pipelineStage || "corridor_match",
      status: "pending",
    })
    .returning();
  return row;
}

export async function createConsultationEngagementWithEscrow(opts: {
  seekerId: string;
  earnerId: string;
  blueprintId?: string;
  schedulingUrl?: string;
  bookingType?: string;
  amountCents: number;
}) {
  const earnerProfile = await getProfileById(opts.earnerId);
  const schedulingUrl =
    opts.schedulingUrl?.trim() ||
    earnerProfile?.schedulingUrl?.trim() ||
    "";

  const row = await createEngagement({
    seekerId: opts.seekerId,
    earnerId: opts.earnerId,
    blueprintId: opts.blueprintId,
    schedulingUrl,
    bookingType: opts.bookingType || "1-on-1 consultation",
    milestoneStatus: "application_submitted",
    pipelineStage: "corridor_match",
  });

  if (opts.amountCents > 0) {
    const { recordEarnerTransaction } = await import("./payout-ledger");
    const ledger = await recordEarnerTransaction({
      earnerId: opts.earnerId,
      sourceType: "consultation",
      sourceId: row.id,
      chargedCents: opts.amountCents,
    });
    const earnerPayout =
      ledger?.earnerAmountCents ??
      earnerAmountCents(opts.amountCents, earnerShareBpsForTransactionNumber(1));
    const platformFee = opts.amountCents - earnerPayout;
    await createEscrowRecord({
      publicId: `eng_${row.id}`,
      guideId: opts.earnerId,
      seekerId: opts.seekerId,
      amountCents: opts.amountCents,
      earnerPayoutCents: earnerPayout,
      platformFeeCents: platformFee,
    });
  }

  const seeker = await getProfileById(opts.seekerId);
  await createNotification({
    userId: opts.earnerId,
    type: "consultation_requested",
    title: `${seeker?.fullName || "A seeker"} booked a ${opts.bookingType || "consultation"}`,
    body:
      opts.amountCents > 0
        ? `$${(opts.amountCents / 100).toFixed(2)} is held in escrow. Accept or decline in Consultations.`
        : "Accept or decline in Consultations.",
    metadata: { engagement_id: row.id },
  }).catch((err) => console.warn("[CONSULT] notification skipped:", err));

  return { row, schedulingUrl };
}

export async function updateEngagementMilestone(
  engagementId: string,
  opts: {
    milestoneStatus?: string;
    pipelineStage?: string;
    reviewStars?: number | null;
    reviewTextFeedback?: string | null;
    status?: string;
  }
) {
  const [row] = await db
    .update(engagements)
    .set({
      ...(opts.milestoneStatus !== undefined ? { milestoneStatus: opts.milestoneStatus } : {}),
      ...(opts.pipelineStage !== undefined ? { pipelineStage: opts.pipelineStage } : {}),
      ...(opts.status !== undefined ? { status: opts.status } : {}),
      ...(opts.reviewStars !== undefined ? { reviewStars: opts.reviewStars } : {}),
      ...(opts.reviewTextFeedback !== undefined
        ? { reviewTextFeedback: opts.reviewTextFeedback }
        : {}),
    })
    .where(eq(engagements.id, engagementId))
    .returning();
  if (row && opts.pipelineStage) {
    await createNotification({
      userId: row.seekerId,
      type: "pipeline_milestone",
      title: "Pipeline milestone updated",
      body: `Your placement moved to: ${opts.pipelineStage.replace(/_/g, " ")}`,
      metadata: { engagement_id: engagementId, pipeline_stage: opts.pipelineStage },
    });
  }
  return row || null;
}

export async function createEscrowRecord(opts: {
  publicId: string;
  guideId: string;
  seekerId: string;
  amountCents: number;
  earnerPayoutCents: number;
  platformFeeCents: number;
}) {
  const [row] = await db
    .insert(escrow)
    .values({
      publicId: opts.publicId,
      guideId: opts.guideId,
      seekerId: opts.seekerId,
      amountCents: opts.amountCents,
      earnerPayoutCents: opts.earnerPayoutCents,
      platformFeeCents: opts.platformFeeCents,
      status: "held_in_escrow",
    })
    .returning();
  return row;
}

export async function releaseEscrowRecord(publicId: string) {
  const existing = await db.select().from(escrow).where(eq(escrow.publicId, publicId)).limit(1);
  if (!existing[0]) return { ok: false as const, reason: "not_found" as const };
  if (existing[0].status === "released") return { ok: false as const, reason: "already_released" as const, row: existing[0] };

  const [row] = await db
    .update(escrow)
    .set({ status: "released", releasedAt: new Date() })
    .where(and(eq(escrow.publicId, publicId), eq(escrow.status, "held_in_escrow")))
    .returning();

  if (!row) return { ok: false as const, reason: "already_released" as const, row: existing[0] };
  return { ok: true as const, row };
}

export async function exportAccountFromPg(uid: string) {
  const [
    profile,
    userSales,
    seekerEng,
    earnerEng,
    userEntitlements,
    saved,
    ledger,
    payouts,
    inquiries,
    verifications,
    workspaces,
  ] = await Promise.all([
    getProfileById(uid),
    db.select().from(sales).where(eq(sales.seekerId, uid)),
    db.select().from(engagements).where(eq(engagements.seekerId, uid)),
    db.select().from(engagements).where(eq(engagements.earnerId, uid)),
    db.select().from(entitlements).where(eq(entitlements.seekerId, uid)),
    db.select().from(savedBlueprints).where(eq(savedBlueprints.seekerId, uid)),
    db.select().from(walletLedger).where(eq(walletLedger.seekerId, uid)),
    db.select().from(payoutRequests).where(eq(payoutRequests.earnerId, uid)),
    db
      .select()
      .from(lawyerInquiries)
      .where(or(eq(lawyerInquiries.seekerId, uid), eq(lawyerInquiries.lawyerId, uid))),
    db.select().from(verificationSubmissions).where(eq(verificationSubmissions.earnerId, uid)),
    db.select().from(blueprintWorkspaces).where(eq(blueprintWorkspaces.seekerId, uid)),
  ]);
  return {
    exported_at: new Date().toISOString(),
    user: profile,
    sales: userSales,
    engagements: [...seekerEng, ...earnerEng],
    entitlements: userEntitlements,
    saved_blueprints: saved,
    wallet_ledger: ledger,
    payout_requests: payouts,
    lawyer_inquiries: inquiries,
    verification_submissions: verifications,
    blueprint_workspaces: workspaces,
  };
}

export async function deleteAccountFromPg(uid: string) {
  // Chat cleanup
  const convos = await db
    .select()
    .from(conversations)
    .where(or(eq(conversations.participantA, uid), eq(conversations.participantB, uid)));
  for (const c of convos) {
    await db.delete(chatMessages).where(eq(chatMessages.conversationId, c.id));
  }
  await db
    .delete(conversations)
    .where(or(eq(conversations.participantA, uid), eq(conversations.participantB, uid)));

  await db.delete(walletLedger).where(eq(walletLedger.seekerId, uid));
  await db.delete(savedBlueprints).where(eq(savedBlueprints.seekerId, uid));
  await db.delete(payoutRequests).where(eq(payoutRequests.earnerId, uid));
  await db.delete(verificationSubmissions).where(eq(verificationSubmissions.earnerId, uid));
  await db
    .delete(lawyerInquiries)
    .where(or(eq(lawyerInquiries.seekerId, uid), eq(lawyerInquiries.lawyerId, uid)));
  await db.delete(entitlements).where(eq(entitlements.seekerId, uid));
  await db.delete(blueprintWorkspaces).where(eq(blueprintWorkspaces.seekerId, uid));
  await db.delete(sales).where(eq(sales.seekerId, uid));
  await db.delete(engagements).where(or(eq(engagements.seekerId, uid), eq(engagements.earnerId, uid)));
  await db.delete(intakeBlueprints).where(eq(intakeBlueprints.earnerId, uid));
  await db.delete(escrow).where(or(eq(escrow.seekerId, uid), eq(escrow.guideId, uid)));
  await db.delete(profiles).where(eq(profiles.id, uid));
}

// ─── Wallet ───────────────────────────────────────────────────────────────────

export async function getWalletBalanceTokens(seekerId: string): Promise<number> {
  const [row] = await db
    .select({
      balance: sql<number>`coalesce(sum(case
        when ${walletLedger.ledgerUnit} in ('usd_legacy', 'plan_tokens') then 0
        when ${walletLedger.entryType} = 'credit' then ${walletLedger.amountCents}
        else -${walletLedger.amountCents}
      end), 0)::int`,
    })
    .from(walletLedger)
    .where(eq(walletLedger.seekerId, seekerId));
  return Number(row?.balance ?? 0);
}

/** @deprecated Use getWalletBalanceTokens — wallet now stores HIDI tokens. */
export async function getWalletBalanceCents(seekerId: string): Promise<number> {
  return getWalletBalanceTokens(seekerId);
}

export async function listWalletLedger(seekerId: string, limit = 50) {
  return db
    .select()
    .from(walletLedger)
    .where(eq(walletLedger.seekerId, seekerId))
    .orderBy(desc(walletLedger.createdAt))
    .limit(Math.min(limit, 200));
}

export async function hasTokenSpendReference(seekerId: string, spendKey: string): Promise<boolean> {
  const [row] = await db
    .select({ id: walletLedger.id })
    .from(walletLedger)
    .where(
      and(
        eq(walletLedger.seekerId, seekerId),
        or(
          eq(walletLedger.referenceId, `${spendKey}:included`),
          eq(walletLedger.referenceId, `${spendKey}:purchased`)
        )
      )
    )
    .limit(1);
  return Boolean(row);
}

export async function addWalletLedgerEntry(opts: {
  seekerId: string;
  entryType: "credit" | "debit";
  amountCents: number;
  currency?: string;
  ledgerUnit?: string;
  description?: string;
  referenceType?: string;
  referenceId?: string;
}) {
  // Idempotent when a stable provider reference is supplied (e.g. Stripe session id).
  if (opts.referenceType && opts.referenceId) {
    const existing = await db
      .select()
      .from(walletLedger)
      .where(
        and(
          eq(walletLedger.seekerId, opts.seekerId),
          eq(walletLedger.referenceType, opts.referenceType),
          eq(walletLedger.referenceId, opts.referenceId)
        )
      )
      .limit(1);
    if (existing[0]) return existing[0];
  }

  const [row] = await db
    .insert(walletLedger)
    .values({
      seekerId: opts.seekerId,
      entryType: opts.entryType,
      amountCents: opts.amountCents,
      currency: opts.currency || "USD",
      ledgerUnit: opts.ledgerUnit || "tokens",
      description: opts.description || null,
      referenceType: opts.referenceType || null,
      referenceId: opts.referenceId || null,
    })
    .returning();
  return row;
}

// ─── Saved blueprints ─────────────────────────────────────────────────────────

export async function listSavedBlueprints(seekerId: string) {
  return db
    .select()
    .from(savedBlueprints)
    .where(eq(savedBlueprints.seekerId, seekerId))
    .orderBy(desc(savedBlueprints.createdAt));
}

export async function saveBlueprint(seekerId: string, blueprintId: string) {
  const [row] = await db
    .insert(savedBlueprints)
    .values({ seekerId, blueprintId })
    .onConflictDoNothing()
    .returning();
  if (row) return row;
  const existing = await db
    .select()
    .from(savedBlueprints)
    .where(and(eq(savedBlueprints.seekerId, seekerId), eq(savedBlueprints.blueprintId, blueprintId)))
    .limit(1);
  return existing[0]!;
}

export async function unsaveBlueprint(seekerId: string, blueprintId: string) {
  await db
    .delete(savedBlueprints)
    .where(and(eq(savedBlueprints.seekerId, seekerId), eq(savedBlueprints.blueprintId, blueprintId)));
}

// ─── Payouts / earnings ───────────────────────────────────────────────────────

export async function getEarnerEarningsSummary(earnerId: string) {
  const salesRows = await db.select().from(sales).where(eq(sales.earnerId, earnerId));
  let grossCents = 0;
  for (const s of salesRows) {
    grossCents += Math.round(Number(s.amount) * 100);
  }

  const escrowRows = await db.select().from(escrow).where(eq(escrow.guideId, earnerId));
  let heldCents = 0;
  let releasedCents = 0;
  let platformFeeCents = 0;
  for (const e of escrowRows) {
    platformFeeCents += e.platformFeeCents;
    if (e.status === "released") releasedCents += e.earnerPayoutCents;
    else heldCents += e.earnerPayoutCents;
  }

  const payoutRows = await db
    .select()
    .from(payoutRequests)
    .where(eq(payoutRequests.earnerId, earnerId));

  let paidOutCents = 0;
  let pendingPayoutCents = 0;
  for (const p of payoutRows) {
    if (p.status === "paid") paidOutCents += p.amountCents;
    else if (p.status === "pending" || p.status === "approved") pendingPayoutCents += p.amountCents;
  }

  const availableCents = Math.max(0, releasedCents - paidOutCents - pendingPayoutCents);

  return {
    grossCents,
    heldCents,
    releasedCents,
    platformFeeCents,
    availableCents,
    paidOutCents,
    pendingPayoutCents,
    salesCount: salesRows.length,
  };
}

export async function getSeekerSpendingSummary(seekerId: string) {
  const [salesRows, escrowRows, walletBalanceCents, [entCount], engRows, [savedCountRow]] =
    await Promise.all([
      db.select().from(sales).where(eq(sales.seekerId, seekerId)),
      db.select().from(escrow).where(eq(escrow.seekerId, seekerId)),
      getWalletBalanceCents(seekerId),
      db.select({ count: count() }).from(entitlements).where(eq(entitlements.seekerId, seekerId)),
      db.select().from(engagements).where(eq(engagements.seekerId, seekerId)),
      db.select({ count: count() }).from(savedBlueprints).where(eq(savedBlueprints.seekerId, seekerId)),
    ]);

  let totalSpentCents = 0;
  for (const s of salesRows) {
    totalSpentCents += Math.round(Number(s.amount) * 100);
  }

  let inEscrowCents = 0;
  for (const e of escrowRows) {
    if (e.status === "held_in_escrow") inEscrowCents += e.amountCents;
  }

  const unlockedCount = Number(entCount?.count ?? 0);
  const consultationCount = engRows.length;
  const activePipelineCount = engRows.filter(
    (e) => e.pipelineStage !== "visa_approved" && e.status !== "completed"
  ).length;
  const savedCount = Number(savedCountRow?.count ?? 0);

  return {
    totalSpentCents,
    walletBalanceCents,
    inEscrowCents,
    unlockedCount,
    consultationCount,
    activePipelineCount,
    savedCount,
  };
}

export async function getEscrowByPublicId(publicId: string) {
  const rows = await db.select().from(escrow).where(eq(escrow.publicId, publicId)).limit(1);
  return rows[0] || null;
}

export async function debitWalletForConsultation(opts: {
  seekerId: string;
  amountCents: number;
  earnerId: string;
  referenceId: string;
  description?: string;
}) {
  if (opts.amountCents <= 0) throw new Error("Amount must be positive");
  const balance = await getWalletBalanceCents(opts.seekerId);
  if (balance < opts.amountCents) {
    throw new Error("Insufficient leftover tokens for this hold. Book this session with card checkout.");
  }
  return addWalletLedgerEntry({
    seekerId: opts.seekerId,
    entryType: "debit",
    amountCents: opts.amountCents,
    description: opts.description || "Consultation booking hold",
    referenceType: "consultation_hold",
    referenceId: opts.referenceId,
  });
}

export async function listPayoutRequests(earnerId: string) {
  return db
    .select()
    .from(payoutRequests)
    .where(eq(payoutRequests.earnerId, earnerId))
    .orderBy(desc(payoutRequests.createdAt));
}

export async function createPayoutRequest(opts: {
  earnerId: string;
  amountCents: number;
  currency?: string;
  stripeAccountRef?: string;
  notes?: string;
}) {
  const summary = await getEarnerEarningsSummary(opts.earnerId);
  if (opts.amountCents <= 0) throw new Error("Amount must be positive");
  if (opts.amountCents > summary.availableCents) {
    throw new Error("Insufficient available balance for payout");
  }
  const [row] = await db
    .insert(payoutRequests)
    .values({
      earnerId: opts.earnerId,
      amountCents: opts.amountCents,
      currency: opts.currency || "USD",
      status: "pending",
      stripeAccountRef: opts.stripeAccountRef || null,
      notes: opts.notes || null,
    })
    .returning();
  return row;
}

// ─── Lawyer inquiries ─────────────────────────────────────────────────────────

export async function listInquiriesForUser(
  userId: string,
  role: "seeker" | "legal_partner"
) {
  if (role === "legal_partner") {
    const rows = await db
      .select({
        inquiry: lawyerInquiries,
        seekerName: profiles.fullName,
        seekerEmail: profiles.email,
      })
      .from(lawyerInquiries)
      .leftJoin(profiles, eq(lawyerInquiries.seekerId, profiles.id))
      .where(or(eq(lawyerInquiries.lawyerId, userId), sql`${lawyerInquiries.lawyerId} IS NULL`))
      .orderBy(desc(lawyerInquiries.createdAt));
    return rows.map((r) => ({
      ...r.inquiry,
      seekerName: r.seekerName,
      seekerEmail: r.seekerEmail,
    }));
  }
  return db
    .select()
    .from(lawyerInquiries)
    .where(eq(lawyerInquiries.seekerId, userId))
    .orderBy(desc(lawyerInquiries.createdAt));
}

export async function createInquiry(opts: {
  seekerId: string;
  lawyerId?: string;
  corridor?: string;
  subject?: string;
  message: string;
  blueprintId?: string;
}) {
  const fullMessage = opts.blueprintId
    ? `[Blueprint: ${opts.blueprintId}]\n${opts.message}`
    : opts.message;
  const [row] = await db
    .insert(lawyerInquiries)
    .values({
      seekerId: opts.seekerId,
      lawyerId: opts.lawyerId || null,
      corridor: opts.corridor || null,
      subject: opts.subject || null,
      message: fullMessage,
      status: "open",
    })
    .returning();
  return row;
}

export async function listLegalPartners(corridor?: string) {
  const rows = await db
    .select({
      id: profiles.id,
      fullName: profiles.fullName,
      currentCompany: profiles.currentCompany,
      profileVerified: profiles.profileVerified,
      onboardingData: profiles.onboardingData,
    })
    .from(profiles)
    .where(eq(profiles.accountType, "legal_partner"))
    .orderBy(desc(profiles.profileVerified))
    .limit(100);

  const corridorLower = corridor?.toLowerCase() || "";

  return rows
    .map((r) => {
      const od = (r.onboardingData || {}) as Record<string, unknown>;
      const corridors = Array.isArray(od.corridors)
        ? (od.corridors as string[])
        : od.jurisdiction
          ? [String(od.jurisdiction)]
          : [];
      return {
        id: r.id,
        full_name: r.fullName,
        firm_name: (od.firm_name as string) || r.currentCompany || null,
        jurisdiction: (od.jurisdiction as string) || null,
        corridors,
        profile_verified: r.profileVerified || false,
        bio: (od.bio as string) || null,
      };
    })
    .filter((l) => {
      if (!corridorLower) return true;
      const hay = [
        l.jurisdiction,
        l.firm_name,
        ...l.corridors,
        l.full_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(corridorLower) || corridorLower.split(/\s+/).some((w) => hay.includes(w));
    });
}

export async function updateInquiryStatus(
  inquiryId: string,
  opts: { status: string; lawyerId?: string }
) {
  const [row] = await db
    .update(lawyerInquiries)
    .set({
      status: opts.status,
      ...(opts.lawyerId ? { lawyerId: opts.lawyerId } : {}),
      updatedAt: new Date(),
    })
    .where(eq(lawyerInquiries.id, inquiryId))
    .returning();
  return row || null;
}

export async function getInquiryById(inquiryId: string) {
  const rows = await db
    .select()
    .from(lawyerInquiries)
    .where(eq(lawyerInquiries.id, inquiryId))
    .limit(1);
  return rows[0] || null;
}

// ─── Verification ─────────────────────────────────────────────────────────────

export async function getLatestVerification(earnerId: string) {
  const rows = await db
    .select()
    .from(verificationSubmissions)
    .where(eq(verificationSubmissions.earnerId, earnerId))
    .orderBy(desc(verificationSubmissions.createdAt))
    .limit(1);
  return rows[0] || null;
}

export async function submitVerification(opts: {
  earnerId: string;
  linkedinUrl?: string;
  cvDocumentUrl?: string;
  calendlyUrl?: string;
  bio?: string;
  documentUrls?: unknown;
}) {
  const [row] = await db
    .insert(verificationSubmissions)
    .values({
      earnerId: opts.earnerId,
      linkedinUrl: opts.linkedinUrl || null,
      cvDocumentUrl: opts.cvDocumentUrl || null,
      calendlyUrl: opts.calendlyUrl || null,
      bio: opts.bio || null,
      documentUrls: opts.documentUrls ?? null,
      status: "pending",
    })
    .returning();
  return row;
}

export async function listPendingVerifications(limit = 100) {
  return db
    .select({
      id: verificationSubmissions.id,
      earnerId: verificationSubmissions.earnerId,
      linkedinUrl: verificationSubmissions.linkedinUrl,
      cvDocumentUrl: verificationSubmissions.cvDocumentUrl,
      calendlyUrl: verificationSubmissions.calendlyUrl,
      bio: verificationSubmissions.bio,
      status: verificationSubmissions.status,
      reviewerNotes: verificationSubmissions.reviewerNotes,
      createdAt: verificationSubmissions.createdAt,
      fullName: profiles.fullName,
      email: profiles.email,
    })
    .from(verificationSubmissions)
    .leftJoin(profiles, eq(verificationSubmissions.earnerId, profiles.id))
    .where(eq(verificationSubmissions.status, "pending"))
    .orderBy(desc(verificationSubmissions.createdAt))
    .limit(Math.min(limit, 200));
}

export async function reviewVerification(opts: {
  id: string;
  status: "approved" | "rejected";
  reviewerNotes?: string;
}) {
  const [row] = await db
    .update(verificationSubmissions)
    .set({
      status: opts.status,
      reviewerNotes: opts.reviewerNotes || null,
      updatedAt: new Date(),
    })
    .where(eq(verificationSubmissions.id, opts.id))
    .returning();
  if (!row) return null;

  if (opts.status === "approved") {
    await db
      .update(profiles)
      .set({
        profileVerified: true,
        badgeVisible: true,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, row.earnerId));
  } else {
    await db
      .update(profiles)
      .set({
        profileVerified: false,
        badgeVisible: false,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, row.earnerId));
  }
  return row;
}

export async function releaseEscrowForEngagement(engagementId: string) {
  const publicId = `eng_${engagementId}`;
  return releaseEscrowRecord(publicId);
}

export async function listEntitlementsDetailed(seekerId: string) {
  return db
    .select()
    .from(entitlements)
    .where(eq(entitlements.seekerId, seekerId))
    .orderBy(desc(entitlements.createdAt));
}

export async function listPublicEarners(limit = 50) {
  const rows = await db
    .select({
      id: profiles.id,
      fullName: profiles.fullName,
      currentCompany: profiles.currentCompany,
      profileVerified: profiles.profileVerified,
      badgeVisible: profiles.badgeVisible,
      successScore: profiles.successScore,
      onboardingData: profiles.onboardingData,
      consultationRateCents: profiles.consultationRateCents,
      schedulingUrl: profiles.schedulingUrl,
      acceptingBookings: profiles.acceptingBookings,
    })
    .from(profiles)
    .where(eq(profiles.accountType, "earner"))
    .orderBy(desc(profiles.successScore))
    .limit(Math.min(limit, 100));
  return rows;
}

export async function updatePayoutRequestStatus(
  payoutId: string,
  opts: { status: string; notes?: string }
) {
  const [row] = await db
    .update(payoutRequests)
    .set({
      status: opts.status,
      ...(opts.notes !== undefined ? { notes: opts.notes } : {}),
      processedAt: ["paid", "rejected", "approved"].includes(opts.status) ? new Date() : undefined,
    })
    .where(eq(payoutRequests.id, payoutId))
    .returning();
  return row || null;
}

export async function getPayoutById(payoutId: string) {
  const rows = await db.select().from(payoutRequests).where(eq(payoutRequests.id, payoutId)).limit(1);
  return rows[0] || null;
}

export async function listAllPendingPayouts() {
  const rows = await db
    .select({
      payout: payoutRequests,
      earnerName: profiles.fullName,
      earnerEmail: profiles.email,
      stripeConnectAccountId: profiles.stripeConnectAccountId,
    })
    .from(payoutRequests)
    .leftJoin(profiles, eq(payoutRequests.earnerId, profiles.id))
    .where(inArray(payoutRequests.status, ["pending", "approved"]))
    .orderBy(desc(payoutRequests.createdAt));
  return rows.map((r) => ({
    ...r.payout,
    earnerName: r.earnerName,
    earnerEmail: r.earnerEmail,
    stripeConnectAccountId: r.stripeConnectAccountId,
  }));
}

export async function setStripeConnectAccountId(earnerId: string, accountId: string) {
  const [row] = await db
    .update(profiles)
    .set({ stripeConnectAccountId: accountId, updatedAt: new Date() })
    .where(eq(profiles.id, earnerId))
    .returning();
  return row || null;
}

function conversationPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export async function getOrCreateConversation(opts: {
  userId: string;
  otherUserId: string;
  subject?: string;
  blueprintId?: string;
  contextLabel?: string;
}) {
  const [a, b] = conversationPair(opts.userId, opts.otherUserId);
  const existing = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.participantA, a), eq(conversations.participantB, b)))
    .limit(1);
  if (existing[0]) {
    if (opts.blueprintId || opts.contextLabel || opts.subject) {
      await db
        .update(conversations)
        .set({
          blueprintId: opts.blueprintId ?? existing[0].blueprintId,
          contextLabel: opts.contextLabel ?? existing[0].contextLabel,
          subject: opts.subject ?? existing[0].subject,
        })
        .where(eq(conversations.id, existing[0].id));
      const [updated] = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, existing[0].id))
        .limit(1);
      if (updated) return updated;
    }
    return existing[0];
  }

  const [row] = await db
    .insert(conversations)
    .values({
      participantA: a,
      participantB: b,
      subject: opts.subject || null,
      blueprintId: opts.blueprintId || null,
      contextLabel: opts.contextLabel || null,
    })
    .onConflictDoNothing()
    .returning();
  if (row) return row;
  const again = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.participantA, a), eq(conversations.participantB, b)))
    .limit(1);
  return again[0]!;
}

export async function listConversationsForUser(userId: string) {
  return db
    .select()
    .from(conversations)
    .where(or(eq(conversations.participantA, userId), eq(conversations.participantB, userId)))
    .orderBy(desc(conversations.lastMessageAt))
    .limit(100);
}

export async function listMessages(conversationId: string, limit = 100) {
  return db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, conversationId))
    .orderBy(desc(chatMessages.createdAt))
    .limit(Math.min(limit, 200));
}

export async function sendChatMessage(opts: {
  conversationId: string;
  senderId: string;
  body: string;
}) {
  const [msg] = await db
    .insert(chatMessages)
    .values({
      conversationId: opts.conversationId,
      senderId: opts.senderId,
      body: opts.body.trim(),
    })
    .returning();
  await db
    .update(conversations)
    .set({ lastMessageAt: new Date() })
    .where(eq(conversations.id, opts.conversationId));
  return msg;
}

export async function getConversationById(id: string) {
  const rows = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
  return rows[0] || null;
}

export async function logAdminAction(opts: {
  actorEmail: string;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}) {
  await db.insert(adminAuditLog).values({
    actorEmail: opts.actorEmail,
    action: opts.action,
    targetType: opts.targetType || null,
    targetId: opts.targetId || null,
    metadata: opts.metadata || {},
  });
}

export async function createNotification(opts: {
  userId: string;
  type: string;
  title: string;
  body?: string;
  metadata?: Record<string, unknown>;
}) {
  const [row] = await db
    .insert(notifications)
    .values({
      userId: opts.userId,
      type: opts.type,
      title: opts.title,
      body: opts.body || null,
      metadata: opts.metadata || {},
    })
    .returning();
  return row;
}

export async function listNotificationsForUser(userId: string, limit = 20) {
  const [rows, [unread]] = await Promise.all([
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(Math.min(limit, 50)),
    db
      .select({ c: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.read, false))),
  ]);
  return { rows, unreadCount: Number(unread?.c || 0) };
}

export async function markNotificationsRead(userId: string, ids?: string[]) {
  const conditions = [eq(notifications.userId, userId), eq(notifications.read, false)];
  if (ids && ids.length) conditions.push(inArray(notifications.id, ids));
  await db.update(notifications).set({ read: true }).where(and(...conditions));
}

// ─── Earner performance ───────────────────────────────────────────────────────

export async function recordBlueprintView(blueprintId: string) {
  await db
    .update(intakeBlueprints)
    .set({ viewCount: sql`${intakeBlueprints.viewCount} + 1` })
    .where(eqIntakeBlueprintId(blueprintId));
}

/** Per-listing numbers an earner can act on, plus a 6-month gross trend. */
export async function getEarnerBlueprintPerformance(earnerId: string) {
  const [blueprints, salesRows, saveRows, workspaceRows] = await Promise.all([
    db
      .select({
        id: intakeBlueprints.id,
        title: intakeBlueprints.title,
        roleTitle: intakeBlueprints.roleTitle,
        targetCountry: intakeBlueprints.targetCountry,
        status: intakeBlueprints.status,
        tokenPrice: intakeBlueprints.tokenPrice,
        viewCount: intakeBlueprints.viewCount,
        createdAt: intakeBlueprints.createdAt,
      })
      .from(intakeBlueprints)
      .where(eq(intakeBlueprints.earnerId, earnerId)),
    db
      .select({ blueprintId: sales.blueprintId, amount: sales.amount, createdAt: sales.createdAt })
      .from(sales)
      .where(eq(sales.earnerId, earnerId)),
    db
      .select({ blueprintId: savedBlueprints.blueprintId, c: count() })
      .from(savedBlueprints)
      .innerJoin(intakeBlueprints, sql`${savedBlueprints.blueprintId}::uuid = ${intakeBlueprints.id}`)
      .where(eq(intakeBlueprints.earnerId, earnerId))
      .groupBy(savedBlueprints.blueprintId),
    db
      .select({ blueprintId: blueprintWorkspaces.blueprintId, c: count() })
      .from(blueprintWorkspaces)
      .innerJoin(intakeBlueprints, sql`${blueprintWorkspaces.blueprintId}::uuid = ${intakeBlueprints.id}`)
      .where(eq(intakeBlueprints.earnerId, earnerId))
      .groupBy(blueprintWorkspaces.blueprintId),
  ]);

  const savesBy = new Map(saveRows.map((r) => [r.blueprintId, Number(r.c)]));
  const workspacesBy = new Map(workspaceRows.map((r) => [r.blueprintId, Number(r.c)]));
  const salesBy = new Map<string, { count: number; grossCents: number; lastAt: Date | null }>();
  for (const s of salesRows) {
    const cur = salesBy.get(s.blueprintId) || { count: 0, grossCents: 0, lastAt: null };
    cur.count += 1;
    cur.grossCents += Math.round(Number(s.amount) * 100);
    if (s.createdAt && (!cur.lastAt || s.createdAt > cur.lastAt)) cur.lastAt = s.createdAt;
    salesBy.set(s.blueprintId, cur);
  }

  const months: { month: string; grossCents: number; sales: number }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push({ month: d.toISOString().slice(0, 7), grossCents: 0, sales: 0 });
  }
  const monthIdx = new Map(months.map((m, i) => [m.month, i]));
  for (const s of salesRows) {
    const key = s.createdAt?.toISOString().slice(0, 7);
    const idx = key ? monthIdx.get(key) : undefined;
    if (idx === undefined) continue;
    months[idx].grossCents += Math.round(Number(s.amount) * 100);
    months[idx].sales += 1;
  }

  return {
    blueprints: blueprints.map((b) => {
      const s = salesBy.get(b.id) || { count: 0, grossCents: 0, lastAt: null };
      const views = Number(b.viewCount || 0);
      return {
        blueprint_id: b.id,
        title: b.title || b.roleTitle || "Blueprint",
        destination_country: b.targetCountry,
        status: b.status,
        price: Number(b.tokenPrice || 0),
        views,
        saves: savesBy.get(b.id) || 0,
        sales: s.count,
        gross_cents: s.grossCents,
        workspaces_opened: workspacesBy.get(b.id) || 0,
        conversion_pct: views > 0 ? Math.round((s.count / views) * 1000) / 10 : null,
        last_sale_at: s.lastAt,
        created_at: b.createdAt,
      };
    }),
    months,
  };
}

// ─── Routes: the connection between seekers and earners ───────────────────────

/** Route from a blueprint row (reviewed submission origin + target country + track). */
export function routeOfBlueprintRow(b: typeof intakeBlueprints.$inferSelect): Route {
  const submission = (b.submission && typeof b.submission === "object" ? b.submission : {}) as { origin_country?: string };
  return blueprintRoute({
    target_country: b.targetCountry,
    industry_track: b.industryTrack,
    submission: { origin_country: submission.origin_country },
  });
}

/** Seeker's selected route from their profile, or null when they have not chosen one. */
export async function getSeekerRoute(seekerId: string): Promise<Route | null> {
  const profile = await getProfileById(seekerId);
  if (!profile) return null;
  const route = seekerRouteFromOnboarding(profile.onboardingData);
  return hasRoute(route) ? route : null;
}

/**
 * Every route an earner can credibly guide on: their own relocation plus each
 * live blueprint. Pending/rejected listings do not count until approved.
 */
export async function getEarnerRoutes(earnerId: string): Promise<Route[]> {
  const map = await getRoutesForEarners([earnerId]);
  return map.get(earnerId) || [];
}

export async function getRoutesForEarners(earnerIds: string[]): Promise<Map<string, Route[]>> {
  const out = new Map<string, Route[]>();
  if (!earnerIds.length) return out;
  const [profs, bps] = await Promise.all([
    db.select({ id: profiles.id, onboardingData: profiles.onboardingData }).from(profiles).where(inArray(profiles.id, earnerIds)),
    db
      .select()
      .from(intakeBlueprints)
      .where(and(inArray(intakeBlueprints.earnerId, earnerIds), eq(intakeBlueprints.status, "active"))),
  ]);
  for (const p of profs) {
    const own = earnerProfileRoute(p.onboardingData);
    out.set(p.id, hasRoute(own) ? [own] : []);
  }
  for (const b of bps) {
    const list = out.get(b.earnerId) || [];
    list.push(routeOfBlueprintRow(b));
    out.set(b.earnerId, list);
  }
  for (const [id, list] of out) out.set(id, dedupeRoutes(list));
  return out;
}

/**
 * How many seekers have selected each of the earner's routes. Counts profiles
 * whose onboarding destination matches; origin/track are then matched in JS so
 * aliases ("UK" vs "United Kingdom") resolve the same way as everywhere else.
 */
export async function getRouteDemand(routes: Route[]): Promise<{ route: Route; seekers: number; exact: number }[]> {
  if (!routes.length) return [];
  const destinations = dedupeRoutes(routes).map((r) => r.destination.toLowerCase());
  const seekers = await db
    .select({ onboardingData: profiles.onboardingData })
    .from(profiles)
    .where(
      and(
        eq(profiles.accountType, "seeker"),
        inArray(
          sql`lower(coalesce(${profiles.onboardingData}->>'destination_country', ${profiles.onboardingData}->>'destinationCountry', ${profiles.onboardingData}->>'destination', ''))`,
          destinations
        )
      )
    )
    .limit(5000);
  const seekerRoutes = seekers.map((s) => seekerRouteFromOnboarding(s.onboardingData)).filter(hasRoute);
  return dedupeRoutes(routes).map((route) => {
    let corridor = 0;
    let exact = 0;
    for (const sr of seekerRoutes) {
      const lvl = routeMatch(sr, route);
      if (lvl === "exact") {
        exact += 1;
        corridor += 1;
      } else if (lvl === "corridor") corridor += 1;
    }
    return { route, seekers: corridor, exact };
  });
}

/** Seeker ids whose selected route is on the given route (used for "new on your route" pings). */
export async function listSeekerIdsOnRoute(route: Route, limit = 500): Promise<string[]> {
  if (!hasRoute(route)) return [];
  const rows = await db
    .select({ id: profiles.id, onboardingData: profiles.onboardingData })
    .from(profiles)
    .where(
      and(
        eq(profiles.accountType, "seeker"),
        sql`lower(coalesce(${profiles.onboardingData}->>'destination_country', ${profiles.onboardingData}->>'destinationCountry', ${profiles.onboardingData}->>'destination', '')) = ${route.destination.toLowerCase()}`
      )
    )
    .limit(limit);
  return rows.filter((r) => isOnRoute(routeMatch(seekerRouteFromOnboarding(r.onboardingData), route))).map((r) => r.id);
}

export async function notifySeekersOfNewBlueprint(b: typeof intakeBlueprints.$inferSelect) {
  const route = routeOfBlueprintRow(b);
  const ids = await listSeekerIdsOnRoute(route);
  if (!ids.length) return 0;
  const title = b.title || b.roleTitle || "A new blueprint";
  await db.insert(notifications).values(
    ids.map((userId) => ({
      userId,
      type: "route_blueprint_published",
      title: `New on your route: ${title}`,
      body: `${routeLabel(route)} — a verified earner just published how they got hired.`,
      metadata: { blueprint_id: b.id },
    }))
  );
  return ids.length;
}

// ─── Consultation availability & decisions ────────────────────────────────────

export async function setAcceptingBookings(earnerId: string, accepting: boolean) {
  await db
    .update(profiles)
    .set({ acceptingBookings: accepting, updatedAt: new Date() })
    .where(eq(profiles.id, earnerId));
}

/** Point the wallet hold at the engagement so a decline can refund it precisely. */
export async function linkWalletHoldToEngagement(holdRef: string, engagementId: string) {
  await db
    .update(walletLedger)
    .set({ referenceId: `eng_${engagementId}` })
    .where(and(eq(walletLedger.referenceType, "consultation_hold"), eq(walletLedger.referenceId, holdRef)));
}

/**
 * Earner accepts a booking. Only pending consultations can be accepted; the
 * seeker is told and the escrow (if any) stays held until completion.
 */
export async function acceptConsultation(engagementId: string, earnerId: string) {
  const [row] = await db
    .update(engagements)
    .set({ status: "accepted" })
    .where(
      and(
        eq(engagements.id, engagementId),
        eq(engagements.earnerId, earnerId),
        inArray(engagements.status, ["pending", "active"])
      )
    )
    .returning();
  if (!row) return null;
  const earner = await getProfileById(earnerId);
  await createNotification({
    userId: row.seekerId,
    type: "consultation_accepted",
    title: `${earner?.fullName || "Your earner"} accepted your session`,
    body: row.schedulingUrl ? "Pick a time using their scheduling link in Consultations." : "They'll message you to arrange a time.",
    metadata: { engagement_id: row.id },
  });
  return row;
}

/**
 * Earner declines. Wallet-paid holds are credited straight back; card-paid
 * holds are flagged for an admin refund because we hold no charge reference.
 */
export async function declineConsultation(engagementId: string, earnerId: string, reason?: string) {
  const [row] = await db
    .update(engagements)
    .set({ status: "declined" })
    .where(
      and(
        eq(engagements.id, engagementId),
        eq(engagements.earnerId, earnerId),
        inArray(engagements.status, ["pending", "active", "accepted"])
      )
    )
    .returning();
  if (!row) return null;

  const publicId = `eng_${row.id}`;
  const [escrowRow] = await db.select().from(escrow).where(eq(escrow.publicId, publicId)).limit(1);
  let refund: "wallet" | "manual" | "none" = "none";

  if (escrowRow && escrowRow.status === "held_in_escrow") {
    const [hold] = await db
      .select()
      .from(walletLedger)
      .where(
        and(
          eq(walletLedger.seekerId, row.seekerId),
          eq(walletLedger.referenceType, "consultation_hold"),
          eq(walletLedger.referenceId, publicId)
        )
      )
      .limit(1);
    if (hold) {
      await addWalletLedgerEntry({
        seekerId: row.seekerId,
        entryType: "credit",
        amountCents: hold.amountCents,
        ledgerUnit: hold.ledgerUnit || "tokens",
        description: "Consultation declined — hold returned",
        referenceType: "consultation_refund",
        referenceId: publicId,
      });
      refund = "wallet";
    } else {
      refund = "manual";
    }
    await db
      .update(escrow)
      .set({ status: refund === "wallet" ? "refunded" : "refund_pending" })
      .where(eq(escrow.publicId, publicId));
  }

  await db
    .update(earnerPayoutLedger)
    .set({ status: "void" })
    .where(
      and(
        eq(earnerPayoutLedger.sourceType, "consultation"),
        eq(earnerPayoutLedger.sourceId, row.id),
        inArray(earnerPayoutLedger.status, ["pending_hold", "eligible"])
      )
    );

  const earner = await getProfileById(earnerId);
  await createNotification({
    userId: row.seekerId,
    type: "consultation_declined",
    title: `${earner?.fullName || "Your earner"} can't take this session`,
    body: [
      reason?.trim() || null,
      refund === "wallet"
        ? "Your tokens have been returned to your wallet."
        : refund === "manual"
          ? "Your payment will be refunded by the HIDI team."
          : null,
    ]
      .filter(Boolean)
      .join(" "),
    metadata: { engagement_id: row.id, refund },
  });

  return { row, refund };
}

export async function getAdminOverviewStats() {
  const now = new Date();
  const d7 = new Date(now.getTime() - 7 * 86400000);
  const d30 = new Date(now.getTime() - 30 * 86400000);

  const [pendingVerifications] = await db
    .select({ c: count() })
    .from(verificationSubmissions)
    .where(eq(verificationSubmissions.status, "pending"));
  const [pendingBlueprints] = await db
    .select({ c: count() })
    .from(intakeBlueprints)
    .where(eq(intakeBlueprints.status, "pending"));
  const [pendingPayouts] = await db
    .select({ c: count() })
    .from(payoutRequests)
    .where(inArray(payoutRequests.status, ["pending", "approved"]));
  const [activeSubscribers] = await db
    .select({ c: count() })
    .from(profiles)
    .where(eq(profiles.subscriptionStatus, "plus_subscriber"));
  const [openEngagements] = await db
    .select({ c: count() })
    .from(engagements)
    .where(inArray(engagements.status, ["pending", "active", "pending_payment"]));

  const sales7 = await db
    .select({ total: sql<string>`coalesce(sum(${sales.amount}), 0)` })
    .from(sales)
    .where(sql`${sales.createdAt} >= ${d7}`);
  const sales30 = await db
    .select({ total: sql<string>`coalesce(sum(${sales.amount}), 0)` })
    .from(sales)
    .where(sql`${sales.createdAt} >= ${d30}`);

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const [usersTotal] = await db.select({ c: count() }).from(profiles);
  const roleCounts = await db
    .select({ role: profiles.accountType, c: count() })
    .from(profiles)
    .groupBy(profiles.accountType);
  const [usersToday] = await db
    .select({ c: count() })
    .from(profiles)
    .where(gte(profiles.createdAt, startOfToday));
  const [users7] = await db.select({ c: count() }).from(profiles).where(gte(profiles.createdAt, d7));
  const [users30] = await db.select({ c: count() }).from(profiles).where(gte(profiles.createdAt, d30));

  const recentSales = await db
    .select({
      id: sales.id,
      amount: sales.amount,
      blueprintId: sales.blueprintId,
      blueprintTitle: sales.blueprintTitle,
      provider: sales.provider,
      seekerId: sales.seekerId,
      createdAt: sales.createdAt,
      seekerEmail: profiles.email,
    })
    .from(sales)
    .leftJoin(profiles, eq(sales.seekerId, profiles.id))
    .orderBy(desc(sales.createdAt))
    .limit(10);

  return {
    pending_verifications: Number(pendingVerifications?.c || 0),
    pending_blueprints: Number(pendingBlueprints?.c || 0),
    pending_payouts: Number(pendingPayouts?.c || 0),
    active_subscribers: Number(activeSubscribers?.c || 0),
    open_engagements: Number(openEngagements?.c || 0),
    revenue_7d: Number(sales7[0]?.total || 0),
    revenue_30d: Number(sales30[0]?.total || 0),
    users_total: Number(usersTotal?.c || 0),
    users_seekers: Number(roleCounts.find((r) => r.role === "seeker")?.c || 0),
    users_earners: Number(roleCounts.find((r) => r.role === "earner")?.c || 0),
    users_legal: Number(roleCounts.find((r) => r.role === "legal_partner")?.c || 0),
    users_today: Number(usersToday?.c || 0),
    users_7d: Number(users7?.c || 0),
    users_30d: Number(users30?.c || 0),
    recent_sales: recentSales.map((s) => ({
      id: s.id,
      amount: Number(s.amount),
      blueprint_id: s.blueprintId,
      blueprint_title: s.blueprintTitle,
      provider: s.provider,
      seeker_id: s.seekerId,
      seeker_email: s.seekerEmail,
      created_at: s.createdAt,
    })),
  };
}

export async function listAdminSales(opts: { limit?: number; offset?: number; productFilter?: string }) {
  const limit = Math.min(opts.limit || 50, 200);
  const offset = opts.offset || 0;
  let query = db
    .select({
      sale: sales,
      seekerEmail: profiles.email,
      seekerName: profiles.fullName,
    })
    .from(sales)
    .leftJoin(profiles, eq(sales.seekerId, profiles.id))
    .orderBy(desc(sales.createdAt))
    .limit(limit)
    .offset(offset);

  const rows = await query;
  let filtered = rows;
  if (opts.productFilter) {
    filtered = rows.filter((r) => r.sale.blueprintId.includes(opts.productFilter!));
  }
  return filtered.map((r) => ({
    id: r.sale.id,
    amount: Number(r.sale.amount),
    blueprint_id: r.sale.blueprintId,
    blueprint_title: r.sale.blueprintTitle,
    provider: r.sale.provider,
    seeker_id: r.sale.seekerId,
    seeker_email: r.seekerEmail,
    seeker_name: r.seekerName,
    created_at: r.sale.createdAt,
  }));
}

export async function listAdminSubscriptions() {
  const rows = await db
    .select()
    .from(profiles)
    .where(eq(profiles.subscriptionStatus, "plus_subscriber"))
    .orderBy(desc(profiles.updatedAt));

  const results = await Promise.all(
    rows.map(async (profile) => {
      const [countRow] = await db
        .select({ count: count() })
        .from(entitlements)
        .where(eq(entitlements.seekerId, profile.id));
      return {
        user_id: profile.id,
        email: profile.email,
        full_name: profile.fullName,
        stripe_customer_id: profile.stripeCustomerId,
        stripe_subscription_id: profile.stripeSubscriptionId,
        subscription_period_end: profile.subscriptionPeriodEnd,
        subscription_plan: profile.subscriptionPlan,
        cancel_at_period_end: profile.cancelAtPeriodEnd,
        entitlements_count: Number(countRow?.count ?? 0),
        updated_at: profile.updatedAt,
      };
    })
  );
  return results;
}

export type AdminUserListQuery = {
  q?: string;
  role?: string;
  from?: string;
  to?: string;
  onboarded?: string;
  limit?: number;
  offset?: number;
};

function corridorFromOnboarding(data: unknown) {
  const d = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const origin = String(d.origin_country || d.originCountry || "").trim();
  const destination = String(d.destination_country || d.destinationCountry || d.currentCountry || "").trim();
  const track = String(d.industry_track || d.industryTrack || d.track || "").trim();
  return {
    origin: origin || null,
    destination: destination || null,
    track: track || null,
  };
}

function parseDayStart(raw: string): Date | null {
  if (!raw) return null;
  const d = new Date(`${raw}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseDayEnd(raw: string): Date | null {
  if (!raw) return null;
  const d = new Date(`${raw}T23:59:59.999`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function searchAdminUsers(opts: AdminUserListQuery) {
  const q = (opts.q || "").trim().toLowerCase();
  const role = opts.role && opts.role !== "all" ? opts.role : "";
  const from = parseDayStart(opts.from || "");
  const to = parseDayEnd(opts.to || "");
  const onboarded = opts.onboarded === "yes" || opts.onboarded === "no" ? opts.onboarded : "";
  const limit = Math.min(200, Math.max(1, opts.limit || 50));
  const offset = Math.max(0, opts.offset || 0);

  const filters = [];
  if (q) {
    const term = `%${q}%`;
    filters.push(or(sql`lower(${profiles.email}) like ${term}`, sql`lower(${profiles.fullName}) like ${term}`));
  }
  if (role === "seeker" || role === "earner" || role === "legal_partner") {
    filters.push(eq(profiles.accountType, role));
  }
  if (from) filters.push(gte(profiles.createdAt, from));
  if (to) filters.push(lte(profiles.createdAt, to));
  if (onboarded === "yes") filters.push(eq(profiles.isFirstTimeOnboarding, false));
  if (onboarded === "no") filters.push(eq(profiles.isFirstTimeOnboarding, true));
  const where = filters.length ? and(...filters) : undefined;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d7 = new Date(now.getTime() - 7 * 86400000);
  const d30 = new Date(now.getTime() - 30 * 86400000);

  const [rows, countRow, roleCounts, todayRow, weekRow, monthRow] = await Promise.all([
    where
      ? db.select().from(profiles).where(where).orderBy(desc(profiles.createdAt)).limit(limit).offset(offset)
      : db.select().from(profiles).orderBy(desc(profiles.createdAt)).limit(limit).offset(offset),
    where
      ? db.select({ c: count() }).from(profiles).where(where)
      : db.select({ c: count() }).from(profiles),
    db.select({ role: profiles.accountType, c: count() }).from(profiles).groupBy(profiles.accountType),
    db.select({ c: count() }).from(profiles).where(gte(profiles.createdAt, startOfToday)),
    db.select({ c: count() }).from(profiles).where(gte(profiles.createdAt, d7)),
    db.select({ c: count() }).from(profiles).where(gte(profiles.createdAt, d30)),
  ]);

  const ids = rows.map((p) => p.id);
  const [entitlementRows, walletRows] = ids.length
    ? await Promise.all([
        db
          .select({ seekerId: entitlements.seekerId, c: count() })
          .from(entitlements)
          .where(inArray(entitlements.seekerId, ids))
          .groupBy(entitlements.seekerId),
        db
          .select({
            seekerId: walletLedger.seekerId,
            balance: sql<number>`coalesce(sum(case when ${walletLedger.entryType} = 'credit' then ${walletLedger.amountCents} else -${walletLedger.amountCents} end), 0)`,
          })
          .from(walletLedger)
          .where(inArray(walletLedger.seekerId, ids))
          .groupBy(walletLedger.seekerId),
      ])
    : [[], []];

  const unlockedBy = new Map(entitlementRows.map((r) => [r.seekerId, Number(r.c || 0)]));
  const walletBy = new Map(walletRows.map((r) => [r.seekerId, Number(r.balance || 0)]));
  const countByRole = Object.fromEntries(roleCounts.map((r) => [r.role, Number(r.c || 0)]));

  return {
    users: rows.map((p) => {
      const corridor = corridorFromOnboarding(p.onboardingData);
      return {
        id: p.id,
        email: p.email,
        full_name: p.fullName,
        account_type: p.accountType,
        subscription_status: p.subscriptionStatus,
        subscription_plan: p.subscriptionPlan,
        is_core_earner: Boolean(p.isCoreEarner),
        monthly_guarantee_amount_cents: p.monthlyGuaranteeAmountCents ?? null,
        unlocked_count: unlockedBy.get(p.id) || 0,
        wallet_balance_cents: walletBy.get(p.id) || 0,
        created_at: p.createdAt,
        is_first_time_onboarding: p.isFirstTimeOnboarding !== false,
        origin_country: corridor.origin,
        destination_country: corridor.destination,
        industry_track: corridor.track,
      };
    }),
    total: Number(countRow[0]?.c || 0),
    counts: {
      all: Object.values(countByRole).reduce((n, v) => n + v, 0),
      seeker: countByRole.seeker || 0,
      earner: countByRole.earner || 0,
      legal_partner: countByRole.legal_partner || 0,
    },
    recent: {
      today: Number(todayRow[0]?.c || 0),
      d7: Number(weekRow[0]?.c || 0),
      d30: Number(monthRow[0]?.c || 0),
    },
    limit,
    offset,
  };
}

export async function listAdminEngagements(limit = 100) {
  const seeker = alias(profiles, "seeker_profile");
  const earner = alias(profiles, "earner_profile");
  const rows = await db
    .select({
      engagement: engagements,
      seekerName: seeker.fullName,
      seekerEmail: seeker.email,
      earnerName: earner.fullName,
      earnerEmail: earner.email,
    })
    .from(engagements)
    .leftJoin(seeker, eq(engagements.seekerId, seeker.id))
    .leftJoin(earner, eq(engagements.earnerId, earner.id))
    .orderBy(desc(engagements.createdAt))
    .limit(Math.min(limit, 200));
  return rows.map((r) => ({
    id: r.engagement.id,
    seeker_id: r.engagement.seekerId,
    seeker_name: r.seekerName,
    seeker_email: r.seekerEmail,
    earner_id: r.engagement.earnerId,
    earner_name: r.earnerName,
    earner_email: r.earnerEmail,
    booking_type: r.engagement.bookingType,
    pipeline_stage: r.engagement.pipelineStage,
    status: r.engagement.status,
    scheduling_url: r.engagement.schedulingUrl,
    sale_id: r.engagement.saleId,
    gross_booking: Number(r.engagement.grossBooking || 0),
    created_at: r.engagement.createdAt,
    paid: Boolean(r.engagement.saleId) || r.engagement.bookingType === "insider_session",
  }));
}

export async function listAllPayoutsHistory(limit = 100) {
  const rows = await db
    .select({
      payout: payoutRequests,
      earnerName: profiles.fullName,
      earnerEmail: profiles.email,
      stripeConnectAccountId: profiles.stripeConnectAccountId,
    })
    .from(payoutRequests)
    .leftJoin(profiles, eq(payoutRequests.earnerId, profiles.id))
    .orderBy(desc(payoutRequests.createdAt))
    .limit(Math.min(limit, 200));
  return rows.map((r) => ({
    ...r.payout,
    earnerName: r.earnerName,
    earnerEmail: r.earnerEmail,
    stripeConnectAccountId: r.stripeConnectAccountId,
  }));
}

export async function listAllVerifications(limit = 100) {
  return db
    .select({
      id: verificationSubmissions.id,
      earnerId: verificationSubmissions.earnerId,
      status: verificationSubmissions.status,
      reviewerNotes: verificationSubmissions.reviewerNotes,
      createdAt: verificationSubmissions.createdAt,
      fullName: profiles.fullName,
      email: profiles.email,
      linkedinUrl: verificationSubmissions.linkedinUrl,
      cvDocumentUrl: verificationSubmissions.cvDocumentUrl,
      calendlyUrl: verificationSubmissions.calendlyUrl,
      bio: verificationSubmissions.bio,
    })
    .from(verificationSubmissions)
    .leftJoin(profiles, eq(verificationSubmissions.earnerId, profiles.id))
    .orderBy(desc(verificationSubmissions.createdAt))
    .limit(Math.min(limit, 200));
}

export async function createPendingInsiderEngagement(opts: {
  seekerId: string;
  earnerId: string;
  schedulingUrl?: string;
}) {
  const [row] = await db
    .insert(engagements)
    .values({
      seekerId: opts.seekerId,
      earnerId: opts.earnerId,
      status: "pending_payment",
      bookingType: "insider_session",
      pipelineStage: "corridor_match",
      schedulingUrl: opts.schedulingUrl || "",
      grossBooking: "119.00",
    })
    .returning();
  return row;
}

export async function activateInsiderEngagement(opts: {
  engagementId: string;
  saleId?: string;
  seekerId: string;
  grossBooking?: number;
}) {
  const [row] = await db
    .update(engagements)
    .set({
      status: "active",
      ...(opts.saleId ? { saleId: opts.saleId } : {}),
      pipelineStage: "one_on_one_call",
      grossBooking: String(
        (opts.grossBooking ?? CATALOG_ITEMS.insider_session.listPriceCents / 100).toFixed(2)
      ),
    })
    .where(and(eq(engagements.id, opts.engagementId), eq(engagements.seekerId, opts.seekerId)))
    .returning();
  return row || null;
}
