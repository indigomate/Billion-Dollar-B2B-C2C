import { Router, Response } from "express";
import crypto from "crypto";
import Stripe from "stripe";
import { authenticateToken, authenticateBearer, AuthenticatedRequest } from "../middleware/auth";
import { ROUTE_LEVEL_SCORE, bestRouteMatch, isOnRoute, routeLabel, routeMatch } from "../../lib/route";
import {
  canSeekerAdvancePipeline,
  pipelineStageIndex,
} from "../../lib/blueprint-workspace-utils";
import {
  archiveBlueprint,
  appendWorkspaceActivity,
  backfillWelcomeGuidance,
  hashOnboardingData,
  createBlueprint,
  createConsultationEngagementWithEscrow,
  createEngagement,
  createEscrowRecord,
  debitWalletForConsultation,
  ensureEngagementForBlueprint,
  ensureProfileStub,
  getBlueprintById,
  getEarnerBlueprintPerformance,
  getEarnerRoutes,
  getRouteDemand,
  getRoutesForEarners,
  getSeekerRoute,
  routeOfBlueprintRow,
  getEarnerBuyerDetail,
  getEarnerEarningsSummary,
  acceptConsultation,
  declineConsultation,
  linkWalletHoldToEngagement,
  recordBlueprintView,
  getEngagementById,
  getEngagementForBlueprint,
  getEscrowByPublicId,
  getOrCreateBlueprintWorkspace,
  getProfileById,
  getSeekerSpendingSummary,
  listActiveBlueprints,
  listEarnerBuyers,
  listEngagementsForUser,
  listEntitlementsDetailed,
  listOwnedBlueprints,
  listPublicEarners,
  listSavedBlueprints,
  listWorkspaceSummaries,
  pushEarnerGuidance,
  releaseEscrowForEngagement,
  resubmitBlueprint,
  saveBlueprint,
  seekerHasBlueprintEntitlement,
  unsaveBlueprint,
  updateBlueprintWorkspace,
  updateBlueprintPlaybookSections,
  updateEngagementMilestone,
  PIPELINE_STAGES,
  type AiChatMessage,
  type ApplicationStatus,
  type ChecklistItem,
  type WorkspaceExtras,
} from "../lib/data-plane";
import { runGeminiSync } from "../lib/queue";
import { getBlueprintDocumentText, findRelevantExcerpts, ingestBlueprintDocument } from "../lib/blueprint-document";
import { parseBlueprintMarkdown } from "../lib/blueprint-content-parser";
import { APPLICATION_STATUS_LABELS, exportWorkspaceMarkdown } from "../../lib/blueprint-workspace-utils";
import { LEGAL_MILESTONE_LABELS } from "../../lib/legal-pathways";
import { matchCandidateToBlueprints } from "../lib/matching";
import {
  hasBlueprintErrors,
  validateBlueprintSubmission,
  type BlueprintSubmission,
} from "../../lib/blueprint-submission";

const router = Router();

let stripeClient: Stripe | null = null;
function getStripe(): Stripe | null {
  if (stripeClient) return stripeClient;
  const key = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key || key === "dummy_key") return null;
  stripeClient = new Stripe(key);
  return stripeClient;
}

function appBaseUrl(): string {
  return (
    process.env.APP_URL ||
    process.env.FRONTEND_URL ||
    process.env.VITE_APP_URL ||
    "https://hidijobs.com"
  );
}

async function mapEngagementResponse(e: {
  id: string;
  seekerId: string;
  earnerId: string;
  blueprintId: string | null;
  schedulingUrl: string | null;
  bookingType: string | null;
  milestoneStatus: string | null;
  pipelineStage: string | null;
  status: string | null;
  reviewStars: number | null;
  reviewTextFeedback: string | null;
  createdAt: Date | null;
  seekerName?: string | null;
  earnerName?: string | null;
  earnerCompany?: string | null;
}) {
  const escrowRow = await getEscrowByPublicId(`eng_${e.id}`);
  return {
    engagement_id: e.id,
    seeker_id: e.seekerId,
    earner_id: e.earnerId,
    seeker_name: e.seekerName || null,
    earner_name: e.earnerName || null,
    earner_company: e.earnerCompany || null,
    blueprint_id: e.blueprintId,
    scheduling_url: e.schedulingUrl || "",
    booking_type: e.bookingType || "",
    milestone_status: e.milestoneStatus || "application_submitted",
    pipeline_stage: e.pipelineStage || "corridor_match",
    status: e.status,
    review_stars: e.reviewStars,
    review_text_feedback: e.reviewTextFeedback,
    created_at: e.createdAt,
    escrow_status: escrowRow?.status || "free",
    escrow_amount_cents: escrowRow?.amountCents ?? 0,
    escrow_public_id: escrowRow?.publicId || `eng_${e.id}`,
  };
}

async function finalizeConsultationBooking(opts: {
  seekerId: string;
  earnerId: string;
  blueprintId?: string;
  schedulingUrl?: string;
  bookingType?: string;
  amountCents: number;
}) {
  return createConsultationEngagementWithEscrow(opts);
}

/** Seeker-facing shape. The proof link is reviewer-only and never leaves the server here. */
function publicSubmission(raw: unknown): Partial<BlueprintSubmission> {
  const s = (raw && typeof raw === "object" ? raw : {}) as Partial<BlueprintSubmission>;
  return {
    origin_country: s.origin_country,
    visa_route: s.visa_route,
    year_placed: s.year_placed,
    experience_level: s.experience_level,
    work_mode: s.work_mode,
    salary_band: s.salary_band,
    timeline_weeks: s.timeline_weeks,
    whats_inside: Array.isArray(s.whats_inside) ? s.whats_inside : [],
    sponsorship_required: s.sponsorship_required,
  };
}

function mapBlueprint(b: any, opts: { includePrivate?: boolean } = {}) {
  const submission = (b.submission && typeof b.submission === "object" ? b.submission : {}) as Partial<BlueprintSubmission>;
  return {
    blueprint_id: b.id,
    guide_id: b.earnerId,
    guide_name: b.earnerName || null,
    role_title: b.roleTitle || b.title,
    company_name: b.companyName || b.earnerCompany || "",
    destination_country: b.targetCountry,
    blueprint_document_url: b.documentUrl || "",
    blueprint_status: b.status,
    title: b.title,
    description_text: b.descriptionText,
    industry_track: b.industryTrack,
    token_price: b.tokenPrice,
    created_at: b.createdAt,
    submitted_at: b.submittedAt ?? null,
    reviewed_at: b.reviewedAt ?? null,
    submission: opts.includePrivate ? submission : publicSubmission(submission),
    ...(opts.includePrivate ? { reviewer_notes: b.reviewerNotes ?? null } : {}),
    playbook_sections: Array.isArray(b.playbookSections)
      ? b.playbookSections
      : Array.isArray(b.playbook_sections)
        ? b.playbook_sections
        : [],
  };
}

/** Validates the earner payload; returns 400 details or the clean write input. */
function parseBlueprintBody(body: any) {
  const b = body || {};
  const { errors, submission, price } = validateBlueprintSubmission({
    role_title: String(b.role_title ?? b.title ?? ""),
    company_name: String(b.company_name ?? ""),
    destination_country: String(b.destination_country ?? ""),
    industry_track: String(b.industry_track ?? ""),
    description_text: String(b.description_text ?? ""),
    token_price: b.token_price ?? "",
    blueprint_document_url: String(b.blueprint_document_url ?? ""),
    submission: b.submission && typeof b.submission === "object" ? b.submission : {},
  });
  if (hasBlueprintErrors(errors)) return { errors, input: null };
  const roleTitle = String(b.role_title ?? b.title).trim();
  return {
    errors,
    input: {
      title: roleTitle,
      roleTitle,
      companyName: String(b.company_name).trim(),
      targetCountry: String(b.destination_country).trim(),
      documentUrl: String(b.blueprint_document_url).trim(),
      descriptionText: String(b.description_text).trim(),
      industryTrack: String(b.industry_track).trim(),
      tokenPrice: price.toFixed(2),
      submission,
      sponsorshipRequired: submission.sponsorship_required,
    },
  };
}

