import { Router, Request, Response } from "express";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import { redisGetJson, redisSetJson } from "../lib/redis";
import { createEscrowRecord, releaseEscrowRecord } from "../lib/data-plane";
import { enqueueOrRunGemini, getGeminiJobResult } from "../lib/queue";
import { matchCandidateToBlueprints } from "../lib/matching";

const router = Router();

const REMOTIVE_CACHE_MS = 10 * 60 * 1000;
const REMOTIVE_CACHE_KEY = "remotive:jobs:v1";
let remotiveJobsMemory: { at: number; jobs: any[] } | null = null;

async function loadRemotiveJobs(): Promise<{ jobs: any[]; at: number; fromCache: boolean }> {
  const now = Date.now();
  const cached = await redisGetJson<{ at: number; jobs: any[] }>(REMOTIVE_CACHE_KEY);
  if (cached && now - cached.at < REMOTIVE_CACHE_MS) {
    return { jobs: cached.jobs, at: cached.at, fromCache: true };
  }
  if (remotiveJobsMemory && now - remotiveJobsMemory.at < REMOTIVE_CACHE_MS) {
    return { jobs: remotiveJobsMemory.jobs, at: remotiveJobsMemory.at, fromCache: true };
  }

  const upstream = await fetch("https://remotive.com/api/remote-jobs", {
    headers: { Accept: "application/json" },
  });
  if (!upstream.ok) {
    throw new Error("Upstream job API unavailable");
  }
  const payload = await upstream.json();
  const raw = Array.isArray(payload?.jobs) ? payload.jobs : [];
  const jobs = raw.map((j: any) => ({
    id: String(j.id),
    title: j.title || "Open role",
    company: j.company_name || "Company",
    location: j.candidate_required_location || "Remote",
    salary: j.salary || "",
    url: j.url || j.job_url || "#",
    category: j.category || "General",
    tags: Array.isArray(j.tags) ? j.tags : [],
    publishedAt: j.publication_date || "",
    remote: true,
    source: "remotive",
  }));
  const entry = { at: now, jobs };
  remotiveJobsMemory = entry;
  await redisSetJson(REMOTIVE_CACHE_KEY, entry, Math.ceil(REMOTIVE_CACHE_MS / 1000));
  return { jobs, at: now, fromCache: false };
}

