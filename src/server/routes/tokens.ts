import { Router, Response } from "express";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import { listTokenPacks } from "../lib/token-actions";
import { debitTokens } from "../lib/token-spend";
import pricingTokens from "../../pricing_tokens.json";
import type { TokenActionId } from "../lib/token-actions";

const router = Router();

router.get("/catalog", (_req, res) => {
  res.json({
    exchangeRate: pricingTokens.exchangeRate,
    packs: listTokenPacks(),
    actions: pricingTokens.token_actions,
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

    const result = await debitTokens({
      seekerId: uid,
      actionId,
      referenceId,
    });

    res.json({ ok: true, ...result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Token spend failed";
    if (message.includes("Insufficient tokens")) {
      return res.status(402).json({ error: message, unlockUrl: "/dashboard/wallet" });
    }
    res.status(500).json({ error: message });
  }
});

export default router;