router.get("/blueprints", async (req, res: Response) => {
  try {
    const limit = parseInt(String(req.query.limit || "24"), 10) || 24;
    const cursor = req.query.cursor ? String(req.query.cursor) : undefined;
    const mine = String(req.query.mine || "") === "1" || String(req.query.mine || "") === "true";

    let earnerId: string | undefined;
    if (mine) {
      const authHeader = req.headers.authorization || "";
      if (!authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Authentication required for mine=1" });
      }
      const decoded = await authenticateBearer(req as any);
      if (!decoded) return res.status(401).json({ error: "Unauthorized" });
      earnerId = (decoded as any).uid || decoded.sub;
    }

    if (mine) {
      const { items, nextCursor } = await listActiveBlueprints({ limit, cursor, earnerId, includeArchived: true });
      return res.json({ blueprints: items.map((b) => mapBlueprint(b, { includePrivate: true })), nextCursor });
    }

    // Seekers see their route by default; `scope=all` widens to the whole marketplace.
    const viewer = req.headers.authorization ? await authenticateBearer(req as any) : null;
    const viewerId = viewer ? (viewer as any).uid || viewer.sub : null;
    const seekerRoute = viewerId ? await getSeekerRoute(viewerId) : null;
    const scope: "route" | "all" = String(req.query.scope || "") === "all" || !seekerRoute ? "all" : "route";

    const { items, nextCursor } = await listActiveBlueprints({
      limit: scope === "route" ? 100 : limit,
      cursor,
    });
    const annotated = items.map((b) => ({
      ...mapBlueprint(b, { includePrivate: false }),
      route_match: routeMatch(seekerRoute, routeOfBlueprintRow(b)),
    }));
    const visible =
      scope === "route" ? annotated.filter((b) => isOnRoute(b.route_match)) : annotated;
    visible.sort((a, b) => ROUTE_LEVEL_SCORE[b.route_match] - ROUTE_LEVEL_SCORE[a.route_match]);
    res.json({
      blueprints: scope === "route" ? visible.slice(0, limit) : visible,
      nextCursor: scope === "route" ? null : nextCursor,
      scope,
      seeker_route: seekerRoute,
      total_all_routes: scope === "route" ? annotated.length : undefined,
    });
  } catch (err: any) {
    console.error("[MARKET] list blueprints failed:", err);
    res.status(500).json({ error: err?.message || "Failed to list blueprints" });
  }
});

router.get("/blueprints/:id", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const row = await getBlueprintById(req.params.id);
    if (!row) return res.status(404).json({ error: "Blueprint not found" });

    const isOwner = row.earnerId === uid;
    const owned = await seekerHasBlueprintEntitlement(uid, req.params.id);
    // Unreviewed and rejected listings are invisible to everyone but their author.
    if ((row.status === "pending" || row.status === "rejected") && !isOwner) {
      return res.status(404).json({ error: "Blueprint not found" });
    }
    const earner = await getProfileById(row.earnerId);
    const od = (earner?.onboardingData || {}) as Record<string, unknown>;

    if (!isOwner && !owned) {
      recordBlueprintView(row.id).catch(() => {});
    }

    const base = mapBlueprint(row, { includePrivate: isOwner });
    res.json({
      ...base,
      owned,
      earner: {
        id: row.earnerId,
        full_name: row.earnerName || earner?.fullName || "Corridor earner",
        company: row.earnerCompany || earner?.currentCompany || null,
        verified: row.earnerVerified || false,
        success_score: row.earnerSuccessScore ?? 100,
        visa_route: od.visaRouteUsed || od.visa_route || null,
        current_country: od.currentCountry || od.current_country || null,
      },
      document_url: owned ? base.blueprint_document_url : undefined,
    });
  } catch (err: any) {
    console.error("[MARKET] get blueprint failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load blueprint" });
  }
});

router.get(
  "/blueprints/:id/context",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });

      // Independent lookups run together: this endpoint is on the critical path
      // of every workspace open, and the database is a network hop away.
      const [row, owned, seekerProfile] = await Promise.all([
        getBlueprintById(req.params.id),
        seekerHasBlueprintEntitlement(uid, req.params.id),
        getProfileById(uid),
      ]);
      if (!row) return res.status(404).json({ error: "Blueprint not found" });
      if (!owned) return res.status(403).json({ error: "Unlock this blueprint to access the workspace" });

      const [earner, loadedWorkspace, existingEngagement] = await Promise.all([
        getProfileById(row.earnerId),
        getOrCreateBlueprintWorkspace(uid, req.params.id),
        getEngagementForBlueprint(uid, req.params.id),
      ]);
      const od = (earner?.onboardingData || {}) as Record<string, unknown>;
      const base = mapBlueprint(row);

      let workspace = await backfillWelcomeGuidance({
        seekerId: uid,
        blueprintId: req.params.id,
        earnerId: row.earnerId,
        workspace: loadedWorkspace,
      });

      let engagement = existingEngagement;

      if (!engagement) {
        engagement = await ensureEngagementForBlueprint({
          seekerId: uid,
          earnerId: row.earnerId,
          blueprintId: req.params.id,
        });
        const extras = appendWorkspaceActivity(
          { ...workspace.extras, engagement_id: engagement.id },
          "engagement",
          "Pipeline linked to this blueprint"
        );
        workspace = (await updateBlueprintWorkspace(uid, req.params.id, { extras })) || workspace;
      }

      let matchScore = workspace.extras.match_score;
      let matchReasons = workspace.extras.match_reasons;
      const onboardingHash = await hashOnboardingData(seekerProfile?.onboardingData);
      const needsMatchRefresh =
        matchScore === null || workspace.extras.onboarding_hash !== onboardingHash;

      if (needsMatchRefresh) {
        try {
          const match = await matchCandidateToBlueprints({
            candidateId: uid,
            blueprintId: req.params.id,
            limit: 1,
          });
          const best = match.best;
          if (best) {
            matchScore = best.match_score;
            matchReasons = best.reasons || [];
            const extras = {
              ...workspace.extras,
              match_score: matchScore,
              match_reasons: matchReasons,
              match_computed_at: new Date().toISOString(),
              onboarding_hash: onboardingHash,
            };
            workspace = (await updateBlueprintWorkspace(uid, req.params.id, { extras })) || workspace;
          }
        } catch {
          // non-fatal
        }
      }

      res.json({
        blueprint: {
          ...base,
          owned: true,
          document_url: base.blueprint_document_url,
          playbook_sections: Array.isArray(row.playbookSections) ? row.playbookSections : [],
          earner: {
            id: row.earnerId,
            full_name: row.earnerName || earner?.fullName || "Corridor earner",
            company: row.earnerCompany || earner?.currentCompany || null,
            verified: row.earnerVerified || false,
            success_score: row.earnerSuccessScore ?? 100,
            visa_route: od.visaRouteUsed || od.visa_route || null,
            current_country: od.currentCountry || od.current_country || null,
          },
        },
        workspace,
        engagement: engagement
          ? {
              engagement_id: engagement.id,
              pipeline_stage: engagement.pipelineStage || "corridor_match",
              milestone_status: engagement.milestoneStatus,
              status: engagement.status,
              created_at: engagement.createdAt,
            }
          : null,
        match: {
          score: matchScore,
          reasons: matchReasons,
        },
      });
    } catch (err: any) {
      console.error("[MARKET] blueprint context failed:", err);
      res.status(500).json({ error: err?.message || "Failed to load blueprint context" });
    }
  }
);

