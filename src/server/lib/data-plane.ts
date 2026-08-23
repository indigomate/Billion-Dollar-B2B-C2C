import { and, count, desc, eq, inArray, lt, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import crypto from "crypto";
import { db } from "../../db/index";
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
  waitlist,
  walletLedger,
  conversations,
  chatMessages,
} from "../../db/schema";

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

const SERVER_PROTECTED_PROFILE_KEYS = new Set([
  "unlocked_blueprints",
  "subscription_status",
  "subscriptionStatus",
  "subscription_status",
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

export async function upsertProfile(
  id: string,
  data: {
    email: string;
    fullName?: string;
    accountType?: string;
    currentCompany?: string | null;
    isFirstTimeOnboarding?: boolean;
    onboardingData?: unknown;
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
        accountType: data.accountType || "seeker",
        currentCompany: data.currentCompany ?? null,
        isFirstTimeOnboarding: data.isFirstTimeOnboarding ?? true,
        onboardingData: data.onboardingData ?? null,
      })
      .returning();
    return created;
  }

  const [updated] = await db
    .update(profiles)
    .set({
      email: data.email.toLowerCase(),
      fullName: data.fullName ?? existing.fullName,
      accountType: data.accountType ?? existing.accountType,
      currentCompany: data.currentCompany !== undefined ? data.currentCompany : existing.currentCompany,
      isFirstTimeOnboarding:
        data.isFirstTimeOnboarding !== undefined
          ? data.isFirstTimeOnboarding
          : existing.isFirstTimeOnboarding,
      onboardingData: data.onboardingData !== undefined ? data.onboardingData : existing.onboardingData,
      updatedAt: new Date(),
    })
    .where(eq(profiles.id, id))
    .returning();
  return updated;
}

export async function setSubscriptionStatusPg(
  uid: string,
  status: "free" | "plus_subscriber"
): Promise<void> {
  await ensureProfileStub({ id: uid, email: `${uid}@hidijobs.local`, fullName: "HIDI User" });
  await db
    .update(profiles)
    .set({ subscriptionStatus: status, updatedAt: new Date() })
    .where(eq(profiles.id, uid));
}

