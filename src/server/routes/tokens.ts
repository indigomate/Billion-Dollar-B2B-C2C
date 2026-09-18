import { Router, Response } from "express";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import { debitTokens, InsufficientTokensError, StarterRequiredError, buildUpgradePayload } from "../lib/token-spend";
import pricingTokens from "../../pricing_tokens.json";
import { isPlacementTokenAction, type TokenActionId } from "../lib/token-actions";
import { PLAN_PAGE_PATH } from "../../lib/plan-tokens";

const router = Router();

router.get("/catalog", (_req, res) => {
  res.json({
    exchangeRate: pricingTokens.exchangeRate,
    packs: [],
    actions: pricingTokens.token_actions,
    note: "Token packs are no longer sold. Monthly tokens come with your HIDI plan.",
  });
});

router.post("/spend", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const actionId = String(req.body?.actionId || "") as TokenActionId;
    const referenceId = String(req.body?.referenceId || "");
    if (!actionId || !referenceId) {
      return res.status(400).json({ error: "actionId and referenceId required" });
    }
    if (isPlacementTokenAction(actionId)) {
      return res.status(400).json({
        error: "Job token spends must go through /api/jobs (report, CV, or apply) so an artifact is saved.",
      });
    }

    const result = await debitTokens({
      seekerId: uid,
      actionId,
      referenceId,
    });

    res.json({ ok: true, ...result });
  } catch (err: unknown) {
    if (err instanceof StarterRequiredError) {
      return res.status(402).json(buildUpgradePayload(err.actionId, 0, { reason: "plan", jobTitle: err.jobTitle }));
    }
    if (err instanceof InsufficientTokensError) {
      return res.status(402).json(buildUpgradePayload(err.actionId, err.spendable));
    }
    const message = err instanceof Error ? err.message : "Token spend failed";
    res.status(500).json({ error: message, unlockUrl: PLAN_PAGE_PATH });
  }
});

export default router;