router.post(
  "/blueprints/:id/engage",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });

      const owned = await seekerHasBlueprintEntitlement(uid, req.params.id);
      if (!owned) return res.status(403).json({ error: "Unlock this blueprint first" });

      const row = await getBlueprintById(req.params.id);
      if (!row) return res.status(404).json({ error: "Blueprint not found" });

      const engagement = await ensureEngagementForBlueprint({
        seekerId: uid,
        earnerId: row.earnerId,
        blueprintId: req.params.id,
        bookingType: req.body?.booking_type || "blueprint_consultation",
      });

      const workspace = await getOrCreateBlueprintWorkspace(uid, req.params.id);
      const extras = appendWorkspaceActivity(
        { ...workspace.extras, engagement_id: engagement.id },
        "consultation",
        "Consultation pipeline activated"
      );
      await updateBlueprintWorkspace(uid, req.params.id, { extras });

      res.status(201).json({
        engagement_id: engagement.id,
        pipeline_stage: engagement.pipelineStage,
        status: engagement.status,
      });
    } catch (err: any) {
      console.error("[MARKET] engage failed:", err);
      res.status(500).json({ error: err?.message || "Failed to start consultation" });
    }
  }
);

/**
 * Everything the seeker's Workspace library needs in one round trip: the
 * blueprints they own (any listing status) plus per-workspace progress.
 */
router.get("/workspaces", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const [owned, summaries] = await Promise.all([listOwnedBlueprints(uid), listWorkspaceSummaries(uid)]);
    res.json({
      blueprints: owned
        .filter((o) => o.blueprint)
        .map((o) => ({
          ...mapBlueprint(o.blueprint),
          owned: true,
          unlocked_at: o.unlockedAt,
          earner: {
            id: o.blueprint!.earnerId,
            full_name: o.blueprint!.earnerName || "Corridor earner",
            company: o.blueprint!.earnerCompany || null,
            verified: o.blueprint!.earnerVerified || false,
          },
        })),
      unavailable: owned.filter((o) => !o.blueprint).map((o) => o.blueprintId),
      summaries,
    });
  } catch (err: any) {
    console.error("[MARKET] workspace library failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load workspaces" });
  }
});

router.get("/workspaces/summary", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const summaries = await listWorkspaceSummaries(uid);
    res.json({ summaries });
  } catch (err: any) {
    console.error("[MARKET] workspace summaries failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load summaries" });
  }
});

router.get(
  "/blueprints/:id/workspace",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });

      const owned = await seekerHasBlueprintEntitlement(uid, req.params.id);
      if (!owned) return res.status(403).json({ error: "Unlock this blueprint to access the workspace" });

      let workspace = await getOrCreateBlueprintWorkspace(uid, req.params.id);
      const blueprint = await getBlueprintById(req.params.id);

      if (blueprint && !workspace.extras.engagement_id) {
        const engagement = await ensureEngagementForBlueprint({
          seekerId: uid,
          earnerId: blueprint.earnerId,
          blueprintId: req.params.id,
        });
        const extras = appendWorkspaceActivity(
          { ...workspace.extras, engagement_id: engagement.id },
          "engagement",
          "Pipeline linked to this blueprint"
        );
        workspace =
          (await updateBlueprintWorkspace(uid, req.params.id, { extras })) || workspace;
      }

      res.json({ workspace });
    } catch (err: any) {
      console.error("[MARKET] get workspace failed:", err);
      res.status(500).json({ error: err?.message || "Failed to load workspace" });
    }
  }
);

router.patch(
  "/blueprints/:id/workspace",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });

      const owned = await seekerHasBlueprintEntitlement(uid, req.params.id);
      if (!owned) return res.status(403).json({ error: "Unlock this blueprint to access the workspace" });

      const { notes, checklist, folder_label, extras } = req.body || {};
      const patch: {
        notes?: string;
        checklist?: ChecklistItem[];
        folder_label?: string | null;
        extras?: WorkspaceExtras;
      } = {};

      if (notes !== undefined) patch.notes = String(notes).slice(0, 12000);
      if (folder_label !== undefined) patch.folder_label = folder_label ? String(folder_label).slice(0, 80) : null;
      if (checklist !== undefined && Array.isArray(checklist)) {
        patch.checklist = checklist.slice(0, 40).map((item: ChecklistItem) => ({
          id: String(item.id || crypto.randomUUID()).slice(0, 64),
          text: String(item.text || "").slice(0, 500),
          done: Boolean(item.done),
          due_date: item.due_date ? String(item.due_date).slice(0, 32) : null,
        }));
      }
      if (extras !== undefined && extras && typeof extras === "object") {
        const current = (await getOrCreateBlueprintWorkspace(uid, req.params.id)).extras;
        let merged: WorkspaceExtras = {
          ...current,
          application_status: (extras.application_status as ApplicationStatus) || current.application_status,
          deadlines: Array.isArray(extras.deadlines)
            ? extras.deadlines.slice(0, 20).map((d) => ({
                id: String(d.id || crypto.randomUUID()).slice(0, 64),
                title: String(d.title || "").slice(0, 200),
                due_date: String(d.due_date || "").slice(0, 32),
                done: Boolean(d.done),
                ...(d.track === "legal" || d.track === "interview" ? { track: d.track } : {}),
              }))
            : current.deadlines,
          contacts: Array.isArray(extras.contacts)
            ? extras.contacts.slice(0, 20).map((c) => ({
                id: String(c.id || crypto.randomUUID()).slice(0, 64),
                name: String(c.name || "").slice(0, 120),
                role: String(c.role || "").slice(0, 120),
                email: String(c.email || "").slice(0, 200),
                notes: String(c.notes || "").slice(0, 500),
              }))
            : current.contacts,
          document_links: Array.isArray(extras.document_links)
            ? extras.document_links.slice(0, 20).map((d) => ({
                id: String(d.id || crypto.randomUUID()).slice(0, 64),
                label: String(d.label || "").slice(0, 120),
                url: String(d.url || "").slice(0, 2000),
                category: d.category ? String(d.category).slice(0, 32) : undefined,
              }))
            : current.document_links,
          activity: current.activity,
          engagement_id: extras.engagement_id !== undefined ? extras.engagement_id : current.engagement_id,
          cv_draft: extras.cv_draft !== undefined ? String(extras.cv_draft).slice(0, 12000) : current.cv_draft,
          match_score: current.match_score,
          match_reasons: current.match_reasons,
          earner_guidance: current.earner_guidance,
          guidance_read_ids: Array.isArray(extras.guidance_read_ids)
            ? extras.guidance_read_ids.map(String).slice(0, 100)
            : current.guidance_read_ids,
          last_active_tab:
            extras.last_active_tab !== undefined
              ? extras.last_active_tab
                ? String(extras.last_active_tab).slice(0, 32)
                : null
              : current.last_active_tab,
          coach_marks_dismissed:
            extras.coach_marks_dismissed !== undefined
              ? Boolean(extras.coach_marks_dismissed)
              : current.coach_marks_dismissed,
          match_computed_at: current.match_computed_at,
          onboarding_hash: current.onboarding_hash,
          work_auth_status:
            extras.work_auth_status !== undefined
              ? extras.work_auth_status
              : current.work_auth_status,
          legal_checklist: Array.isArray(extras.legal_checklist)
            ? extras.legal_checklist.slice(0, 30).map((i) => ({
                id: String(i.id || crypto.randomUUID()).slice(0, 64),
                label: String(i.label || "").slice(0, 300),
                done: Boolean(i.done),
                doc_type: i.doc_type ? String(i.doc_type).slice(0, 64) : undefined,
              }))
            : current.legal_checklist,
          legal_milestone:
            extras.legal_milestone !== undefined ? extras.legal_milestone : current.legal_milestone,
          counsel_inquiry_id:
            extras.counsel_inquiry_id !== undefined
              ? extras.counsel_inquiry_id
              : current.counsel_inquiry_id,
          legal_disclaimer_ack_at:
            extras.legal_disclaimer_ack_at !== undefined
              ? extras.legal_disclaimer_ack_at
              : current.legal_disclaimer_ack_at,
          playbook_sections_done: Array.isArray(extras.playbook_sections_done)
            ? extras.playbook_sections_done.map(String).slice(0, 50)
            : current.playbook_sections_done,
          pinned_notes: Array.isArray(extras.pinned_notes)
            ? extras.pinned_notes.map(String).slice(0, 20)
            : current.pinned_notes,
        };
        // Activity is server-owned; record the milestones the seeker just changed.
        if (merged.application_status !== current.application_status) {
          merged = appendWorkspaceActivity(
            merged,
            "status",
            `Status updated to ${APPLICATION_STATUS_LABELS[merged.application_status] || merged.application_status}`
          );
        }
        if (merged.legal_milestone && merged.legal_milestone !== current.legal_milestone) {
          merged = appendWorkspaceActivity(
            merged,
            "legal",
            `Legal milestone: ${LEGAL_MILESTONE_LABELS[merged.legal_milestone] || merged.legal_milestone}`
          );
        }
        patch.extras = merged;
      }

      const workspace = await updateBlueprintWorkspace(uid, req.params.id, patch);

      const legalMilestoneChanged =
        extras?.legal_milestone && patch.extras?.legal_milestone !== undefined;
      if (legalMilestoneChanged && patch.extras?.engagement_id) {
        const legalPipelineMap: Record<string, string> = {
          filed: "visa_filed",
          approved: "visa_approved",
        };
        const legalStage = legalPipelineMap[patch.extras.legal_milestone || ""];
        if (legalStage) {
          await updateEngagementMilestone(patch.extras.engagement_id, {
            pipelineStage: legalStage,
          }).catch(() => undefined);
        }
      }

      const statusChanged =
        extras?.application_status &&
        patch.extras?.application_status !== undefined;
      if (statusChanged && patch.extras?.engagement_id) {
        const pipelineMap: Record<ApplicationStatus, string> = {
          not_started: "blueprint_ready",
          preparing: "blueprint_ready",
          applied: "application_submitted",
          interviewing: "interviewing",
          offer: "offer",
          closed: "visa_approved",
        };
        const stage = pipelineMap[patch.extras.application_status];
        if (stage) {
          await updateEngagementMilestone(patch.extras.engagement_id, {
            pipelineStage: stage,
          }).catch(() => undefined);
        }
      }

      res.json({ workspace });
    } catch (err: any) {
      console.error("[MARKET] update workspace failed:", err);
      res.status(500).json({ error: err?.message || "Failed to update workspace" });
    }
  }
);

