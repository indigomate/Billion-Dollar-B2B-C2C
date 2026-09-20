import { Router, Response, Request } from "express";
import { AuthenticatedRequest, authenticateToken } from "../middleware/auth";
import { dispatchTransactionalEmail } from "../lib/email";
import { sendHidiPasswordResetEmail, sendHidiVerifyEmail } from "../lib/auth-emails";
import { verifyJobDigestUnsubscribeToken } from "../lib/job-digest-token";
import { setJobDigestOptOut } from "../lib/job-digest-campaign";
import { setEducationOptOut } from "../lib/education-campaign";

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

function unsubscribeHtml(ok: boolean, purpose: "job_digest" | "education" = "job_digest"): string {
  const jobCopy = purpose === "education";
  const title = !ok
    ? "This unsubscribe link is invalid"
    : jobCopy
      ? "Corridor briefs stopped"
      : "Job emails stopped";
  const body = !ok
    ? "The link may have expired. Sign in and turn off emails in Settings."
    : jobCopy
      ? "You will no longer receive HIDI corridor visa briefs. You can turn them back on in Settings."
      : "You will no longer receive HIDI corridor job emails. You can turn them back on in Settings.";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${title}</title></head>
<body style="font-family:Inter,Segoe UI,Arial,sans-serif;background:#f8fafc;color:#0F2934;padding:40px 16px;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:24px;">
    <div style="font-weight:800;letter-spacing:0.06em;">HIDI</div>
    <h1 style="font-size:20px;margin:16px 0 8px;">${title}</h1>
    <p style="font-size:14px;line-height:1.6;color:#475569;">${body}</p>
    <p style="margin:20px 0 0;"><a href="https://hidijobs.com/dashboard/settings" style="color:#107A65;font-weight:700;">Open settings</a></p>
  </div>
</body></html>`;
}

async function handleJobDigestUnsubscribe(req: Request, res: Response) {
  const token = String(req.query.token || req.body?.token || "");
  const parsed = verifyJobDigestUnsubscribeToken(token);
  if (!parsed) {
    res.status(400).type("html").send(unsubscribeHtml(false));
    return;
  }
  switch (parsed.purpose) {
    case "education":
      await setEducationOptOut(parsed.uid, true);
      break;
    case "job_digest":
      await setJobDigestOptOut(parsed.uid, true);
      break;
    default: {
      const exhaustive: never = parsed.purpose;
      void exhaustive;
      res.status(400).type("html").send(unsubscribeHtml(false));
      return;
    }
  }
  res.type("html").send(unsubscribeHtml(true, parsed.purpose));
}

router.get("/unsubscribe", handleJobDigestUnsubscribe);
router.post("/unsubscribe", handleJobDigestUnsubscribe);

export default router;
