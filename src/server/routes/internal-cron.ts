import { Router, Request, Response } from "express";
import { syncAllJobSources } from "../lib/job-ingestion";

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

router.post("/cron/earner-payouts", async (req: Request, res: Response) => {
  if (!authorizeCron(req, res)) return;
  try {
    const { runMonthlyEarnerPayouts } = await import("../lib/payout-ledger");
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