function buildBlueprintAiFallback(
  blueprint: ReturnType<typeof mapBlueprint>,
  action: string,
  message?: string,
  cvDraft?: string
) {
  const title = blueprint.title || blueprint.role_title;
  const corridor = blueprint.destination_country;
  const company = blueprint.company_name || "the target employer";

  switch (action) {
    case "summary":
      return `**${title} — Corridor playbook overview**

This blueprint maps a verified path to **${title}** in **${corridor}** (${company}).

**What you get**
- Documented application sequence and employer expectations
- Corridor-specific positioning for CV and cover letter
- Direct access to your earner for clarifications

**Recommended next steps**
1. Read the source document end-to-end
2. Complete your workspace checklist
3. Message your earner with 2–3 targeted questions
4. Track each pipeline stage in HIDI

${blueprint.description_text ? `\n**Earner notes:** ${blueprint.description_text}` : ""}`;
    case "cv_review":
      return `**CV review for ${title} (${corridor})**

**Strengths to emphasize**
- Quantify impact in your top 3 role bullets
- Mirror the blueprint role title in your headline
- Add a one-line work-authorization note for ${corridor}

**Gaps to fix**
- Remove generic summaries; lead with role-specific wins
- Align skills section with ${blueprint.industry_track || "role"} keywords
- Add a projects section if technical

${cvDraft ? `\n**Draft excerpt reviewed:** ${cvDraft.slice(0, 400)}…` : "Paste your CV draft in the workspace for a deeper review."}`;
    case "interview_prep":
      return `**Interview prep — ${title}**

**Likely themes**
- Why ${company} and why ${corridor} now
- Examples of ownership, collaboration, and measurable delivery
- Visa/sponsorship timeline and flexibility

**Practice questions**
1. Walk me through your most relevant project for this role.
2. How would you ramp in the first 30 days?
3. What do you know about hiring norms in ${corridor}?

**Your move:** Book a mock screen with your earner via Message earner.`;
    case "legal_prep":
      return `**Questions to ask a licensed immigration lawyer — ${corridor}**

*This is preparation guidance, not legal advice.*

1. Which work authorization route applies to my situation?
2. What documents must I gather before filing?
3. What is the realistic timeline from offer to work permit?
4. Does ${company} typically sponsor for this role type?
5. What are the risks if I sign before permit approval?
6. UoP vs contractor — what should I clarify in the contract?
7. Are there corridor-specific salary thresholds (e.g. Blue Card)?
8. What happens if my application is delayed?

**Next step:** Use the Legal tab to request counsel from a verified partner.`;
    case "offer_review":
      return `**Offer / contract review prep — ${title} (${corridor})**

*Not legal advice — use this to prepare questions for your lawyer.*

**Compare**
- Employment contract (local payroll, benefits, notice period)
- Contractor / B2B (higher gross, self-employed obligations)

**Clarify with employer**
- Start date flexibility if permit pending
- Sponsorship commitment in writing
- Relocation support and tax handling

Paste offer details in AI tools for a deeper comparison.`;
    default: {
      if (message?.trim()) {
        return `**${title} (${corridor})**

I'm temporarily running in offline mode, so I can't give a full AI answer right now. Here's how to keep moving:

1. **Read the blueprint document** for employer-specific steps
2. **Check Guidance from your earner** on the Overview tab
3. **Message your earner** with your question — they know this corridor best

**Your question:** "${message.slice(0, 300)}"

**Quick pointers for ${company} in ${corridor}:**
- Lead your CV with role-aligned impact metrics
- Confirm work-authorization timeline early in outreach
- Use the workspace checklist to track each application step`;
      }
      return `For **${title}** (${corridor}): Focus on tailoring your application to corridor norms, highlighting transferable impact, and preparing for employer-specific interview loops. Message your earner for role-specific nuance.`;
    }
  }
}

