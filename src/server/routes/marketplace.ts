import { Router, Response } from "express";
import crypto from "crypto";
import { authenticateToken, authenticateBearer, AuthenticatedRequest } from "../middleware/auth";
import {
  archiveBlueprint,
  createBlueprint,
  createEngagement,
  createEscrowRecord,
  ensureProfileStub,
  getBlueprintById,
  getEarnerEarningsSummary,
  getEngagementById,
  getOrCreateBlueprintWorkspace,
  getProfileById,
  listActiveBlueprints,
  listEngagementsForUser,
  listEntitlementsDetailed,
  listPublicEarners,
  listSavedBlueprints,
  releaseEscrowForEngagement,
  saveBlueprint,
  seekerHasBlueprintEntitlement,
  unsaveBlueprint,
  updateBlueprintWorkspace,
  updateEngagementMilestone,
  PIPELINE_STAGES,
  type AiChatMessage,
  type ChecklistItem,
} from "../lib/data-plane";
import { enqueueOrRunGemini } from "../lib/queue";

const router = Router();

function mapBlueprint(b: any) {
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

    const { items, nextCursor } = await listActiveBlueprints({
      limit,
      cursor,
      earnerId,
      includeArchived: mine,
    });
    res.json({
      blueprints: items.map(mapBlueprint),
      nextCursor,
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

    const owned = await seekerHasBlueprintEntitlement(uid, req.params.id);
    const earner = await getProfileById(row.earnerId);
    const od = (earner?.onboardingData || {}) as Record<string, unknown>;

    const base = mapBlueprint(row);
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
  "/blueprints/:id/workspace",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });

      const owned = await seekerHasBlueprintEntitlement(uid, req.params.id);
      if (!owned) return res.status(403).json({ error: "Unlock this blueprint to access the workspace" });

      const workspace = await getOrCreateBlueprintWorkspace(uid, req.params.id);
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

      const { notes, checklist, folder_label } = req.body || {};
      const patch: {
        notes?: string;
        checklist?: ChecklistItem[];
        folder_label?: string | null;
      } = {};

      if (notes !== undefined) patch.notes = String(notes).slice(0, 12000);
      if (folder_label !== undefined) patch.folder_label = folder_label ? String(folder_label).slice(0, 80) : null;
      if (checklist !== undefined && Array.isArray(checklist)) {
        patch.checklist = checklist.slice(0, 40).map((item: ChecklistItem) => ({
          id: String(item.id || crypto.randomUUID()).slice(0, 64),
          text: String(item.text || "").slice(0, 500),
          done: Boolean(item.done),
        }));
      }

      const workspace = await updateBlueprintWorkspace(uid, req.params.id, patch);
      res.json({ workspace });
    } catch (err: any) {
      console.error("[MARKET] update workspace failed:", err);
      res.status(500).json({ error: err?.message || "Failed to update workspace" });
    }
  }
);

function buildBlueprintAiFallback(blueprint: ReturnType<typeof mapBlueprint>, action: string, message?: string) {
  const title = blueprint.title || blueprint.role_title;
  const corridor = blueprint.destination_country;
  const company = blueprint.company_name || "the target employer";
  if (action === "summary") {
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
  }
  return `For **${title}** (${corridor}): ${message || "Focus on tailoring your application to corridor norms, highlighting transferable impact, and preparing for employer-specific interview loops. Message your earner for role-specific nuance."}`;
}

