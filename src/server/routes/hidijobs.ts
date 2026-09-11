import { Router, Request, Response } from "express";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { optionalAuth, authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import { createEscrowRecord, releaseEscrowRecord, getProfileById } from "../lib/data-plane";
import { enqueueOrRunGemini, getGeminiJobResult } from "../lib/queue";
import { matchCandidateToBlueprints } from "../lib/matching";
import { db } from "../../db/index";
import { jobApplications, jobOpportunities } from "../../db/schema";
import {
  countJobOpportunities,
  fetchRemotiveJobs,
  upsertJobOpportunities,
} from "../lib/job-ingestion";
import {
  scoreJobForSeeker,
  buildTailoredCvPrompt,
  profileFromOnboarding,
} from "../lib/job-intelligence";
import { debitTokens, buildUpgradePayload, InsufficientTokensError } from "../lib/token-spend";
import { getActionCost } from "../lib/token-actions";
import { saveVaultArtifact } from "../lib/career-journey-store";
import { compareJobsByMatch } from "../../lib/job-feed";

const router = Router();

function mapJobRow(
  job: typeof jobOpportunities.$inferSelect,
  extras?: { matchScore?: number }
) {
  return {
    id: job.id,
    title: job.title,
    company: job.company || "Company",
    location: job.location || (job.remoteFlag ? "Remote" : "Unknown"),
    url: job.applyUrl,
    applyUrl: job.applyUrl,
    tags: job.tags ?? [],
    publishedAt: job.postedAt?.toISOString() ?? "",
    remote: job.remoteFlag,
    remoteFlag: job.remoteFlag,
    source: job.source,
    description: job.description || "",
    matchScore: extras?.matchScore,
  };
}

async function queryJobsFromDb(opts: {
  q?: string;
  location?: string;
  tag?: string;
  remote?: string;
  limit: number;
}) {
  const conditions = [];
  if (opts.q) {
    const pattern = `%${opts.q}%`;
    conditions.push(
      or(
        ilike(jobOpportunities.title, pattern),
        ilike(jobOpportunities.company, pattern),
        ilike(jobOpportunities.description, pattern)
      )
    );
  }
  if (opts.location) {
    conditions.push(ilike(jobOpportunities.location, `%${opts.location}%`));
  }
  if (opts.tag) {
    conditions.push(sql`${jobOpportunities.tags} @> ARRAY[${opts.tag}]::text[]`);
  }
  if (opts.remote === "true") {
    conditions.push(eq(jobOpportunities.remoteFlag, true));
  }

  const whereClause = conditions.length ? and(...conditions) : undefined;
  return db
    .select()
    .from(jobOpportunities)
    .where(whereClause)
    .orderBy(desc(jobOpportunities.postedAt), desc(jobOpportunities.createdAt))
    .limit(opts.limit);
}

async function listJobsHandler(req: Request, res: Response) {
  try {
    const q = String(req.query.q || "").trim().toLowerCase();
    const location = String(req.query.location || "").trim();
    const tag = String(req.query.tag || req.query.category || "").trim();
    const remote = String(req.query.remote || "").trim();
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || "24"), 10) || 24));

    let rows = await queryJobsFromDb({ q, location, tag, remote, limit: limit * 2 });

    if (rows.length === 0) {
      const remotive = await fetchRemotiveJobs();
      await upsertJobOpportunities(remotive.slice(0, 100));
      rows = await queryJobsFromDb({ q, location, tag, remote, limit: limit * 2 });
    }

    const authReq = req as AuthenticatedRequest;
    const uid = authReq.user ? (authReq.user as any).uid || authReq.user.sub : null;
    let profile = null;
    if (uid) {
      profile = await getProfileById(uid);
    }
    const seekerProfile = profileFromOnboarding(
      (profile?.onboardingData as Record<string, unknown>) ?? {}
    );

    const scored = rows.map((job) => {
      const report =
        uid && profile
          ? scoreJobForSeeker(seekerProfile, job)
          : { matchScore: undefined as number | undefined };
      return mapJobRow(job, { matchScore: report.matchScore });
    });
    scored.sort(compareJobsByMatch);
    const jobs = scored.slice(0, limit);

    res.json({
      jobs,
      attribution: "Job data via Arbeitnow & Remotive",
      totalMatched: rows.length,
      dbCount: await countJobOpportunities(),
    });
  } catch (err: unknown) {
    console.error("[JOBS] list failed:", err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load jobs" });
  }
}

