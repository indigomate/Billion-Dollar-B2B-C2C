import { Router, Request, Response } from "express";
import { requireAdmin, AuthenticatedRequest, authenticateToken } from "../middleware/auth";
import {
  automatedEmailLogs,
  dispatchTransactionalEmail,
} from "../lib/email";
import { getFirebaseAdmin } from "../../lib/firebaseAdmin";
import { getFirestore } from "firebase-admin/firestore";
import {
  getWaitlistCountsFromDb,
  insertWaitlistEntry,
  listWaitlistEntries,
  markWaitlistInvited,
  ensureWaitlistForInvite,
  redeemWaitlistInvite,
  getWaitlistByInviteCode,
} from "../lib/data-plane";
import { enqueueWelcome } from "../lib/queue";
import { createApiRateLimiter } from "../lib/rate-limit";
import crypto from "crypto";

const router = Router();

function appBaseUrl() {
  return (process.env.APP_URL || process.env.FRONTEND_URL || "https://hidijobs.com").replace(/\/$/, "");
}

function makeInviteCode() {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

const waitlistJoinLimiter = createApiRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  prefix: "rl:hidi:waitlist:",
  message: { error: "Too many waitlist joins from this IP. Try again later." },
});

const BASE_SEEKERS = 184;
const BASE_EARNERS = 142;

router.post("/join", waitlistJoinLimiter, async (req: Request, res: Response) => {
  try {
    const {
      email,
      full_name,
      role,
      target_role,
      target_company,
      corridor_id,
      origin_country,
      destination_country,
      visa_category,
      firm_name,
      bar_number,
      jurisdiction,
    } = req.body || {};

    if (!email || typeof email !== "string") {
      return res.status(400).json({ error: "Email is required" });
    }

    const sanitizedEmail = email.trim().toLowerCase();
    const userRole = role || "seeker";

    const counts = await getWaitlistCountsFromDb();
    const seekerTotal = BASE_SEEKERS + counts.seekerCount;
    const earnerTotal = BASE_EARNERS + counts.earnerCount;
    if (userRole === "seeker" && seekerTotal >= 1000) {
      return res.status(409).json({ error: "The seeker waitlist is fully saturated at 1,000 members." });
    }
    if (userRole === "earner" && earnerTotal >= 1000) {
      return res.status(409).json({ error: "The earner waitlist is fully saturated at 1,000 members." });
    }

    const inserted = await insertWaitlistEntry({
      email: sanitizedEmail,
      fullName: full_name,
      role: userRole,
      targetRole: target_role,
      targetCompany: target_company,
      corridorId: corridor_id,
      originCountry: origin_country,
      destinationCountry: destination_country,
      visaCategory: visa_category,
      firmName: firm_name,
      barNumber: bar_number,
      jurisdiction,
    });

    let mode: "queued" | "inline" | "skipped" = "skipped";
    if (inserted) {
      mode = await enqueueWelcome({
        type: "waitlist_welcome",
        email: sanitizedEmail,
        full_name,
        role: userRole,
        target_role,
        target_company,
        corridor_id,
        origin_country,
        destination_country,
        visa_category,
        firm_name,
        bar_number,
        jurisdiction,
      });
    }

    res.status(inserted ? 201 : 200).json({
      success: true,
      alreadyJoined: !inserted,
      welcome: mode,
    });
  } catch (error: any) {
    console.error("[WAITLIST] join failed:", error);
    res.status(500).json({ error: error?.message || "Failed to join waitlist" });
  }
});

router.get("/counts", async (_req: Request, res: Response) => {
  try {
    const counts = await getWaitlistCountsFromDb();
    res.json({
      seekerCount: BASE_SEEKERS + counts.seekerCount,
      earnerCount: BASE_EARNERS + counts.earnerCount,
      legalPartnerCount: counts.legalPartnerCount,
      raw: counts,
    });
  } catch (error) {
    console.error("[WAITLIST] counts failed:", error);
    res.json({ seekerCount: BASE_SEEKERS, earnerCount: BASE_EARNERS, legalPartnerCount: 0 });
  }
});

/** @deprecated Prefer POST /join — kept for offline sync compatibility */
router.post("/welcome", waitlistJoinLimiter, async (req: Request, res: Response) => {
  try {
    const { email, full_name, role, target_role, target_company } = req.body || {};
    if (!email) {
      return res.status(400).json({ error: "Email is required for welcome automation" });
    }
    const mode = await enqueueWelcome({
      type: "waitlist_welcome",
      email,
      full_name,
      role,
      target_role,
      target_company,
      corridor_id: req.body?.corridor_id,
      origin_country: req.body?.origin_country,
      destination_country: req.body?.destination_country,
      visa_category: req.body?.visa_category,
      firm_name: req.body?.firm_name,
      bar_number: req.body?.bar_number,
      jurisdiction: req.body?.jurisdiction,
    });
    res.json({ success: true, welcome: mode });
  } catch (error) {
    console.error("Welcome email automation error:", error);
    res.status(500).json({ error: "Failed to dispatch email automation" });
  }
});

