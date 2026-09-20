import { Router, Request, Response } from "express";
import { and, desc, eq, getTableColumns, ilike, or, sql } from "drizzle-orm";
import { optionalAuth, authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import { createEscrowRecord, releaseEscrowRecord, getProfileById } from "../lib/data-plane";
import { enqueueOrRunGemini, getGeminiJobResult } from "../lib/queue";
import { matchCandidateToBlueprints } from "../lib/matching";
import { db } from "../../db/index";
import { jobOpportunities } from "../../db/schema";
import { countJobOpportunities, maybeRefreshStaleJobs } from "../lib/job-ingestion";
import { maybeRefreshLiveSearchJobs } from "../lib/job-live-search";
import {
  scoreJobForSeeker,
  profileFromOnboarding,
  locationFilterTerms,
  seekerFeedFamilies,
  jobFitsSeekerAccount,
} from "../lib/job-intelligence";
import { jobLaneSqlConditions } from "../lib/job-lane-query";
import { findMasterCv } from "../lib/cv/store";
import { mergeCvSkills } from "../lib/cv/service";
import { classifyJobListing } from "../../lib/occupation-families";
import { normalizeTrack } from "../../lib/route";
import { compareJobsByMatch, dedupeJobsForFeed, jobCardDescription } from "../../lib/job-feed";
import { htmlToPlainText } from "../../lib/plain-text";
import { usableApplyUrl } from "../../lib/placement/apply-url";
import { loadPlacementFlags } from "../lib/placement/store";
import {
  postApplyHandler,
  postInsightsHandler,
  postTailoredCvHandler,
  registerJobPlacementRoutes,
} from "./job-placement";

const router = Router();

function mapJobRow(
  job: typeof jobOpportunities.$inferSelect,
  extras?: { matchScore?: number; hasReport?: boolean; hasCv?: boolean; applicationStatus?: string | null },
  opts?: { excerpt?: boolean }
) {
  return {
    id: job.id,
    title: job.title,
    company: job.company || "Company",
    location: job.location || (job.remoteFlag ? "Remote" : "Unknown"),
    url: usableApplyUrl(job.applyUrl) || "",
    applyUrl: usableApplyUrl(job.applyUrl) || "",
    tags: job.tags ?? [],
    publishedAt: job.postedAt?.toISOString() ?? "",
    remote: job.remoteFlag,
    remoteFlag: job.remoteFlag,
    source: job.source,
    description: opts?.excerpt ? jobCardDescription(job.description) : htmlToPlainText(job.description),
    occupationFamily: job.occupationFamily || classifyJobListing({
      title: job.title,
      description: htmlToPlainText(job.description),
      tags: job.tags,
    }),
    matchScore: extras?.matchScore,
    hasReport: extras?.hasReport ?? false,
    hasCv: extras?.hasCv ?? false,
    applicationStatus: extras?.applicationStatus ?? null,
  };
}

async function queryJobsFromDb(opts: {
  q?: string;
  location?: string;
  tag?: string;
  remote?: string;
  families?: string[];
  corridor?: string;
  lane?: "all" | "destination" | "open_remote";
  limit: number;
}) {
  const conditions = [];
  if (opts.q) {
    const pattern = `%${opts.q}%`;
    conditions.push(
      or(
        ilike(jobOpportunities.title, pattern),
        ilike(jobOpportunities.company, pattern)
      )
    );
  }
  if (opts.location) {
    const terms = locationFilterTerms(opts.location);
    const locationMatch = terms.map((term) => ilike(jobOpportunities.location, `%${term}%`));
    if (locationMatch.length === 1) {
      conditions.push(locationMatch[0]);
    } else if (locationMatch.length > 1) {
      conditions.push(or(...locationMatch));
    }
  }
  if (opts.tag) {
    conditions.push(sql`${jobOpportunities.tags} @> ARRAY[${opts.tag}]::text[]`);
  }
  if (opts.remote === "true") {
    conditions.push(eq(jobOpportunities.remoteFlag, true));
  }
  if (opts.corridor || opts.lane === "open_remote" || opts.families?.length) {
    const lane = jobLaneSqlConditions({
      families: opts.families ?? [],
      destination: opts.corridor || "",
      lane: opts.lane ?? (opts.corridor ? "all" : undefined),
    });
    if (lane) conditions.push(lane);
  }

  const whereClause = conditions.length ? and(...conditions) : undefined;
  const { description: _fullDescription, ...jobListColumns } = getTableColumns(jobOpportunities);
  void _fullDescription;
  return db
    .select({
      ...jobListColumns,
      // Scoring only needs a prefix; full HTML listings would dominate list-query I/O.
      description: sql<string | null>`left(${jobOpportunities.description}, 4000)`,
    })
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

    const authReq = req as AuthenticatedRequest;
    const uid = authReq.user ? (authReq.user as any).uid || authReq.user.sub : null;

    let profile = null;
    if (uid) {
      profile = await getProfileById(uid);
    }
    const seekerProfile = mergeCvSkills(
      profileFromOnboarding((profile?.onboardingData as Record<string, unknown>) ?? {}),
      uid ? await findMasterCv(uid) : null
    );
    const families = uid ? seekerFeedFamilies(seekerProfile) : [];
    const destination = uid ? String(seekerProfile.destinationCountry || "").trim() : "";
    const cityFilter =
      location && destination && location.toLowerCase() !== destination.toLowerCase() ? location : uid ? "" : location;

    if (
      uid &&
      (!destination ||
        (families.length === 0 && normalizeTrack(seekerProfile.industryTrack) !== "other"))
    ) {
      const dbCount = await countJobOpportunities();
      return res.json({
        jobs: [],
        attribution: "Job data via Arbeitnow, Remotive, Jobicy, RemoteOK, and optional Adzuna",
        totalMatched: 0,
        dbCount,
        scope: "qualified",
        occupationFamilies: families,
      });
    }

    await maybeRefreshLiveSearchJobs({
      q,
      tag,
      industryTrack: uid ? seekerProfile.industryTrack : "",
    });

    const dbCount = await countJobOpportunities();
    if (dbCount === 0) {
      void maybeRefreshStaleJobs().catch((err) => {
        console.warn("[JOBS] fallback sync skipped", err);
      });
    }

    const perLane = families.length ? Math.min(80, Math.max(40, limit * 3)) : Math.min(48, Math.max(limit * 2, 24));
    let rows: Awaited<ReturnType<typeof queryJobsFromDb>> = [];
    if (uid && !cityFilter) {
      const [destinationRows, openRemoteRows] = await Promise.all([
        queryJobsFromDb({
          q,
          location: "",
          tag,
          remote,
          families,
          corridor: destination,
          lane: "destination",
          limit: perLane,
        }),
        queryJobsFromDb({
          q,
          location: "",
          tag,
          remote,
          families,
          corridor: destination,
          lane: "open_remote",
          limit: perLane,
        }),
      ]);
      const seen = new Set<string>();
      rows = [];
      for (const row of [...destinationRows, ...openRemoteRows]) {
        if (seen.has(row.id)) continue;
        seen.add(row.id);
        rows.push(row);
      }
    } else {
      rows = await queryJobsFromDb({
        q,
        location: cityFilter,
        tag,
        remote,
        families,
        corridor: uid ? destination : undefined,
        lane: uid ? "destination" : undefined,
        limit: families.length ? Math.min(160, Math.max(64, limit * 6)) : Math.min(80, Math.max(limit * 3, 36)),
      });
    }

    if (uid) {
      rows = rows.filter((job) => jobFitsSeekerAccount(job, seekerProfile, families));
    }

    const scored = rows.map((job) => {
      const report =
        uid && profile
          ? scoreJobForSeeker(seekerProfile, job)
          : { matchScore: undefined as number | undefined };
      return mapJobRow(job, { matchScore: report.matchScore }, { excerpt: true });
    });
    scored.sort(compareJobsByMatch);
    const unique = dedupeJobsForFeed(scored);
    const jobs = unique.slice(0, limit);

    if (uid) {
      const flags = await loadPlacementFlags(
        uid,
        jobs.map((job) => job.id)
      );
      for (const job of jobs) {
        const flag = flags[job.id];
        if (!flag) continue;
        job.hasReport = flag.hasReport;
        job.hasCv = flag.hasCv;
        job.applicationStatus = flag.applicationStatus;
      }
    }

    res.json({
      jobs,
      attribution: "Job data via Arbeitnow, Remotive, Jobicy, RemoteOK, and optional Adzuna",
      totalMatched: unique.length,
      dbCount,
      scope: uid ? "qualified" : "all",
      occupationFamilies: families,
    });
  } catch (err: unknown) {
    console.error("[JOBS] list failed:", err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load jobs" });
  }
}

router.get("/public", listJobsHandler);
router.get("/", optionalAuth, listJobsHandler);
registerJobPlacementRoutes(router);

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
      const [profile, master] = await Promise.all([getProfileById(uid), findMasterCv(uid)]);
      const seekerProfile = mergeCvSkills(
        profileFromOnboarding((profile?.onboardingData as Record<string, unknown>) ?? {}),
        master
      );
      matchScore = scoreJobForSeeker(seekerProfile, job).matchScore;
    }

    res.json({ job: mapJobRow(job, { matchScore }) });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load job" });
  }
});

router.post("/:id/insights", authenticateToken, postInsightsHandler);
router.post("/:id/tailored-cv", authenticateToken, postTailoredCvHandler);
router.post("/:id/apply", authenticateToken, postApplyHandler);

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
    res.json({ text: htmlToPlainText(result.text) || "No response generated.", jobId: result.jobId });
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
  res.json({
    ...result,
    text: result.text ? htmlToPlainText(result.text) : result.text,
  });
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
