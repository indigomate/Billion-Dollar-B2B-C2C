import { Router, Request, Response } from "express";
import { syncAllJobSources } from "../lib/job-ingestion";
import { runJobDigestCampaign } from "../lib/job-digest-campaign";
import { runOnboardingRecoveryCampaign } from "../lib/onboarding-recovery-campaign";
import { runMonthlyEarnerPayouts } from "../lib/payout-ledger";

const router = Router();

function authorizeCron(req: Request, res: Response): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    res.status(503).json({ error: "CRON_SECRET not configured" });
    return false;
  }
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (token !== secret) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

router.post("/cron/sync-jobs", async (req: Request, res: Response) => {
  if (!authorizeCron(req, res)) return;
  try {
    const result = await syncAllJobSources();
    console.log("[CRON] sync-jobs complete", result);
    res.json(result);
  } catch (err: unknown) {
    console.error("[CRON] sync-jobs failed:", err);
    res.status(500).json({ error: String(err) });
  }
});

router.post("/cron/job-digest", async (req: Request, res: Response) => {
  if (!authorizeCron(req, res)) return;
  try {
    const result = await runJobDigestCampaign({
      limit: req.body?.limit ? parseInt(String(req.body.limit), 10) : undefined,
    });
    console.log("[CRON] job-digest complete", result);
    res.json(result);
  } catch (err: unknown) {
    console.error("[CRON] job-digest failed:", err);
    res.status(500).json({ error: String(err) });
  }
});

router.post("/cron/onboarding-recovery", async (req: Request, res: Response) => {
  if (!authorizeCron(req, res)) return;
  try {
    const result = await runOnboardingRecoveryCampaign({
      limit: req.body?.limit ? parseInt(String(req.body.limit), 10) : undefined,
      dryRun: Boolean(req.body?.dryRun),
    });
    console.log("[CRON] onboarding-recovery complete", result);
    res.json(result);
  } catch (err: unknown) {
    console.error("[CRON] onboarding-recovery failed:", err);
    res.status(500).json({ error: String(err) });
  }
});

router.post("/cron/earner-payouts", async (req: Request, res: Response) => {
  if (!authorizeCron(req, res)) return;
  try {
    const result = await runMonthlyEarnerPayouts({ month: req.body?.month });
    console.log("[CRON] earner-payouts complete", {
      month: result.month,
      earners: result.results.length,
    });
    res.json(result);
  } catch (err: unknown) {
    console.error("[CRON] earner-payouts failed:", err);
    res.status(500).json({ error: String(err) });
  }
});

export default router;