router.post("/blueprints/:id/ai", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const owned = await seekerHasBlueprintEntitlement(uid, req.params.id);
    if (!owned) return res.status(403).json({ error: "Unlock this blueprint to use AI features" });

    const row = await getBlueprintById(req.params.id);
    if (!row) return res.status(404).json({ error: "Blueprint not found" });

    const { action, message } = req.body || {};
    const act = action === "chat" ? "chat" : "summary";
    const userMessage = message ? String(message).slice(0, 2000) : "";

    const blueprint = mapBlueprint(row);
    const workspace = await getOrCreateBlueprintWorkspace(uid, req.params.id);

    let replyText = "";
    let provider = "fallback";

    if (process.env.GEMINI_API_KEY) {
      const context = [
        `Blueprint: ${blueprint.title || blueprint.role_title}`,
        `Company: ${blueprint.company_name || "N/A"}`,
        `Corridor: ${blueprint.destination_country}`,
        `Industry: ${blueprint.industry_track || "general"}`,
        blueprint.description_text ? `Description: ${blueprint.description_text}` : "",
        workspace.notes ? `Seeker notes: ${workspace.notes.slice(0, 800)}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const prompt =
        act === "summary"
          ? `Generate a structured premium playbook summary for a seeker who purchased this placement blueprint. Use markdown headings and bullet lists. Be actionable and corridor-specific.\n\n${context}`
          : `You are the AI guide inside a purchased HIDI placement blueprint workspace. Answer concisely with actionable advice. Context:\n${context}\n\nSeeker question: ${userMessage}`;

      const result = await enqueueOrRunGemini({
        type: "gemini_analyze",
        prompt,
        userId: uid,
      });
      replyText = result.text || buildBlueprintAiFallback(blueprint, act, userMessage);
      provider = result.mode === "queued" ? "gemini_queued" : "gemini";
    } else {
      replyText = buildBlueprintAiFallback(blueprint, act, userMessage);
    }

    const now = new Date().toISOString();
    const aiChat: AiChatMessage[] = [...workspace.ai_chat];

    if (act === "chat" && userMessage) {
      aiChat.push({ role: "user", content: userMessage, at: now });
      aiChat.push({ role: "assistant", content: replyText, at: now });
    }

    const updated = await updateBlueprintWorkspace(uid, req.params.id, {
      ai_summary: act === "summary" ? replyText : workspace.ai_summary,
      ai_chat: act === "chat" ? aiChat.slice(-40) : workspace.ai_chat,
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

    const {
      title,
      role_title,
      company_name,
      destination_country,
      blueprint_document_url,
      description_text,
      industry_track,
      token_price,
    } = req.body || {};

    const resolvedTitle = title || role_title || "Placement Blueprint";
    const row = await createBlueprint({
      earnerId: uid,
      title: resolvedTitle,
      roleTitle: role_title || resolvedTitle,
      companyName: company_name,
      targetCountry: destination_country || "global",
      documentUrl: blueprint_document_url,
      descriptionText: description_text,
      industryTrack: industry_track || "general",
      tokenPrice: token_price ? String(token_price) : undefined,
    });

    res.status(201).json(mapBlueprint(row));
  } catch (err: any) {
    console.error("[MARKET] create blueprint failed:", err);
    res.status(500).json({ error: err?.message || "Failed to create blueprint" });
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
    res.json({
      engagements: items.map((e) => ({
        engagement_id: e.id,
        seeker_id: e.seekerId,
        earner_id: e.earnerId,
        seeker_name: (e as any).seekerName || null,
        earner_name: (e as any).earnerName || null,
        earner_company: (e as any).earnerCompany || null,
        blueprint_id: e.blueprintId,
        scheduling_url: e.schedulingUrl || "",
        booking_type: e.bookingType || "",
        milestone_status: e.milestoneStatus || "application_submitted",
        pipeline_stage: e.pipelineStage || "corridor_match",
        status: e.status,
        review_stars: e.reviewStars,
        review_text_feedback: e.reviewTextFeedback,
        created_at: e.createdAt,
      })),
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
      milestone_status,
      pipeline_stage,
      seeker_id,
    } = req.body || {};
    const seekerId = uid;
    if (!earner_id) return res.status(400).json({ error: "earner_id is required" });
    void seeker_id;

    await ensureProfileStub({
      id: seekerId,
      email: req.user?.email || `${seekerId}@hidijobs.local`,
    });
    await ensureProfileStub({
      id: earner_id,
      email: `${earner_id}@hidijobs.local`,
      accountType: "earner",
    });

    const row = await createEngagement({
      seekerId,
      earnerId: earner_id,
      blueprintId: blueprint_id,
      schedulingUrl: scheduling_url,
      bookingType: booking_type,
      milestoneStatus: milestone_status,
      pipelineStage: pipeline_stage,
    });

    // Hold consultation fee in escrow (70/30 split)
    const amountCents = Math.max(0, Math.round(Number(req.body?.amount_cents || 5000)));
    const earnerPayout = Math.round(amountCents * 0.7);
    const platformFee = amountCents - earnerPayout;
    try {
      await createEscrowRecord({
        publicId: `eng_${row.id}`,
        guideId: earner_id,
        seekerId,
        amountCents,
        earnerPayoutCents: earnerPayout,
        platformFeeCents: platformFee,
      });
    } catch (escrowErr) {
      console.warn("[MARKET] escrow hold skipped:", escrowErr);
    }

    res.status(201).json({
      engagement_id: row.id,
      seeker_id: row.seekerId,
      earner_id: row.earnerId,
      blueprint_id: row.blueprintId,
      scheduling_url: row.schedulingUrl || "",
      booking_type: row.bookingType || "",
      milestone_status: row.milestoneStatus,
      pipeline_stage: row.pipelineStage,
      created_at: row.createdAt,
      escrow_public_id: `eng_${row.id}`,
    });
  } catch (err: any) {
    console.error("[MARKET] create engagement failed:", err);
    res.status(500).json({ error: err?.message || "Failed to create engagement" });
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

      // Only the earner advances pipeline / completes escrow release
      if (
        (pipeline_stage || status === "completed" || milestone_status === "completed") &&
        existing.earnerId !== uid
      ) {
        return res.status(403).json({
          error: "Only the booked earner can advance pipeline or complete the engagement",
        });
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
      earner_share: 0.7,
    });
  } catch (err: any) {
    console.error("[MARKET] earnings failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load earnings" });
  }
});

router.get("/earners", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const limit = parseInt(String(req.query.limit || "50"), 10) || 50;
    const rows = await listPublicEarners(limit);
    res.json({
      earners: rows.map((e) => {
        const od = (e.onboardingData || {}) as Record<string, unknown>;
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
        };
      }),
    });
  } catch (err: any) {
    console.error("[MARKET] list earners failed:", err);
    res.status(500).json({ error: err?.message || "Failed to list earners" });
  }
});

export default router;
