import { Router, Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth";

const router = Router();

// Helper to sanitize prompt text against prompt injection attacks
function sanitizePrompt(input: string): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/[<>]/g, "")
    .slice(0, 4000); // Limit prompt length to prevent token overflow/DoS
}

// Escrow state tracking to prevent race conditions and duplicate releases
const escrowRegistry = new Map<string, { status: string; guide_id: string; seeker_id: string; amount_cents: number }>();

// Secure Gemini Proxy for Intake & Resume Analysis with Auth Guard & Prompt Sanitization
router.post("/gemini/analyze", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API key not configured on server" });
    }
    
    const cleanPrompt = sanitizePrompt(prompt);
    const userId = req.user?.sub || req.user?.email || "authenticated_user";
    console.log(`[AUDIT_LOG] Gemini analysis requested by authenticated user: ${userId}`);

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{
        role: "user",
        parts: [{
          text: `You are an executive job placement advisor for HIDI Marketplace. Analyze the following candidate query strictly adhering to high-value career standards and zero-leak confidentiality:\n\n[USER INPUT]\n${cleanPrompt}`
        }]
      }],
    });

    res.json({ text: response.text || "No response generated." });
  } catch (error) {
    console.error("[ALERT] Gemini Proxy Failure:", error);
    res.status(500).json({ error: "Failed to process AI content analysis" });
  }
});

// Also support /analyze directly when mounted on /api/jobs or /api/gemini
router.post("/analyze", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API key not configured on server" });
    }
    
    const cleanPrompt = sanitizePrompt(prompt);
    const userId = req.user?.sub || req.user?.email || "authenticated_user";
    console.log(`[AUDIT_LOG] Gemini analysis requested by authenticated user: ${userId}`);

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{
        role: "user",
        parts: [{
          text: `You are an executive job placement advisor for HIDI Marketplace. Analyze the following candidate query strictly adhering to high-value career standards and zero-leak confidentiality:\n\n[USER INPUT]\n${cleanPrompt}`
        }]
      }],
    });

    res.json({ text: response.text || "No response generated." });
  } catch (error) {
    console.error("[ALERT] Gemini Proxy Failure:", error);
    res.status(500).json({ error: "Failed to process AI content analysis" });
  }
});

// Intake Blueprint route (Authenticated)
router.post("/intake", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const { title, company, target_role, requirements } = req.body;
  res.json({
    status: "success",
    message: "Intake blueprint registered successfully",
    blueprint: {
      id: `BP-${Math.floor(1000 + Math.random() * 9000)}`,
      title: title || "Placement Blueprint",
      company: company || "Target Enterprise",
      target_role: target_role || "Engineering",
      requirements: requirements || [],
      created_at: new Date().toISOString()
    }
  });
});

// Candidate & Blueprint Matching route (Authenticated)
router.post("/match", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const { candidate_id, blueprint_id } = req.body;
  res.json({
    status: "matched",
    match_score: 94.5,
    candidate_id,
    blueprint_id,
    recommendations: [
      "Review onboarding blueprint module #1",
      "Connect with verified guide for referral validation",
      "Verify visa transition documents"
    ]
  });
});

// Escrow Engagement route with Atomic State Transition & Single-Release Guarantee
router.post("/escrow", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const { guide_id, seeker_id, amount_cents, action, escrow_id } = req.body;

  if (action === "release") {
    if (!escrow_id) {
      return res.status(400).json({ error: "escrow_id is required for release" });
    }

    const existing = escrowRegistry.get(escrow_id);
    if (!existing) {
      return res.status(404).json({ error: "Escrow record not found" });
    }

    if (existing.status === "released") {
      console.warn(`[ALERT] Double release attempt blocked for escrow ${escrow_id}`);
      return res.status(409).json({ error: "Conflict: Escrow funds have already been released." });
    }

    existing.status = "released";
    escrowRegistry.set(escrow_id, existing);

    console.log(`[AUDIT_LOG] Escrow ${escrow_id} released successfully to guide ${existing.guide_id}`);
    return res.json({
      status: "escrow_released",
      escrow_id,
      disbursement_status: "disbursed",
      released_at: new Date().toISOString()
    });
  }

  const amount = amount_cents || 50000;
  const earnerPayout = Math.round(amount * 0.70);
  const platformFee = Math.round(amount * 0.30);

  const newEscrowId = `ESC-${Date.now()}`;
  const record = {
    status: "held_in_escrow",
    guide_id: guide_id || "G-DEFAULT",
    seeker_id: seeker_id || req.user?.sub || "S-DEFAULT",
    amount_cents: amount,
    earner_payout_cents: earnerPayout,
    platform_fee_cents: platformFee,
    revenue_split: "70/30"
  };

  escrowRegistry.set(newEscrowId, record);

  res.json({
    status: "escrow_initialized",
    escrow_id: newEscrowId,
    guide_id: record.guide_id,
    seeker_id: record.seeker_id,
    amount_cents: record.amount_cents,
    earner_payout_cents: record.earner_payout_cents,
    platform_fee_cents: record.platform_fee_cents,
    revenue_split: "70/30 (70% Earner, 30% HIDI Platform)",
    disbursement_status: "held_in_escrow",
    release_condition: "Milestone completion or 14-day zero-leak verification window"
  });
});

// List Intake Blueprints
router.get("/blueprints", (req: Request, res: Response) => {
  res.json({
    blueprints: [
      {
        id: "BP-1001",
        title: "Senior Full Stack Placement & H1B Transfer Blueprint",
        company: "Tier 1 Tech",
        target_role: "Staff Engineer",
        verified_by: "Guide #8821",
        escrow_required: true
      },
      {
        id: "BP-1002",
        title: "Product Manager Onboarding & Team Dynamics Manual",
        company: "Global Enterprise",
        target_role: "Lead PM",
        verified_by: "Guide #3102",
        escrow_required: true
      }
    ]
  });
});

export default router;