function buildAiPrompt(
  act: string,
  blueprint: ReturnType<typeof mapBlueprint>,
  workspace: Awaited<ReturnType<typeof getOrCreateBlueprintWorkspace>>,
  userMessage: string,
  cvDraft?: string,
  documentExcerpt?: string
): string {
  const context = [
    `Blueprint: ${blueprint.title || blueprint.role_title}`,
    `Company: ${blueprint.company_name || "N/A"}`,
    `Corridor: ${blueprint.destination_country}`,
    `Industry: ${blueprint.industry_track || "general"}`,
    blueprint.description_text ? `Description: ${blueprint.description_text}` : "",
    workspace.notes ? `Seeker notes: ${workspace.notes.slice(0, 800)}` : "",
    cvDraft ? `CV draft:\n${cvDraft.slice(0, 3000)}` : "",
    documentExcerpt ? `\nBlueprint document excerpts:\n${documentExcerpt.slice(0, 8000)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  switch (act) {
    case "summary":
      return `Generate a structured premium playbook summary for a seeker who purchased this placement blueprint. Use markdown headings and bullet lists. Be actionable and corridor-specific. Ground advice in the blueprint document excerpts when provided.\n\n${context}`;
    case "cv_review":
      return `Review this seeker's CV draft against the purchased placement blueprint and document CV section. Give specific, actionable feedback with strengths, gaps, and 3 rewritten bullet examples. Context:\n${context}`;
    case "interview_prep":
      return `Generate interview preparation for this blueprint purchase: likely themes, 8 practice questions with answer frameworks, and red flags to avoid. Use employer-specific details from the blueprint document when available. Context:\n${context}`;
    case "legal_prep":
      return `You are helping a job seeker PREPARE QUESTIONS for a licensed immigration lawyer — NOT providing legal advice. Generate 8-10 specific questions they should ask about work authorization in ${blueprint.destination_country}, document requirements, and timeline. Include a brief disclaimer. Context:\n${context}`;
    case "offer_review":
      return `Help the seeker compare offer/contract types mentioned in this blueprint (e.g. employment vs contractor) for ${blueprint.destination_country}. Explain trade-offs in plain language — NOT legal advice. Suggest what to clarify with employer and lawyer. Context:\n${context}\n${cvDraft ? `Offer notes:\n${cvDraft.slice(0, 2000)}` : ""}`;
    case "playbook_extract":
      return `Extract structured playbook sections from this blueprint document as JSON array: [{ "title": string, "items": string[] }]. Return ONLY valid JSON, max 12 sections.\n\nDocument:\n${documentExcerpt?.slice(0, 12000) || context}`;
    default:
      return `You are the AI guide inside a purchased HIDI placement blueprint workspace. Answer concisely with actionable advice grounded in the blueprint document when available. Context:\n${context}\n\nSeeker question: ${userMessage}`;
  }
}

router.post("/blueprints/:id/ai", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const owned = await seekerHasBlueprintEntitlement(uid, req.params.id);
    if (!owned) return res.status(403).json({ error: "Unlock this blueprint to use AI features" });

    const row = await getBlueprintById(req.params.id);
    if (!row) return res.status(404).json({ error: "Blueprint not found" });

    const { action, message, cv_draft } = req.body || {};
    const validActions = [
      "summary",
      "chat",
      "cv_review",
      "interview_prep",
      "playbook_extract",
      "legal_prep",
      "offer_review",
    ] as const;
    const act = validActions.includes(action) ? action : "summary";
    const userMessage = message ? String(message).slice(0, 2000) : "";

    const blueprint = mapBlueprint(row);
    let workspace = await getOrCreateBlueprintWorkspace(uid, req.params.id);
    const cvDraft =
      cv_draft !== undefined ? String(cv_draft).slice(0, 12000) : workspace.extras.cv_draft;

    if (cv_draft !== undefined) {
      const extras = { ...workspace.extras, cv_draft: cvDraft };
      workspace = (await updateBlueprintWorkspace(uid, req.params.id, { extras })) || workspace;
    }

    let documentText = await getBlueprintDocumentText(req.params.id);
    const documentExcerpt =
      act === "chat" && userMessage && documentText
        ? findRelevantExcerpts(documentText, userMessage).join("\n\n")
        : documentText?.slice(0, 8000) || "";

    let replyText = "";
    let provider = "fallback";

    if (act === "playbook_extract") {
      if (!documentText && row.documentUrl) {
        const ingested = await ingestBlueprintDocument({
          blueprintId: req.params.id,
          documentUrl: row.documentUrl,
        });
        documentText = ingested.documentText;
      }
      const sections = documentText ? parseBlueprintMarkdown(documentText) : [];
      if (sections.length) {
        await updateBlueprintPlaybookSections(req.params.id, sections);
        replyText = JSON.stringify(sections);
        provider = "parser";
      }
    }

    if (!replyText) {
      if (process.env.GEMINI_API_KEY) {
        const prompt = buildAiPrompt(act, blueprint, workspace, userMessage, cvDraft, documentExcerpt);
        const result = await runGeminiSync({
          type: "gemini_analyze",
          prompt,
          userId: uid,
        });

        if (result.text) {
          replyText = result.text;
          provider = "gemini";
          if (act === "playbook_extract") {
            try {
              const parsed = JSON.parse(result.text.replace(/```json\n?|\n?```/g, "").trim());
              if (Array.isArray(parsed) && parsed.length) {
                await updateBlueprintPlaybookSections(
                  req.params.id,
                  parsed.map((s: { title?: string; items?: string[] }) => ({
                    id: crypto.randomUUID(),
                    title: String(s.title || "Section"),
                    items: Array.isArray(s.items) ? s.items.map(String) : [],
                  }))
                );
              }
            } catch {
              // keep text reply
            }
          }
        } else {
          console.warn("[MARKET] Gemini sync failed:", result.error);
          replyText = buildBlueprintAiFallback(blueprint, act, userMessage, cvDraft);
          provider = "fallback";
        }
      } else {
        replyText = buildBlueprintAiFallback(blueprint, act, userMessage, cvDraft);
      }
    }

    const now = new Date().toISOString();
    const aiChat: AiChatMessage[] = [...workspace.ai_chat];
    // Every conversational tool lands in the chat log so the seeker can read it.
    const chatActions = ["chat", "cv_review", "interview_prep", "legal_prep", "offer_review"] as const;
    const chatPrompts: Record<Exclude<(typeof chatActions)[number], "chat">, string> = {
      cv_review: "Review my CV draft",
      interview_prep: "Generate interview prep",
      legal_prep: "Prepare my questions for an immigration lawyer",
      offer_review: "Review and compare my offer / contract",
    };

    if (chatActions.includes(act as (typeof chatActions)[number])) {
      const userContent = act === "chat" ? userMessage : chatPrompts[act as keyof typeof chatPrompts];
      if (userContent) {
        aiChat.push({ role: "user", content: userContent, at: now });
        aiChat.push({ role: "assistant", content: replyText, at: now });
      }
    }

    let extras = appendWorkspaceActivity(
      workspace.extras,
      `ai_${act}`,
      act === "summary" ? "Generated AI playbook summary" : `Ran AI ${act.replace("_", " ")}`
    );

    const updated = await updateBlueprintWorkspace(uid, req.params.id, {
      ai_summary: act === "summary" ? replyText : workspace.ai_summary,
      ai_chat: chatActions.includes(act as (typeof chatActions)[number]) ? aiChat.slice(-40) : workspace.ai_chat,
      extras,
    });

    res.json({
      text: replyText,
      provider,
      workspace: updated,
    });
  } catch (err: any) {
    console.error("[MARKET] blueprint AI failed:", err);
    res.status(500).json({ error: err?.message || "AI request failed" });
  }
});

