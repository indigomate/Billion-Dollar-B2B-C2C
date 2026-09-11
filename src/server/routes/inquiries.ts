import { Router, Response } from "express";
import { authenticateToken, AuthenticatedRequest, requireAdmin } from "../middleware/auth";
import {
  createInquiry,
  getInquiryById,
  getLatestVerification,
  getProfileById,
  listInquiriesForUser,
  listLegalPartners,
  listPendingVerifications,
  reviewVerification,
  submitVerification,
  updateInquiryStatus,
} from "../lib/data-plane";

const router = Router();

router.get("/lawyers", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const corridor = typeof req.query.corridor === "string" ? req.query.corridor : undefined;
    const lawyers = await listLegalPartners(corridor);
    res.json({ lawyers });
  } catch (err: unknown) {
    console.error("[INQUIRIES] list lawyers failed:", err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to list lawyers" });
  }
});

router.get("/", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const profile = await getProfileById(uid);
    if (!profile) return res.status(404).json({ error: "Profile not found" });

    const role =
      profile.accountType === "legal_partner" ? "legal_partner" : ("seeker" as const);
    const rows = await listInquiriesForUser(uid, role);

    res.json({
      inquiries: rows.map((i) => ({
        id: i.id,
        seeker_id: i.seekerId,
        seeker_name: (i as any).seekerName || null,
        seeker_email: (i as any).seekerEmail || null,
        lawyer_id: i.lawyerId,
        corridor: i.corridor,
        subject: i.subject,
        message: i.message,
        status: i.status,
        pipeline_stage: (i as { pipelineStage?: string | null }).pipelineStage || null,
        created_at: i.createdAt,
        updated_at: i.updatedAt,
      })),
      open_count: rows.filter((i) => i.status === "open").length,
    });
  } catch (err: any) {
    console.error("[INQUIRIES] list failed:", err);
    res.status(500).json({ error: err?.message || "Failed to list inquiries" });
  }
});

router.post("/", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const profile = await getProfileById(uid);
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    if (profile.accountType !== "seeker" && profile.accountType !== "legal_partner") {
      // allow seekers primarily; legal partners can also log notes as seeker proxy not needed
    }

    const { message, corridor, subject, lawyer_id, seeker_id, blueprint_id } = req.body || {};
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "message is required" });
    }

    const seekerId =
      profile.accountType === "seeker" ? uid : seeker_id || uid;

    const row = await createInquiry({
      seekerId,
      lawyerId: lawyer_id,
      corridor,
      subject,
      message: message.trim(),
      blueprintId: blueprint_id,
    });

    res.status(201).json({
      id: row.id,
      seeker_id: row.seekerId,
      lawyer_id: row.lawyerId,
      corridor: row.corridor,
      subject: row.subject,
      message: row.message,
      status: row.status,
      created_at: row.createdAt,
    });
  } catch (err: any) {
    console.error("[INQUIRIES] create failed:", err);
    res.status(500).json({ error: err?.message || "Failed to create inquiry" });
  }
});

