import { Router, Response, Request } from "express";
import { AuthenticatedRequest, authenticateToken } from "../middleware/auth";
import { dispatchTransactionalEmail } from "../lib/email";
import { sendHidiPasswordResetEmail, sendHidiVerifyEmail } from "../lib/auth-emails";

/**
 * Transactional email endpoints. The invite-only waitlist that used to live
 * here was retired when sign-up opened; sign-up is now always open.
 */
const router = Router();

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

router.post("/password-reset", async (req: Request, res: Response) => {
  const email = String(req.body?.email || "")
    .trim()
    .toLowerCase();
  if (!email || !email.includes("@")) {
    return res.status(400).json({ error: "Enter a valid email." });
  }
  const result = await sendHidiPasswordResetEmail(email);
  if (result === "fallback") {
    return res.status(503).json({ ok: false, fallback: true });
  }
  return res.json({ ok: true });
});

router.post("/verify-email", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  const email = String(req.user?.email || "")
    .trim()
    .toLowerCase();
  if (!email) {
    return res.status(400).json({ error: "No email on this session." });
  }
  const result = await sendHidiVerifyEmail(email);
  if (result === "fallback") {
    return res.status(503).json({ ok: false, fallback: true });
  }
  return res.json({ ok: true });
});

export default router;