router.get(
  "/blueprints/:id/export",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });

      const owned = await seekerHasBlueprintEntitlement(uid, req.params.id);
      if (!owned) return res.status(403).json({ error: "Unlock this blueprint to export" });

      const row = await getBlueprintById(req.params.id);
      if (!row) return res.status(404).json({ error: "Blueprint not found" });

      const workspace = await getOrCreateBlueprintWorkspace(uid, req.params.id);
      const blueprint = mapBlueprint(row);
      const title = blueprint.title || blueprint.role_title;
      const format = String(req.query.format || "md").toLowerCase();

      let md = exportWorkspaceMarkdown(title, workspace as any, blueprint.destination_country);

      const sections = Array.isArray(row.playbookSections) ? row.playbookSections : [];
      if (sections.length) {
        md += "\n\n## Playbook sections\n";
        for (const s of sections as Array<{ title: string; items?: string[] }>) {
          md += `\n### ${s.title}\n`;
          for (const item of s.items || []) md += `- ${item}\n`;
        }
      }

      if (workspace.ai_chat.length) {
        md += "\n\n## AI chat transcript\n";
        for (const msg of workspace.ai_chat) {
          md += `\n**${msg.role}** (${msg.at}):\n${msg.content}\n`;
        }
      }

      if (workspace.extras.earner_guidance.length) {
        md += "\n\n## Earner guidance\n";
        for (const g of workspace.extras.earner_guidance) {
          md += `\n- (${g.at}) ${g.message}\n`;
        }
      }

      if (workspace.extras.match_score !== null) {
        md += `\n\n## Match score\n${workspace.extras.match_score}%\n`;
        for (const r of workspace.extras.match_reasons) md += `- ${r}\n`;
      }

      if (format === "json") {
        return res.json({
          exported_at: new Date().toISOString(),
          blueprint,
          workspace,
          playbook_sections: sections,
        });
      }

      res.setHeader("Content-Type", "text/markdown; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="hidi-${title.replace(/\s+/g, "-").slice(0, 40)}-workspace.md"`
      );
      res.send(md);
    } catch (err: any) {
      console.error("[MARKET] export failed:", err);
      res.status(500).json({ error: err?.message || "Export failed" });
    }
  }
);

router.post("/blueprints", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const profile = await getProfileById(uid);
    if (profile && profile.accountType !== "earner") {
      return res.status(403).json({ error: "Only earners can create blueprints" });
    }

    await ensureProfileStub({
      id: uid,
      email: req.user?.email || `${uid}@hidijobs.local`,
      fullName: "HIDI Earner",
      accountType: "earner",
    });

    const { errors, input } = parseBlueprintBody(req.body);
    if (!input) {
      return res.status(400).json({
        error: "Your blueprint is missing details reviewers need. Fix the highlighted fields.",
        field_errors: errors,
      });
    }

    const row = await createBlueprint({ earnerId: uid, ...input });
    res.status(201).json(mapBlueprint(row, { includePrivate: true }));
  } catch (err: any) {
    console.error("[MARKET] create blueprint failed:", err);
    res.status(500).json({ error: err?.message || "Failed to create blueprint" });
  }
});

router.put("/blueprints/:id", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const { errors, input } = parseBlueprintBody(req.body);
    if (!input) {
      return res.status(400).json({
        error: "Your blueprint is missing details reviewers need. Fix the highlighted fields.",
        field_errors: errors,
      });
    }

    const row = await resubmitBlueprint({ id: req.params.id, earnerId: uid, ...input });
    if (!row) return res.status(404).json({ error: "Blueprint not found" });
    res.json(mapBlueprint(row, { includePrivate: true }));
  } catch (err: any) {
    const message = err?.message || "Failed to update blueprint";
    const status = /under review or needing changes/i.test(message) ? 409 : 500;
    if (status === 500) console.error("[MARKET] update blueprint failed:", err);
    res.status(status).json({ error: message });
  }
});

router.patch(
  "/blueprints/:id/archive",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });
      const row = await archiveBlueprint(req.params.id, uid);
      if (!row) return res.status(404).json({ error: "Blueprint not found" });
      res.json(mapBlueprint(row));
    } catch (err: any) {
      console.error("[MARKET] archive blueprint failed:", err);
      res.status(500).json({ error: err?.message || "Failed to archive blueprint" });
    }
  }
);

router.get("/engagements", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const role = String(req.query.role || "seeker") === "earner" ? "earner" : "seeker";
    const limit = parseInt(String(req.query.limit || "50"), 10) || 50;
    const cursor = req.query.cursor ? String(req.query.cursor) : undefined;
    const { items, nextCursor } = await listEngagementsForUser(uid, role, { limit, cursor });
    const engagements = await Promise.all(
      items.map((e) =>
        mapEngagementResponse({
          ...e,
          seekerName: (e as any).seekerName,
          earnerName: (e as any).earnerName,
          earnerCompany: (e as any).earnerCompany,
        })
      )
    );
    res.json({
      engagements,
      nextCursor,
      pipeline_stages: PIPELINE_STAGES,
    });
  } catch (err: any) {
    console.error("[MARKET] list engagements failed:", err);
    res.status(500).json({ error: err?.message || "Failed to list engagements" });
  }
});

router.post("/engagements", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const {
      earner_id,
      blueprint_id,
      scheduling_url,
      booking_type,
      payment_method,
    } = req.body || {};
    const seekerId = uid;
    if (!earner_id) return res.status(400).json({ error: "earner_id is required" });

    await ensureProfileStub({
      id: seekerId,
      email: req.user?.email || `${seekerId}@hidijobs.local`,
    });
    await ensureProfileStub({
      id: earner_id,
      email: `${earner_id}@hidijobs.local`,
      accountType: "earner",
    });

    const earnerProfile = await getProfileById(earner_id);
    if (earnerProfile && earnerProfile.acceptingBookings === false) {
      return res.status(409).json({ error: "This earner is not taking new sessions right now." });
    }
    const earnerRate = earnerProfile?.consultationRateCents ?? null;
    const bodyAmount = req.body?.amount_cents;
    const amountCents =
      bodyAmount !== undefined && bodyAmount !== null
        ? Math.max(0, Math.round(Number(bodyAmount)))
        : Math.max(0, earnerRate ?? 0);

    let holdRef: string | null = null;
    if (amountCents > 0) {
      const method = String(payment_method || "wallet");
      if (method === "stripe") {
        return res.status(400).json({
          error: "Use POST /api/marketplace/engagements/checkout for card payments",
        });
      }
      if (method !== "wallet") {
        return res.status(400).json({ error: "payment_method must be wallet for paid bookings" });
      }
      holdRef = `consult_${seekerId}_${earner_id}_${Date.now()}`;
      try {
        await debitWalletForConsultation({
          seekerId,
          amountCents,
          earnerId: earner_id,
          referenceId: holdRef,
          description: `Consultation hold · ${earnerProfile?.fullName || "Corridor earner"}`,
        });
      } catch (walletErr: any) {
        return res.status(402).json({ error: walletErr?.message || "Insufficient wallet balance" });
      }
    }

    const { row, schedulingUrl } = await finalizeConsultationBooking({
      seekerId,
      earnerId: earner_id,
      blueprintId: blueprint_id,
      schedulingUrl: scheduling_url,
      bookingType: booking_type,
      amountCents,
    });
    if (holdRef) {
      await linkWalletHoldToEngagement(holdRef, row.id).catch((err) =>
        console.warn("[MARKET] hold relink skipped:", err)
      );
    }

    const mapped = await mapEngagementResponse(row);
    res.status(201).json({
      ...mapped,
      scheduling_url: schedulingUrl || mapped.scheduling_url,
    });
  } catch (err: any) {
    console.error("[MARKET] create engagement failed:", err);
    res.status(500).json({ error: err?.message || "Failed to create engagement" });
  }
});