router.get("/public", listJobsHandler);
router.get("/", optionalAuth, listJobsHandler);

router.get("/:id", optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const [job] = await db
      .select()
      .from(jobOpportunities)
      .where(eq(jobOpportunities.id, req.params.id))
      .limit(1);
    if (!job) return res.status(404).json({ error: "Job not found" });

    const uid = (req.user as any)?.uid || req.user?.sub;
    let matchScore: number | undefined;
    if (uid) {
      const profile = await getProfileById(uid);
      const seekerProfile = profileFromOnboarding(
        (profile?.onboardingData as Record<string, unknown>) ?? {}
      );
      matchScore = scoreJobForSeeker(seekerProfile, job).matchScore;
    }

    res.json({ job: mapJobRow(job, { matchScore }) });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load job" });
  }
});

router.post("/:id/insights", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Unauthorized" });

    const [job] = await db
      .select()
      .from(jobOpportunities)
      .where(eq(jobOpportunities.id, req.params.id))
      .limit(1);
    if (!job) return res.status(404).json({ error: "Job not found" });

    const profile = await getProfileById(uid);
    const seekerProfile = profileFromOnboarding(
      (profile?.onboardingData as Record<string, unknown>) ?? {}
    );
    const report = scoreJobForSeeker(seekerProfile, job);

    try {
      await debitTokens({
        seekerId: uid,
        actionId: "job_deep_match",
        referenceId: job.id,
        description: `Deep match report · ${job.title}`,
      });
    } catch (err: unknown) {
      if (err instanceof InsufficientTokensError) {
        return res.status(402).json(buildUpgradePayload(err.actionId, err.spendable));
      }
      throw err;
    }

    await saveVaultArtifact({
      seekerId: uid,
      kind: "deep_report",
      title: `Deep report · ${job.title}`,
      body: [
        `Match ${report.matchScore}%`,
        "",
        "Insights",
        ...report.insights.map((i) => `• ${i}`),
        "",
        "Gaps",
        ...report.gaps.map((g) => `• ${g}`),
        "",
        "CV tips",
        ...report.cvTips.map((c) => `• ${c}`),
      ].join("\n"),
      sourceType: "job",
      sourceId: job.id,
      tokenCost: getActionCost("job_deep_match"),
    }).catch((err) => console.warn("[JOURNEY] vault deep report failed", err));

    res.json({ ...report, tokenCost: getActionCost("job_deep_match") });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Insights failed" });
  }
});

router.post("/:id/tailored-cv", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Unauthorized" });

    const [job] = await db
      .select()
      .from(jobOpportunities)
      .where(eq(jobOpportunities.id, req.params.id))
      .limit(1);
    if (!job) return res.status(404).json({ error: "Job not found" });

    const profile = await getProfileById(uid);
    const seekerProfile = profileFromOnboarding(
      (profile?.onboardingData as Record<string, unknown>) ?? {}
    );

    try {
      await debitTokens({
        seekerId: uid,
        actionId: "tailored_cv",
        referenceId: job.id,
        description: `Tailored CV · ${job.title}`,
      });
    } catch (err: unknown) {
      if (err instanceof InsufficientTokensError) {
        return res.status(402).json(buildUpgradePayload(err.actionId, err.spendable));
      }
      throw err;
    }

    const prompt = buildTailoredCvPrompt(seekerProfile, job);
    if (!process.env.GEMINI_API_KEY) {
      const report = scoreJobForSeeker(seekerProfile, job);
      const cvTips = report.cvTips;
      await saveVaultArtifact({
        seekerId: uid,
        kind: "tailored_cv",
        title: `Tailored CV · ${job.title}`,
        body: cvTips.join("\n"),
        sourceType: "job",
        sourceId: job.id,
        tokenCost: getActionCost("tailored_cv"),
      }).catch((err) => console.warn("[JOURNEY] vault cv failed", err));
      return res.json({
        mode: "rules",
        cvTips,
        gaps: report.gaps,
      });
    }

    const result = await enqueueOrRunGemini({
      type: "gemini_analyze",
      prompt,
      userId: uid,
    });

    if (result.mode === "queued") {
      return res.status(202).json({ status: "queued", jobId: result.jobId });
    }
    await saveVaultArtifact({
      seekerId: uid,
      kind: "tailored_cv",
      title: `Tailored CV · ${job.title}`,
      body: result.text || "",
      sourceType: "job",
      sourceId: job.id,
      tokenCost: getActionCost("tailored_cv"),
    }).catch((err) => console.warn("[JOURNEY] vault cv failed", err));
    res.json({ text: result.text, jobId: result.jobId });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Tailored CV failed" });
  }
});