router.patch("/:id", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const profile = await getProfileById(uid);
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    if (profile.accountType !== "legal_partner") {
      return res.status(403).json({ error: "Only legal partners can update inquiry status" });
    }

    const { status } = req.body || {};
    const allowed = ["open", "accepted", "declined", "closed"];
    if (!status || !allowed.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${allowed.join(", ")}` });
    }

    const existing = await getInquiryById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Inquiry not found" });

    if (existing.lawyerId && existing.lawyerId !== uid) {
      return res.status(403).json({ error: "Inquiry assigned to another partner" });
    }

    const row = await updateInquiryStatus(req.params.id, {
      status,
      lawyerId: uid,
    });

    res.json({
      id: row!.id,
      status: row!.status,
      lawyer_id: row!.lawyerId,
      updated_at: row!.updatedAt,
    });
  } catch (err: any) {
    console.error("[INQUIRIES] update failed:", err);
    res.status(500).json({ error: err?.message || "Failed to update inquiry" });
  }
});

/** Earner verification — mounted under inquiries router also at /api/verification via server */
export const verificationRouter = Router();

verificationRouter.get(
  "/",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });
      const profile = await getProfileById(uid);
      if (!profile || profile.accountType !== "earner") {
        return res.status(403).json({ error: "Verification is for earners only" });
      }
      const latest = await getLatestVerification(uid);
      res.json({
        submission: latest
          ? {
              id: latest.id,
              linkedin_url: latest.linkedinUrl,
              cv_document_url: latest.cvDocumentUrl,
              calendly_url: latest.calendlyUrl,
              bio: latest.bio,
              document_urls: latest.documentUrls,
              status: latest.status,
              reviewer_notes: latest.reviewerNotes,
              created_at: latest.createdAt,
              updated_at: latest.updatedAt,
            }
          : null,
        profile_verified: profile.profileVerified,
        badge_visible: profile.badgeVisible,
      });
    } catch (err: any) {
      console.error("[VERIFICATION] get failed:", err);
      res.status(500).json({ error: err?.message || "Failed to load verification" });
    }
  }
);

verificationRouter.post(
  "/",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });
      const profile = await getProfileById(uid);
      if (!profile || profile.accountType !== "earner") {
        return res.status(403).json({ error: "Verification is for earners only" });
      }

      const { linkedin_url, cv_document_url, calendly_url, bio, document_urls } = req.body || {};
      const row = await submitVerification({
        earnerId: uid,
        linkedinUrl: linkedin_url,
        cvDocumentUrl: cv_document_url,
        calendlyUrl: calendly_url,
        bio,
        documentUrls: document_urls,
      });

      res.status(201).json({
        id: row.id,
        status: row.status,
        created_at: row.createdAt,
      });
    } catch (err: any) {
      console.error("[VERIFICATION] submit failed:", err);
      res.status(500).json({ error: err?.message || "Failed to submit verification" });
    }
  }
);

verificationRouter.get(
  "/admin/all",
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { listAllVerifications } = await import("../lib/data-plane");
      const limit = parseInt(String(req.query.limit || "100"), 10) || 100;
      const rows = await listAllVerifications(limit);
      res.json({
        submissions: rows.map((r) => ({
          id: r.id,
          earner_id: r.earnerId,
          full_name: r.fullName,
          email: r.email,
          linkedin_url: r.linkedinUrl,
          cv_document_url: r.cvDocumentUrl,
          calendly_url: r.calendlyUrl,
          bio: r.bio,
          status: r.status,
          rejection_reason: r.reviewerNotes,
          created_at: r.createdAt,
        })),
      });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Failed to list verifications" });
    }
  }
);

verificationRouter.get(
  "/admin/pending",
  requireAdmin,
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const rows = await listPendingVerifications();
      res.json({
        submissions: rows.map((r) => ({
          id: r.id,
          earner_id: r.earnerId,
          full_name: r.fullName,
          email: r.email,
          linkedin_url: r.linkedinUrl,
          cv_document_url: r.cvDocumentUrl,
          calendly_url: r.calendlyUrl,
          bio: r.bio,
          status: r.status,
          created_at: r.createdAt,
        })),
      });
    } catch (err: any) {
      console.error("[VERIFICATION] admin list failed:", err);
      res.status(500).json({ error: err?.message || "Failed to list verifications" });
    }
  }
);

verificationRouter.patch(
  "/admin/:id",
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const status = String(req.body?.status || "");
      if (status !== "approved" && status !== "rejected") {
        return res.status(400).json({ error: "status must be approved or rejected" });
      }
      const row = await reviewVerification({
        id: req.params.id,
        status,
        reviewerNotes: req.body?.reviewer_notes,
      });
      if (!row) return res.status(404).json({ error: "Submission not found" });
      res.json({ id: row.id, status: row.status, earner_id: row.earnerId });
    } catch (err: any) {
      console.error("[VERIFICATION] review failed:", err);
      res.status(500).json({ error: err?.message || "Failed to review verification" });
    }
  }
);

export default router;