router.post("/engagements/checkout", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const { earner_id, blueprint_id, booking_type } = req.body || {};
    if (!earner_id) return res.status(400).json({ error: "earner_id is required" });

    const earnerProfile = await getProfileById(earner_id);
    if (!earnerProfile) return res.status(404).json({ error: "Earner not found" });
    if (earnerProfile.acceptingBookings === false) {
      return res.status(409).json({ error: "This earner is not taking new sessions right now." });
    }
    const amountCents = Math.max(0, earnerProfile.consultationRateCents ?? 0);
    if (amountCents <= 0) {
      return res.status(400).json({ error: "This earner offers free consultations — book directly" });
    }

    const stripe = getStripe();
    const forceSandbox =
      req.body?.sandbox === true ||
      process.env.ALLOW_SANDBOX_CHECKOUT === "true" ||
      process.env.NODE_ENV !== "production";

    if (!stripe && forceSandbox) {
      const { row, schedulingUrl } = await finalizeConsultationBooking({
        seekerId: uid,
        earnerId: earner_id,
        blueprintId: blueprint_id,
        bookingType: booking_type,
        amountCents,
      });
      const mapped = await mapEngagementResponse(row);
      return res.status(201).json({
        ok: true,
        mode: "sandbox",
        ...mapped,
        scheduling_url: schedulingUrl || mapped.scheduling_url,
      });
    }

    if (!stripe) {
      return res.status(503).json({ error: "Stripe not configured for consultation checkout" });
    }

    const appUrl = appBaseUrl();
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      success_url: `${appUrl}/dashboard/consultations?purchase=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/dashboard/consultations?purchase=cancelled`,
      customer_email: (req.user as any)?.email || undefined,
      client_reference_id: uid,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: amountCents,
            product_data: {
              name: `Consultation · ${earnerProfile.fullName}`,
              metadata: { productType: "consultation_booking" },
            },
          },
        },
      ],
      metadata: {
        seekerId: uid,
        earnerId: earner_id,
        blueprintId: blueprint_id || "",
        productType: "consultation_booking",
        amountCents: String(amountCents),
        bookingType: booking_type || "1-on-1 consultation",
      },
    });

    res.json({
      ok: true,
      mode: "live",
      provider: "stripe",
      checkoutUrl: session.url,
      amount_cents: amountCents,
    });
  } catch (err: any) {
    console.error("[MARKET] consultation checkout failed:", err);
    res.status(500).json({ error: err?.message || "Failed to start consultation checkout" });
  }
});

router.patch(
  "/engagements/:id",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });

      const existing = await getEngagementById(req.params.id);
      if (!existing) return res.status(404).json({ error: "Engagement not found" });
      if (existing.seekerId !== uid && existing.earnerId !== uid) {
        return res.status(403).json({ error: "Not a participant on this engagement" });
      }

      const { milestone_status, pipeline_stage, review_stars, review_text_feedback, status } =
        req.body || {};

      // Booking decisions are earner-only and carry their own money handling.
      if (status === "accepted" || status === "declined") {
        if (existing.earnerId !== uid) {
          return res.status(403).json({ error: "Only the booked earner can accept or decline" });
        }
        if (status === "accepted") {
          const row = await acceptConsultation(existing.id, uid);
          if (!row) return res.status(409).json({ error: "This booking can no longer be accepted" });
          return res.json({ engagement_id: row.id, status: row.status });
        }
        const result = await declineConsultation(existing.id, uid, req.body?.reason);
        if (!result) return res.status(409).json({ error: "This booking can no longer be declined" });
        return res.json({ engagement_id: result.row.id, status: result.row.status, refund: result.refund });
      }

      if (!milestone_status && !pipeline_stage && review_stars === undefined && !status) {
        return res.status(400).json({
          error: "Provide milestone_status, pipeline_stage, status, or review_stars",
        });
      }
      if (pipeline_stage && !PIPELINE_STAGES.includes(pipeline_stage as any)) {
        return res.status(400).json({
          error: `pipeline_stage must be one of: ${PIPELINE_STAGES.join(", ")}`,
        });
      }

      const isEarner = existing.earnerId === uid;
      const isSeeker = existing.seekerId === uid;
      const isReviewOnly =
        review_stars !== undefined &&
        !pipeline_stage &&
        !status &&
        !milestone_status;

      if (pipeline_stage || status === "completed" || milestone_status === "completed") {
        if (isSeeker && !isEarner) {
          const currentStage = existing.pipelineStage || "corridor_match";
          if (
            !pipeline_stage ||
            !canSeekerAdvancePipeline(currentStage, pipeline_stage)
          ) {
            return res.status(403).json({
              error:
                "Seekers can only advance to the next self-service stage (application submitted or interviewing)",
            });
          }
        } else if (!isEarner) {
          return res.status(403).json({
            error: "Only the booked earner can advance pipeline or complete the engagement",
          });
        } else if (pipeline_stage) {
          const currentIdx = pipelineStageIndex(existing.pipelineStage || "corridor_match");
          const nextIdx = pipelineStageIndex(pipeline_stage);
          if (nextIdx <= currentIdx) {
            return res.status(400).json({ error: "Pipeline stage must advance forward" });
          }
        }
      }

      if (isReviewOnly) {
        const stage = existing.pipelineStage || "";
        const completed =
          existing.status === "completed" ||
          stage === "visa_approved" ||
          existing.milestoneStatus === "completed";
        if (!completed) {
          return res.status(400).json({
            error: "Reviews are available after the engagement is completed",
          });
        }
      }

      const row = await updateEngagementMilestone(req.params.id, {
        milestoneStatus: milestone_status,
        pipelineStage: pipeline_stage,
        reviewStars: review_stars,
        reviewTextFeedback: review_text_feedback,
        status,
      });
      if (!row) return res.status(404).json({ error: "Engagement not found" });

      const completed =
        status === "completed" ||
        milestone_status === "completed" ||
        pipeline_stage === "visa_approved";
      let escrow: unknown = null;
      if (completed && existing.earnerId === uid) {
        try {
          escrow = await releaseEscrowForEngagement(row.id);
        } catch (e) {
          console.warn("[MARKET] escrow release skipped:", e);
        }
      }

      res.json({
        engagement_id: row.id,
        milestone_status: row.milestoneStatus,
        pipeline_stage: row.pipelineStage,
        status: row.status,
        review_stars: row.reviewStars,
        review_text_feedback: row.reviewTextFeedback,
        escrow,
      });
    } catch (err: any) {
      console.error("[MARKET] update engagement failed:", err);
      res.status(500).json({ error: err?.message || "Failed to update engagement" });
    }
  }
);

router.get("/saved", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const rows = await listSavedBlueprints(uid);
    res.json({
      saved: rows.map((r) => ({
        id: r.id,
        blueprint_id: r.blueprintId,
        created_at: r.createdAt,
      })),
    });
  } catch (err: any) {
    console.error("[MARKET] list saved failed:", err);
    res.status(500).json({ error: err?.message || "Failed to list saved blueprints" });
  }
});

router.post("/saved", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const { blueprint_id } = req.body || {};
    if (!blueprint_id) return res.status(400).json({ error: "blueprint_id is required" });
    const row = await saveBlueprint(uid, String(blueprint_id));
    res.status(201).json({
      id: row.id,
      blueprint_id: row.blueprintId,
      created_at: row.createdAt,
    });
  } catch (err: any) {
    console.error("[MARKET] save failed:", err);
    res.status(500).json({ error: err?.message || "Failed to save blueprint" });
  }
});

router.delete(
  "/saved/:blueprintId",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });
      await unsaveBlueprint(uid, req.params.blueprintId);
      res.json({ ok: true });
    } catch (err: any) {
      console.error("[MARKET] unsave failed:", err);
      res.status(500).json({ error: err?.message || "Failed to unsave blueprint" });
    }
  }
);