router.get("/", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const q = String(req.query.q || "").trim().toLowerCase();
    const category = String(req.query.category || "").trim().toLowerCase();
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || "24"), 10) || 24));

    const loaded = await loadRemotiveJobs();
    let jobs = loaded.jobs;
    if (category) {
      jobs = jobs.filter((j) => String(j.category).toLowerCase().includes(category));
    }
    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      jobs = jobs.filter((j) => {
        const hay = `${j.title} ${j.company} ${j.category} ${(j.tags || []).join(" ")}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }

    res.json({
      jobs: jobs.slice(0, limit),
      attribution: "Job data via Remotive (https://remotive.com)",
      cached: loaded.fromCache,
      totalMatched: jobs.length,
    });
  } catch (err: any) {
    console.error("[JOBS] proxy failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load jobs" });
  }
});

function sanitizePrompt(input: string): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/[<>]/g, "")
    .slice(0, 4000);
}

async function handleGeminiAnalyze(req: AuthenticatedRequest, res: Response) {
  try {
    const { prompt, async: wantAsync } = req.body || {};
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API key not configured on server" });
    }

    const cleanPrompt = sanitizePrompt(prompt);
    const userId = (req.user as any)?.uid || req.user?.sub || req.user?.email || "authenticated_user";
    console.log(`[AUDIT_LOG] Gemini analysis requested by authenticated user: ${userId}`);

    const result = await enqueueOrRunGemini({
      type: "gemini_analyze",
      prompt: cleanPrompt,
      userId: String(userId),
    });

    if (result.mode === "queued" || wantAsync) {
      return res.status(202).json({ status: "queued", jobId: result.jobId });
    }
    res.json({ text: result.text || "No response generated.", jobId: result.jobId });
  } catch (error) {
    console.error("[ALERT] Gemini Proxy Failure:", error);
    res.status(500).json({ error: "Failed to process AI content analysis" });
  }
}

router.post("/gemini/analyze", authenticateToken, handleGeminiAnalyze);
router.post("/analyze", authenticateToken, handleGeminiAnalyze);

router.get("/gemini/jobs/:jobId", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  const result = await getGeminiJobResult(req.params.jobId);
  if (!result) return res.status(404).json({ error: "Job not found" });
  res.json(result);
});

router.post("/intake", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const { title, company, target_role, requirements } = req.body;
  res.json({
    status: "success",
    message: "Use POST /api/marketplace/blueprints for persistence",
    blueprint: {
      id: `BP-${Math.floor(1000 + Math.random() * 9000)}`,
      title: title || "Placement Blueprint",
      company: company || "Target Enterprise",
      target_role: target_role || "Engineering",
      requirements: requirements || [],
      created_at: new Date().toISOString(),
    },
  });
});

router.post("/match", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    const candidateId = String(req.body?.candidate_id || uid || "").trim();
    const blueprintId = req.body?.blueprint_id ? String(req.body.blueprint_id).trim() : undefined;
    const limit = req.body?.limit ? parseInt(String(req.body.limit), 10) : 5;

    if (!candidateId) {
      return res.status(400).json({ error: "candidate_id is required" });
    }
    if (candidateId !== uid && !req.user?.email) {
      return res.status(403).json({ error: "Cannot match on behalf of another candidate" });
    }
    // Seekers may only match themselves
    if (candidateId !== uid) {
      return res.status(403).json({ error: "candidate_id must match the authenticated user" });
    }

    const result = await matchCandidateToBlueprints({ candidateId, blueprintId, limit });
    const best = result.best;
    res.json({
      status: result.status,
      match_score: best?.match_score ?? 0,
      candidate_id: result.candidate_id,
      blueprint_id: best?.blueprint_id || blueprintId || null,
      best,
      matches: result.matches,
      recommendations: result.recommendations,
    });
  } catch (err: any) {
    console.error("[MATCH] failed:", err);
    const status = err?.message?.includes("not found") ? 404 : 500;
    res.status(status).json({ error: err?.message || "Match failed" });
  }
});

router.post("/escrow", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { guide_id, seeker_id, amount_cents, action, escrow_id } = req.body || {};

    if (action === "release") {
      if (!escrow_id) {
        return res.status(400).json({ error: "escrow_id is required for release" });
      }
      const result = await releaseEscrowRecord(String(escrow_id));
      if (!result.ok) {
        if (result.reason === "not_found") {
          return res.status(404).json({ error: "Escrow record not found" });
        }
        return res.status(409).json({ error: "Conflict: Escrow funds have already been released." });
      }
      console.log(`[AUDIT_LOG] Escrow ${escrow_id} released successfully to guide ${result.row.guideId}`);
      return res.json({
        status: "escrow_released",
        escrow_id,
        disbursement_status: "disbursed",
        released_at: result.row.releasedAt,
      });
    }

    const amount = amount_cents || 50000;
    const earnerPayout = Math.round(amount * 0.7);
    const platformFee = Math.round(amount * 0.3);
    const newEscrowId = `ESC-${Date.now()}`;
    const seeker = seeker_id || (req.user as any)?.uid || req.user?.sub || "S-DEFAULT";
    const guide = guide_id || "G-DEFAULT";

    const row = await createEscrowRecord({
      publicId: newEscrowId,
      guideId: guide,
      seekerId: seeker,
      amountCents: amount,
      earnerPayoutCents: earnerPayout,
      platformFeeCents: platformFee,
    });

    res.json({
      status: "escrow_initialized",
      escrow_id: row.publicId,
      guide_id: row.guideId,
      seeker_id: row.seekerId,
      amount_cents: row.amountCents,
      earner_payout_cents: row.earnerPayoutCents,
      platform_fee_cents: row.platformFeeCents,
      revenue_split: "70/30 (70% Earner, 30% HIDI Platform)",
      disbursement_status: "held_in_escrow",
      release_condition: "Milestone completion or 14-day zero-leak verification window",
    });
  } catch (err: any) {
    console.error("[ESCROW] failed:", err);
    res.status(500).json({ error: err?.message || "Escrow operation failed" });
  }
});

router.get("/blueprints", (_req: Request, res: Response) => {
  res.json({
    message: "Use GET /api/marketplace/blueprints",
    blueprints: [],
  });
});

export default router;