router.post("/:id/apply", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Unauthorized" });

    const [job] = await db
      .select()
      .from(jobOpportunities)
      .where(eq(jobOpportunities.id, req.params.id))
      .limit(1);
    if (!job) return res.status(404).json({ error: "Job not found" });

    try {
      await debitTokens({
        seekerId: uid,
        actionId: "job_apply",
        referenceId: job.id,
        description: `Apply via HIDI · ${job.title}`,
      });
    } catch (err: unknown) {
      if (err instanceof InsufficientTokensError) {
        return res.status(402).json(buildUpgradePayload(err.actionId, err.spendable));
      }
      throw err;
    }

    const [application] = await db
      .insert(jobApplications)
      .values({
        seekerId: uid,
        jobId: job.id,
        status: "submitted",
      })
      .onConflictDoNothing()
      .returning();

    const existing =
      application ??
      (
        await db
          .select()
          .from(jobApplications)
          .where(and(eq(jobApplications.seekerId, uid), eq(jobApplications.jobId, job.id)))
          .limit(1)
      )[0];

    await saveVaultArtifact({
      seekerId: uid,
      kind: "application",
      title: `Application · ${job.title}`,
      body: `Tracked apply for ${job.title} at ${job.company || "Company"}. Complete submission on the employer site.`,
      sourceType: "job",
      sourceId: job.id,
      tokenCost: getActionCost("job_apply"),
    }).catch((err) => console.warn("[JOURNEY] vault apply failed", err));

    res.status(201).json({
      application: existing,
      applyUrl: job.applyUrl,
      message: "Application tracked in HIDI. Complete submission on the employer site.",
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Apply failed" });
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
  res.json({
    status: "success",
    message: "Use POST /api/marketplace/blueprints for persistence",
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
  } catch (err: unknown) {
    console.error("[MATCH] failed:", err);
    const status = err instanceof Error && err.message.includes("not found") ? 404 : 500;
    res.status(status).json({ error: err instanceof Error ? err.message : "Match failed" });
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
      return res.json({
        status: "escrow_released",
        escrow_id,
        disbursement_status: "disbursed",
        released_at: result.row.releasedAt,
      });
    }

    const amount = amount_cents || 50000;
    const { earnerShareBpsForTransactionNumber, earnerAmountCents } = await import("../../lib/earner-payouts");
    const { countEarnerTransactionsInMonth } = await import("../lib/payout-ledger");
    const guide = guide_id || "G-DEFAULT";
    const prior = guide === "G-DEFAULT" ? 0 : await countEarnerTransactionsInMonth(guide);
    const earnerPayout = earnerAmountCents(amount, earnerShareBpsForTransactionNumber(prior + 1));
    const platformFee = amount - earnerPayout;
    const newEscrowId = `ESC-${Date.now()}`;
    const seeker = seeker_id || (req.user as any)?.uid || req.user?.sub || "S-DEFAULT";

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
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Escrow operation failed" });
  }
});

router.get("/blueprints", (_req: Request, res: Response) => {
  res.json({
    message: "Use GET /api/marketplace/blueprints",
    blueprints: [],
  });
});

export default router;