router.get("/entitlements", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const rows = await listEntitlementsDetailed(uid);
    res.json({
      entitlements: rows.map((e) => ({
        id: e.id,
        blueprint_id: e.blueprintId,
        sale_id: e.saleId,
        created_at: e.createdAt,
      })),
    });
  } catch (err: any) {
    console.error("[MARKET] entitlements failed:", err);
    res.status(500).json({ error: err?.message || "Failed to list entitlements" });
  }
});

router.get("/spending", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const profile = await getProfileById(uid);
    if (!profile || profile.accountType !== "seeker") {
      return res.status(403).json({ error: "Spending summary is for seekers only" });
    }
    const summary = await getSeekerSpendingSummary(uid);
    res.json({
      total_spent_cents: summary.totalSpentCents,
      wallet_balance_cents: summary.walletBalanceCents,
      in_escrow_cents: summary.inEscrowCents,
      unlocked_count: summary.unlockedCount,
      consultation_count: summary.consultationCount,
      active_pipeline_count: summary.activePipelineCount,
      saved_count: summary.savedCount,
    });
  } catch (err: any) {
    console.error("[MARKET] spending failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load spending summary" });
  }
});

router.get("/earnings", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const profile = await getProfileById(uid);
    if (!profile || profile.accountType !== "earner") {
      return res.status(403).json({ error: "Earnings are for earners only" });
    }
    const summary = await getEarnerEarningsSummary(uid);
    res.json({
      gross_cents: summary.grossCents,
      held_cents: summary.heldCents,
      released_cents: summary.releasedCents,
      platform_fee_cents: summary.platformFeeCents,
      available_cents: summary.availableCents,
      paid_out_cents: summary.paidOutCents,
      pending_payout_cents: summary.pendingPayoutCents,
      sales_count: summary.salesCount,
      take_rate: 0.3,
      earner_share: "volume_tiered",
    });
  } catch (err: any) {
    console.error("[MARKET] earnings failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load earnings" });
  }
});

/**
 * Mentor directory. A seeker only sees earners who serve their route
 * (origin + destination, exact track first) unless they ask for `scope=all`.
 */
router.get("/earners", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    const limit = parseInt(String(req.query.limit || "50"), 10) || 50;
    const rows = await listPublicEarners(Math.max(limit, 200));
    const routesBy = await getRoutesForEarners(rows.map((e) => e.id));
    const seekerRoute = uid ? await getSeekerRoute(uid) : null;
    const scope: "route" | "all" = String(req.query.scope || "") === "all" || !seekerRoute ? "all" : "route";

    const annotated = rows.map((e) => {
      const od = (e.onboardingData || {}) as Record<string, unknown>;
      const routes = routesBy.get(e.id) || [];
      return {
        id: e.id,
        full_name: e.fullName,
        current_company: e.currentCompany,
        profile_verified: e.profileVerified,
        badge_visible: e.badgeVisible,
        success_score: e.successScore,
        role_title: od.roleTitle || od.role_title || null,
        current_country: od.currentCountry || od.current_country || null,
        visa_route: od.visaRouteUsed || od.visa_route || null,
        consultation_rate_cents: e.consultationRateCents ?? null,
        scheduling_url: e.schedulingUrl || null,
        accepting_bookings: e.acceptingBookings !== false,
        routes: routes.map((r) => ({ ...r, label: routeLabel(r) })),
        route_match: bestRouteMatch(seekerRoute, routes),
      };
    });
    const visible = (scope === "route" ? annotated.filter((e) => isOnRoute(e.route_match)) : annotated)
      .sort((a, b) => ROUTE_LEVEL_SCORE[b.route_match] - ROUTE_LEVEL_SCORE[a.route_match])
      .slice(0, limit);
    res.json({
      earners: visible,
      scope,
      seeker_route: seekerRoute,
      total_all_routes: annotated.length,
    });
  } catch (err: any) {
    console.error("[MARKET] list earners failed:", err);
    res.status(500).json({ error: err?.message || "Failed to list earners" });
  }
});

/** Routes this earner serves and how many seekers have selected each. */
router.get("/earner/routes", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const routes = await getEarnerRoutes(uid);
    const demand = await getRouteDemand(routes);
    res.json({
      routes: demand.map((d) => ({ ...d.route, label: routeLabel(d.route), seekers: d.seekers, exact: d.exact })),
    });
  } catch (err: any) {
    console.error("[MARKET] earner routes failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load routes" });
  }
});

router.get("/earner/performance", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    res.json(await getEarnerBlueprintPerformance(uid));
  } catch (err: any) {
    console.error("[MARKET] earner performance failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load performance" });
  }
});

/** Seeker opened a listing card; counted once per request, never for the owner. */
router.post("/blueprints/:id/view", async (req, res: Response) => {
  try {
    const decoded = req.headers.authorization ? await authenticateBearer(req as any) : null;
    const uid = decoded ? (decoded as any).uid || decoded.sub : null;
    const row = await getBlueprintById(req.params.id);
    if (!row || row.status !== "active") return res.status(404).json({ error: "Blueprint not found" });
    if (uid && row.earnerId === uid) return res.json({ ok: true, counted: false });
    await recordBlueprintView(row.id);
    res.json({ ok: true, counted: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to record view" });
  }
});

router.get("/earner/buyers", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const profile = await getProfileById(uid);
    if (!profile || profile.accountType !== "earner") {
      return res.status(403).json({ error: "Buyers list is for earners only" });
    }
    const buyers = await listEarnerBuyers(uid);
    res.json({ buyers, pipeline_stages: PIPELINE_STAGES });
  } catch (err: any) {
    console.error("[MARKET] earner buyers failed:", err);
    res.status(500).json({ error: err?.message || "Failed to list buyers" });
  }
});

router.get(
  "/earner/buyers/:seekerId/:blueprintId",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });
      const profile = await getProfileById(uid);
      if (!profile || profile.accountType !== "earner") {
        return res.status(403).json({ error: "Buyer detail is for earners only" });
      }
      const detail = await getEarnerBuyerDetail(uid, req.params.seekerId, req.params.blueprintId);
      if (!detail) return res.status(404).json({ error: "Buyer or blueprint not found" });
      res.json({ ...detail, pipeline_stages: PIPELINE_STAGES });
    } catch (err: any) {
      console.error("[MARKET] earner buyer detail failed:", err);
      res.status(500).json({ error: err?.message || "Failed to load buyer" });
    }
  }
);

router.post("/earner/guidance", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const profile = await getProfileById(uid);
    if (!profile || profile.accountType !== "earner") {
      return res.status(403).json({ error: "Guidance is for earners only" });
    }
    const { seeker_id, blueprint_id, message, pipeline_stage, checklist_item } = req.body || {};
    if (!seeker_id || !blueprint_id || !message) {
      return res.status(400).json({ error: "seeker_id, blueprint_id, and message are required" });
    }
    if (pipeline_stage && !PIPELINE_STAGES.includes(pipeline_stage)) {
      return res.status(400).json({ error: `Invalid pipeline_stage` });
    }
    const result = await pushEarnerGuidance({
      earnerId: uid,
      seekerId: String(seeker_id),
      blueprintId: String(blueprint_id),
      message: String(message),
      pipelineStage: pipeline_stage ? String(pipeline_stage) : undefined,
      checklistItem: checklist_item ? String(checklist_item) : undefined,
    });
    res.status(201).json(result);
  } catch (err: any) {
    console.error("[MARKET] push guidance failed:", err);
    res.status(500).json({ error: err?.message || "Failed to send guidance" });
  }
});

export default router;