router.post("/invite", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { email, full_name, role, target_role, target_company } = req.body || {};
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }
    const sanitizedEmail = String(email).trim().toLowerCase();
    const sanitizedName = String(full_name || "HIDI Member").trim();
    const userRole = role || "seeker";
    const userTargetRole = target_role || "your target role";
    const userTargetCompany = target_company || "your target company";

    await ensureWaitlistForInvite({
      email: sanitizedEmail,
      fullName: sanitizedName,
      role: userRole,
    });
    const inviteCode = makeInviteCode();
    await markWaitlistInvited(sanitizedEmail, inviteCode);

    const signupUrl = `${appBaseUrl()}/signup?code=${inviteCode}&email=${encodeURIComponent(sanitizedEmail)}`;
    const subject = `You're invited — HIDI priority access is open`;
    const body = `Dear ${sanitizedName},

You have a priority invitation to HIDI.

Your waitlist profile (${userRole}) targeting ${userTargetRole} at ${userTargetCompany} is ready.

Use this invite code: ${inviteCode}

Create your account here:
${signupUrl}

If you have any trouble signing in, reply to this email and our team will help.

— The HIDI Team`;

    const emailLog = await dispatchTransactionalEmail({
      to: sanitizedEmail,
      subject,
      body,
      fullName: sanitizedName,
      type: "priority_invite",
    });

    try {
      const adminApp = getFirebaseAdmin();
      if (adminApp) {
        await getFirestore(adminApp).collection("email_logs").add({
          ...emailLog,
          type: "priority_invite",
          invite_code: inviteCode,
          invited_by: req.user?.email || "",
        });
      }
    } catch (persistErr) {
      console.warn("[EMAIL] Failed to persist invite log:", persistErr);
    }

    if (emailLog.status === "failed") {
      return res.status(502).json({
        success: false,
        error: emailLog.error || "Invite email failed. Verify SendGrid sender identity.",
        emailLog,
        inviteCode,
        signupUrl,
      });
    }

    res.json({ success: true, emailLog, inviteCode, signupUrl });
  } catch (error: any) {
    console.error("Priority invite email error:", error);
    res.status(500).json({ error: error?.message || "Failed to send invite" });
  }
});

router.get("/invite/validate", async (req: Request, res: Response) => {
  try {
    const code = String(req.query.code || "").trim();
    if (!code) return res.status(400).json({ valid: false, error: "code required" });
    const entry = await getWaitlistByInviteCode(code);
    if (!entry) return res.json({ valid: false });
    res.json({
      valid: true,
      email: entry.email,
      full_name: entry.fullName,
      role: entry.role,
      status: entry.status,
    });
  } catch (error: any) {
    res.status(500).json({ valid: false, error: error?.message || "Validate failed" });
  }
});

router.post("/invite/redeem", async (req: Request, res: Response) => {
  try {
    const code = String(req.body?.code || "").trim();
    const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : undefined;
    if (!code) return res.status(400).json({ ok: false, error: "code required" });
    const result = await redeemWaitlistInvite(code, email);
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: result.reason });
    }
    res.json({
      ok: true,
      already: result.already,
      email: result.entry.email,
      role: result.entry.role,
      full_name: result.entry.fullName,
    });
  } catch (error: any) {
    res.status(500).json({ ok: false, error: error?.message || "Redeem failed" });
  }
});

/** Open signup is allowed when OPEN_SIGNUP=true, otherwise invite code required */
router.get("/signup-policy", (_req: Request, res: Response) => {
  const open = process.env.OPEN_SIGNUP === "true" || process.env.VITE_OPEN_SIGNUP === "true";
  res.json({ openSignup: open, inviteRequired: !open });
});

router.post("/session-confirmation", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { email, full_name, session_title, meet_link, starts_at, guide_name } = req.body || {};
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }
    const name = (full_name || "HIDI Member").trim();
    const subject = `Session confirmed: ${session_title || "1-on-1 Mentorship"}`;
    const body = `Dear ${name},

Your HIDI session is confirmed.

Guide: ${guide_name || "Your industry insider"}
Session: ${session_title || "1-on-1 Mentorship"}
Starts: ${starts_at || "See your calendar invite"}
Meet link: ${meet_link || "Will appear in your Google Calendar event"}

Please join 2 minutes early and bring the role/company you are targeting.

— The HIDI Team`;

    const emailLog = await dispatchTransactionalEmail({
      to: String(email).trim().toLowerCase(),
      subject,
      body,
      fullName: name,
      type: "session_confirmation",
    });

    if (emailLog.status === "failed") {
      return res.status(502).json({ success: false, error: emailLog.error, emailLog });
    }
    res.json({ success: true, emailLog });
  } catch (error: any) {
    console.error("Session confirmation email error:", error);
    res.status(500).json({ error: error?.message || "Failed to send confirmation" });
  }
});

router.get("/entries", requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const rows = await listWaitlistEntries(1000);
    res.json(
      rows.map((e) => ({
        id: e.id,
        email: e.email,
        full_name: e.fullName,
        fullName: e.fullName,
        role: e.role,
        target_role: e.targetRole,
        targetRole: e.targetRole,
        target_company: e.targetCompany,
        targetCompany: e.targetCompany,
        corridor_id: e.corridorId,
        origin_country: e.originCountry,
        destination_country: e.destinationCountry,
        visa_category: e.visaCategory,
        firm_name: e.firmName,
        bar_number: e.barNumber,
        jurisdiction: e.jurisdiction,
        status: e.status,
        invite_code: e.inviteCode,
        invited_at: e.invitedAt,
        created_at: e.createdAt,
        createdAt: e.createdAt,
      }))
    );
  } catch (error: any) {
    console.error("Failed to query waitlist table from DB:", error);
    res.status(500).json({
      error: "Failed to load waitlist entries",
      detail: error?.cause?.message || error?.message || String(error),
    });
  }
});

router.get("/welcome-logs", requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  res.json(automatedEmailLogs);
});

router.post("/clear-logs", requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  automatedEmailLogs.length = 0;
  res.json({ success: true, message: "Email logs cleared" });
});

export default router;
