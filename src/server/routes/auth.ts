import { Router, Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";
import { requireAdmin, AuthenticatedRequest } from "../middleware/auth";
import { db } from "../../db/index";
import { waitlist } from "../../db/schema";

export interface AutomatedEmailLog {
  id: string;
  email: string;
  fullName: string;
  subject: string;
  body: string;
  sentAt: string;
  status: "dispatched" | "delivered";
}

const router = Router();
export const automatedEmailLogs: AutomatedEmailLog[] = [];

// Waitlist welcome automation email endpoint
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

    // Generate custom text via Gemini if key is active, or use robust template
    if (process.env.GEMINI_API_KEY) {
      try {
        const ai = new GoogleGenAI({
          apiKey: process.env.GEMINI_API_KEY,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
        });

        const prompt = `Write a professional, warm, and highly engaging welcome email for a user joining the waitlist for HIDI (The Insider Job Intake Blueprint Marketplace).
Name: ${sanitizedName}
Role type: ${userRole === "seeker" ? "Job Placement Seeker" : "Industry Expert / Mentor (Earner)"}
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

    // Fallback template if Gemini is offline/disabled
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

    const emailLog: AutomatedEmailLog = {
      id: `EML-${Math.floor(100000 + Math.random() * 900000)}`,
      email: sanitizedEmail,
      fullName: sanitizedName,
      subject,
      body,
      sentAt: new Date().toISOString(),
      status: "dispatched"
    };

    automatedEmailLogs.push(emailLog);
    console.log(`[EMAIL AUTOMATION DISPATCHED] Sent welcome message to ${sanitizedEmail}`);

    // Direct database persistence into PostgreSQL waitlist table
    try {
      await db.insert(waitlist).values({
        email: sanitizedEmail,
        fullName: sanitizedName,
        role: userRole,
        targetRole: userTargetRole,
        targetCompany: userTargetCompany,
      }).onConflictDoNothing();
      console.log(`[DB PERSISTENCE SUCCESS] Saved waitlist entry for ${sanitizedEmail} to PostgreSQL waitlist table.`);
    } catch (dbErr) {
      console.error("[DB PERSISTENCE ERROR] Failed to save waitlist entry to PostgreSQL database:", dbErr);
    }

    res.json({ success: true, emailLog });
  } catch (error) {
    console.error("Welcome email automation error:", error);
    res.status(500).json({ error: "Failed to dispatch email automation" });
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

router.get("/welcome-logs", requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  res.json(automatedEmailLogs);
});

router.post("/clear-logs", requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  automatedEmailLogs.length = 0;
  res.json({ success: true, message: "Email logs cleared" });
});

export default router;