export async function grantBlueprintEntitlementPg(opts: {
  seekerId: string;
  earnerId: string;
  blueprintId: string;
  blueprintTitle: string;
  amount: number;
  currency?: string;
  provider: "paddle" | "stripe" | "sandbox" | "wallet";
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
  const [row] = await db
    .select({ id: entitlements.id })
    .from(entitlements)
    .where(and(eq(entitlements.seekerId, seekerId), eq(entitlements.blueprintId, blueprintId)))
    .limit(1);
  return Boolean(row);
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
    .where(eq(intakeBlueprints.id, blueprintId))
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
export type WorkspaceDeadline = { id: string; title: string; due_date: string; done: boolean };
export type WorkspaceContact = { id: string; name: string; role: string; email: string; notes: string };
export type WorkspaceDocLink = { id: string; label: string; url: string };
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
  return {
    notes: row.notes || "",
    checklist,
    ai_summary: row.aiSummary || null,
    ai_chat: aiChat,
    folder_label: row.folderLabel || null,
    extras,
    progress_percent: calcProgress(checklist),
    updated_at: row.updatedAt,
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
  if (existing) return mapWorkspaceRow(existing);

  const [created] = await db
    .insert(blueprintWorkspaces)
    .values({
      seekerId,
      blueprintId,
      checklist: DEFAULT_CHECKLIST,
      aiChat: [],
      extras: DEFAULT_EXTRAS,
    })
    .returning();
  return mapWorkspaceRow(created!);
}

export async function getEngagementForBlueprint(seekerId: string, blueprintId: string) {
  const rows = await db
    .select()
    .from(engagements)
    .where(and(eq(engagements.seekerId, seekerId), eq(engagements.blueprintId, blueprintId)))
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
      progress_percent: calcProgress(checklist),
      application_status: extras.application_status,
      folder_label: r.folderLabel,
      next_deadline: nextDeadline || null,
      updated_at: r.updatedAt,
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
    .innerJoin(intakeBlueprints, eq(sales.blueprintId, intakeBlueprints.id))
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
      and(
        eq(engagements.seekerId, sales.seekerId),
        eq(engagements.blueprintId, sales.blueprintId)
      )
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
    await updateEngagementMilestone(workspace.extras.engagement_id, {
      pipelineStage: opts.pipelineStage,
    });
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

export async function insertWaitlistEntry(entry: {
  email: string;
  fullName?: string;
  role: string;
  targetRole?: string;
  targetCompany?: string;
  corridorId?: string;
  originCountry?: string;
  destinationCountry?: string;
  visaCategory?: string;
  firmName?: string;
  barNumber?: string;
  jurisdiction?: string;
}) {
  const [row] = await db
    .insert(waitlist)
    .values({
      email: entry.email.trim().toLowerCase(),
      fullName: entry.fullName || null,
      role: entry.role,
      targetRole: entry.targetRole || null,
      targetCompany: entry.targetCompany || null,
      corridorId: entry.corridorId || null,
      originCountry: entry.originCountry || null,
      destinationCountry: entry.destinationCountry || null,
      visaCategory: entry.visaCategory || null,
      firmName: entry.firmName || null,
      barNumber: entry.barNumber || null,
      jurisdiction: entry.jurisdiction || null,
    })
    .onConflictDoNothing()
    .returning();
  return row || null;
}

export async function getWaitlistCountsFromDb(): Promise<{
  seekerCount: number;
  earnerCount: number;
  legalPartnerCount: number;
  total: number;
}> {
  const rows = await db
    .select({
      role: waitlist.role,
      c: count(),
    })
    .from(waitlist)
    .groupBy(waitlist.role);

  let seekerCount = 0;
  let earnerCount = 0;
  let legalPartnerCount = 0;
  for (const row of rows) {
    const n = Number(row.c);
    if (row.role === "earner") earnerCount = n;
    else if (row.role === "legal_partner") legalPartnerCount = n;
    else seekerCount += n;
  }
  return {
    seekerCount,
    earnerCount,
    legalPartnerCount,
    total: seekerCount + earnerCount + legalPartnerCount,
  };
}

export async function listWaitlistEntries(limit = 500) {
  return db.select().from(waitlist).orderBy(desc(waitlist.createdAt)).limit(Math.min(limit, 2000));
}

export async function markWaitlistInvited(email: string, inviteCode: string) {
  const [row] = await db
    .update(waitlist)
    .set({
      status: "invited",
      inviteCode,
      invitedAt: new Date(),
    })
    .where(eq(waitlist.email, email.trim().toLowerCase()))
    .returning();
  return row || null;
}

export async function getWaitlistByInviteCode(code: string) {
  const rows = await db
    .select()
    .from(waitlist)
    .where(eq(waitlist.inviteCode, code.trim().toUpperCase()))
    .limit(1);
  return rows[0] || null;
}

export async function redeemWaitlistInvite(code: string, email?: string) {
  const row = await getWaitlistByInviteCode(code);
  if (!row) return { ok: false as const, reason: "invalid" as const };
  if (email && row.email !== email.trim().toLowerCase()) {
    return { ok: false as const, reason: "email_mismatch" as const };
  }
  if (row.status === "redeemed") {
    return { ok: true as const, entry: row, already: true as const };
  }
  const [updated] = await db
    .update(waitlist)
    .set({ status: "redeemed" })
    .where(eq(waitlist.id, row.id))
    .returning();
  return { ok: true as const, entry: updated || row, already: false as const };
}

export async function ensureWaitlistForInvite(opts: {
  email: string;
  fullName?: string;
  role?: string;
}) {
  const email = opts.email.trim().toLowerCase();
  const existing = await db.select().from(waitlist).where(eq(waitlist.email, email)).limit(1);
  if (existing[0]) return existing[0];
  const [row] = await db
    .insert(waitlist)
    .values({
      email,
      fullName: opts.fullName || null,
      role: opts.role || "seeker",
      status: "pending",
    })
    .returning();
  return row;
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
    .where(and(eq(intakeBlueprints.id, blueprintId), eq(intakeBlueprints.earnerId, earnerId)))
    .returning();
  return row || null;
}

export async function createBlueprint(opts: {
  earnerId: string;
  title: string;
  descriptionText?: string;
  industryTrack?: string;
  targetCountry?: string;
  companyName?: string;
  roleTitle?: string;
  documentUrl?: string;
  tokenPrice?: string;
}) {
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
      status: "active",
    })
    .returning();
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
  await db.delete(sales).where(eq(sales.seekerId, uid));
  await db.delete(engagements).where(or(eq(engagements.seekerId, uid), eq(engagements.earnerId, uid)));
  await db.delete(intakeBlueprints).where(eq(intakeBlueprints.earnerId, uid));
  await db.delete(escrow).where(or(eq(escrow.seekerId, uid), eq(escrow.guideId, uid)));
  await db.delete(profiles).where(eq(profiles.id, uid));
}

// ─── Wallet ───────────────────────────────────────────────────────────────────

export async function getWalletBalanceCents(seekerId: string): Promise<number> {
  const rows = await db
    .select({
      entryType: walletLedger.entryType,
      amountCents: walletLedger.amountCents,
    })
    .from(walletLedger)
    .where(eq(walletLedger.seekerId, seekerId));

  let balance = 0;
  for (const row of rows) {
    if (row.entryType === "credit") balance += row.amountCents;
    else balance -= row.amountCents;
  }
  return balance;
}

export async function listWalletLedger(seekerId: string, limit = 50) {
  return db
    .select()
    .from(walletLedger)
    .where(eq(walletLedger.seekerId, seekerId))
    .orderBy(desc(walletLedger.createdAt))
    .limit(Math.min(limit, 200));
}

export async function addWalletLedgerEntry(opts: {
  seekerId: string;
  entryType: "credit" | "debit";
  amountCents: number;
  currency?: string;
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
}) {
  const [row] = await db
    .insert(lawyerInquiries)
    .values({
      seekerId: opts.seekerId,
      lawyerId: opts.lawyerId || null,
      corridor: opts.corridor || null,
      subject: opts.subject || null,
      message: opts.message,
      status: "open",
    })
    .returning();
  return row;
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
    })
    .from(payoutRequests)
    .leftJoin(profiles, eq(payoutRequests.earnerId, profiles.id))
    .where(inArray(payoutRequests.status, ["pending", "approved"]))
    .orderBy(desc(payoutRequests.createdAt));
  return rows.map((r) => ({
    ...r.payout,
    earnerName: r.earnerName,
    earnerEmail: r.earnerEmail,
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
}) {
  const [a, b] = conversationPair(opts.userId, opts.otherUserId);
  const existing = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.participantA, a), eq(conversations.participantB, b)))
    .limit(1);
  if (existing[0]) return existing[0];

  const [row] = await db
    .insert(conversations)
    .values({
      participantA: a,
      participantB: b,
      subject: opts.subject || null,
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
    .orderBy(desc(conversations.lastMessageAt));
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
