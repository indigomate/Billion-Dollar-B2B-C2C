import type { Response, Router } from "express";
import { authenticateToken, type AuthenticatedRequest } from "../middleware/auth";
import { isApplicationStatus } from "../../lib/placement/application-status";
import { buildUpgradePayload, InsufficientTokensError, StarterRequiredError } from "../lib/token-spend";
import {
  changeApplicationStatus,
  confirmApply,
  createDeepReport,
  generateJobCv,
  getApplyKit,
  getJobCv,
  getSavedReport,
  listSeekerApplications,
  parseJobCv,
  PlacementError,
  saveJobCvEdits,
  saveJobListing,
  createApplicationPackage,
} from "../lib/placement/service";
import { findVault } from "../lib/placement/store";

function uidOf(req: AuthenticatedRequest): string | null {
  return (req.user as { uid?: string; sub?: string } | undefined)?.uid || req.user?.sub || null;
}

function sendPlacementError(res: Response, err: unknown, fallback: string) {
  if (err instanceof StarterRequiredError) {
    return res.status(402).json(buildUpgradePayload(err.actionId, 0, { reason: "plan", jobTitle: err.jobTitle }));
  }
  if (err instanceof InsufficientTokensError) {
    return res.status(402).json(buildUpgradePayload(err.actionId, err.spendable, { jobTitle: err.jobTitle }));
  }
  if (err instanceof PlacementError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error("[PLACEMENT]", fallback, err);
  return res.status(500).json({ error: err instanceof Error ? err.message : fallback });
}

export function registerJobPlacementRoutes(router: Router) {
  router.get("/applications", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = uidOf(req);
      if (!uid) return res.status(401).json({ error: "Unauthorized" });
      const applications = await listSeekerApplications(uid);
      res.json({ applications });
    } catch (err: unknown) {
      sendPlacementError(res, err, "Failed to load applications");
    }
  });

  router.patch(
    "/applications/:applicationId",
    authenticateToken,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const uid = uidOf(req);
        if (!uid) return res.status(401).json({ error: "Unauthorized" });
        const status = String((req.body as { status?: string })?.status || "");
        if (!isApplicationStatus(status)) {
          return res.status(400).json({ error: "Invalid application status" });
        }
        const application = await changeApplicationStatus(uid, req.params.applicationId, status);
        res.json({ application });
      } catch (err: unknown) {
        sendPlacementError(res, err, "Failed to update application");
      }
    }
  );

  router.get("/cv-vault", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = uidOf(req);
      if (!uid) return res.status(401).json({ error: "Unauthorized" });
      const vault = await findVault(uid);
      res.json({ vault });
    } catch (err: unknown) {
      sendPlacementError(res, err, "Failed to load CV vault");
    }
  });

  router.get("/:id/insights", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = uidOf(req);
      if (!uid) return res.status(401).json({ error: "Unauthorized" });
      const saved = await getSavedReport(uid, req.params.id);
      res.json({ report: saved });
    } catch (err: unknown) {
      sendPlacementError(res, err, "Failed to load report");
    }
  });

  router.get("/:id/cv", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = uidOf(req);
      if (!uid) return res.status(401).json({ error: "Unauthorized" });
      const data = await getJobCv(uid, req.params.id);
      res.json(data);
    } catch (err: unknown) {
      sendPlacementError(res, err, "Failed to load CV");
    }
  });

  router.post("/:id/cv/parse", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = uidOf(req);
      if (!uid) return res.status(401).json({ error: "Unauthorized" });
      const sourceText = String((req.body as { sourceText?: string })?.sourceText || "");
      const data = await parseJobCv(uid, req.params.id, sourceText);
      res.json(data);
    } catch (err: unknown) {
      sendPlacementError(res, err, "Failed to scan CV");
    }
  });

  router.post("/:id/cv/generate", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = uidOf(req);
      if (!uid) return res.status(401).json({ error: "Unauthorized" });
      const sourceText = String((req.body as { sourceText?: string })?.sourceText || "");
      const result = await generateJobCv(uid, req.params.id, sourceText || undefined);
      res.json({
        cv: result.saved,
        reused: result.reused,
        tokenCost: result.tokenCost,
        report: result.report,
        reportReused: result.reportReused,
      });
    } catch (err: unknown) {
      sendPlacementError(res, err, "Failed to generate CV");
    }
  });

  router.put("/:id/cv", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = uidOf(req);
      if (!uid) return res.status(401).json({ error: "Unauthorized" });
      const document = (req.body as { document?: Parameters<typeof saveJobCvEdits>[2] })?.document;
      if (!document) return res.status(400).json({ error: "document is required" });
      const cv = await saveJobCvEdits(uid, req.params.id, document);
      res.json({ cv });
    } catch (err: unknown) {
      sendPlacementError(res, err, "Failed to save CV");
    }
  });

  router.get("/:id/apply-kit", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = uidOf(req);
      if (!uid) return res.status(401).json({ error: "Unauthorized" });
      const kit = await getApplyKit(uid, req.params.id);
      res.json({ kit });
    } catch (err: unknown) {
      sendPlacementError(res, err, "Failed to load apply kit");
    }
  });

  router.post("/:id/save", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = uidOf(req);
      if (!uid) return res.status(401).json({ error: "Unauthorized" });
      const result = await saveJobListing(uid, req.params.id);
      res.status(result.created ? 201 : 200).json(result);
    } catch (err: unknown) {
      sendPlacementError(res, err, "Failed to save job");
    }
  });

  router.post("/:id/application-package", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = uidOf(req);
      if (!uid) return res.status(401).json({ error: "Unauthorized" });
      const result = await createApplicationPackage(uid, req.params.id);
      res.json(result);
    } catch (err: unknown) {
      sendPlacementError(res, err, "Application package failed");
    }
  });
}

export async function postInsightsHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const result = await createDeepReport(uid, req.params.id);
    const saved = result.saved;
    const report = saved.report;
    res.json({
      report: saved,
      reused: result.reused,
      tokenCost: result.tokenCost,
      matchScore: report.matchScore,
      insights: [report.verdictSummary, ...report.roleDecoded].filter(Boolean).slice(0, 6),
      gaps: report.gaps,
      cvTips: report.cvRewriteBrief,
    });
  } catch (err: unknown) {
    sendPlacementError(res, err, "Insights failed");
  }
}

export async function postTailoredCvHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const sourceText = String((req.body as { sourceText?: string })?.sourceText || "");
    const result = await generateJobCv(uid, req.params.id, sourceText || undefined);
    res.json({
      cv: result.saved,
      text: result.saved.markdown,
      reused: result.reused,
      tokenCost: result.tokenCost,
      report: result.report,
      reportReused: result.reportReused,
    });
  } catch (err: unknown) {
    sendPlacementError(res, err, "Tailored CV failed");
  }
}

export async function postApplyHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const result = await confirmApply(uid, req.params.id);
    res.status(result.reused ? 200 : 201).json({
      application: result.application,
      applyUrl: result.applyUrl,
      message: result.message,
      reused: result.reused,
      tokenCost: result.tokenCost,
    });
  } catch (err: unknown) {
    sendPlacementError(res, err, "Apply failed");
  }
}
