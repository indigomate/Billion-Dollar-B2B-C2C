import { Router, Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";
import { getFirestore } from "firebase-admin/firestore";
import { requireAdmin, AuthenticatedRequest, authenticateToken } from "../middleware/auth";
import { db } from "../../db/index";
import { waitlist } from "../../db/schema";
import {
  automatedEmailLogs,
  dispatchTransactionalEmail,
} from "../lib/email";
import { getFirebaseAdmin } from "../../lib/firebaseAdmin";

const router = Router();

router.post("/welcome", async (req: Request, res: Response) => {
  try {
    const { email, full_name, role, target_role, target_company } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required for welcome automation" });
    }

    const sanitizedEmail = email.trim().toLowerCase();
    const sanitizedName = (full_name || "Valued Member").trim();
    const userRole = role || "seeker";
    const userTargetRole = target_role || "General Intake";
    const userTargetCompany = target_company || "Elite Companies";

    let subject = `Welcome to HIDI, ${sanitizedName}! Your Priority Queue Spot is Verified`;
    let body = "";

    if (process.env.GEMINI_API_KEY) {
      try {
        const ai = new GoogleGenAI({
          apiKey: process.env.GEMINI_API_KEY,
          httpOptions: { headers: { "User-Agent": "aistudio-build" } },
        });

        const prompt = `Write a professional, warm, and highly engaging welcome email for a user joining the waitlist for HIDI (The Insider Job Intake Blueprint Marketplace).
Name: ${sanitizedName}
Role type: ${userRole === "seeker" ? "Job Placement Seeker" : userRole === "legal_partner" ? "Licensed Immigration Lawyer" : "Industry Expert / Mentor (Earner)"}
Target Role/Title: ${userTargetRole}
Target/Current Company: ${userTargetCompany}

In corporate/expert style, outline how HIDI enables users to copy placement blueprints and secure mentorship safely without employment leakage. Include 2-3 specific custom tips or words of encouragement for someone targeting the "${userTargetRole}" role at "${userTargetCompany}". Keep the tone premium, respectful, and encouraging. Respond with ONLY the email body in clear text paragraphs (no html tags, markdown headers or standard sign-offs; just the main email content).`;

        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [{ role: "user", parts: [{ text: prompt }] }],
        });

        body = response.text || "";
      } catch (geminiErr) {
        console.warn("Failed to generate custom welcome email with Gemini, using fallback template:", geminiErr);
      }
    }

    if (!body) {
      if (userRole === "seeker") {
        body = `Dear ${sanitizedName},

Thank you for claiming your priority spot on the HIDI Waitlist! We are excited to welcome you to our exclusive community of global job seekers and verified insiders.

Our database indicates your target milestone path is focused on securing a ${userTargetRole} placement at ${userTargetCompany}. HIDI is built precisely for this: to help you bypass traditional hurdles by photocopying successful, real-world onboarding blueprints, resume strategies, and visa-approved documents from people who have already made it inside.

Here are a few quick tips for your upcoming placement strategy:
1. Research the specific sub-groups and technology stacks at ${userTargetCompany} to focus your blueprint selection.
2. Structure your portfolio and technical case studies to match vetted insider standards.
3. Keep an eye on your inbox—we will dispatch first-priority invitation keys as soon as additional placement cohort slots open up.

We are thrilled to support you on this journey.

Sincerely,
The HIDI Executive Team`;
      } else if (userRole === "legal_partner") {
        body = `Dear ${sanitizedName},

Thank you for joining the HIDI Legal Partner waitlist.

Your firm interest covering ${userTargetRole} / ${userTargetCompany} corridors is noted. HIDI lists licensed counsel on a flat monthly subscription — never per-referral commissions — so bar ethics stay clean across UK, Canada, and Germany routes.

We will notify you when partner onboarding opens.

Sincerely,
The HIDI Executive Team`;
      } else {
        body = `Dear ${sanitizedName},

Thank you for registering your expertise as a Mentor and Industry Guide on the HIDI Waitlist!

As a professional in ${userTargetCompany} experienced with the ${userTargetRole} track, your guidance is an invaluable asset. HIDI provides an elegant, zero-leak guarantee marketplace where you can safely monetize your successful visa strategies, interview blueprints, and documents without employment disclosure or leakage risks.

We are currently reviewing candidate application caps. We will notify you as soon as your professional guide credentials are fully verified and activated for seeker consultation discovery.

Thank you for helping shape the future of peer-to-peer global placement.

Sincerely,
The HIDI Executive Team`;
      }
    }

    const emailLog = await dispatchTransactionalEmail({
      to: sanitizedEmail,
      subject,
      body,
      fullName: sanitizedName,
      type: "waitlist_welcome",
    });

    try {
      await db
        .insert(waitlist)
        .values({
          email: sanitizedEmail,
          fullName: sanitizedName,
          role: userRole,
          targetRole: userTargetRole,
          targetCompany: userTargetCompany,
        })
        .onConflictDoNothing();
      console.log(`[DB PERSISTENCE SUCCESS] Saved waitlist entry for ${sanitizedEmail}`);
    } catch (dbErr) {
      console.error("[DB PERSISTENCE ERROR] Failed to save waitlist entry:", dbErr);
    }

    if (emailLog.status === "failed") {
      // Waitlist persistence still succeeded — surface email failure without blocking signup sync.
      return res.status(200).json({
        success: true,
        warning: emailLog.error || "Welcome email failed to send. Entry was saved.",
        emailLog,
      });
    }

    res.json({ success: true, emailLog });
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

    const subject = `You're invited — HIDI priority access is open`;
    const body = `Dear ${sanitizedName},

You have a priority invitation to HIDI.

Your waitlist profile (${userRole}) targeting ${userTargetRole} at ${userTargetCompany} is ready for the next step.

Open HIDI and sign in with this email to claim your place:
https://hidijobs.com/dashboard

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
      });
    }

    res.json({ success: true, emailLog });
  } catch (error: any) {
    console.error("Priority invite email error:", error);
    res.status(500).json({ error: error?.message || "Failed to send invite" });
  }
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

router.get("/entries", async (_req: Request, res: Response) => {
  try {
    const entries = await db.select().from(waitlist);
    res.json(entries);
  } catch (error) {
    console.error("Failed to query waitlist table from DB:", error);
    res.json([]);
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
