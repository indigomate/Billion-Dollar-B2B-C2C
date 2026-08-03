import { Router, Response } from "express";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import { getProfileById, getWalletBalanceCents, listWalletLedger } from "../lib/data-plane";

const router = Router();

async function requireSeeker(uid: string) {
  const profile = await getProfileById(uid);
  if (!profile) return { error: "Profile not found", status: 404 as const };
  if (profile.accountType !== "seeker") {
    return { error: "Wallet is only available to seekers", status: 403 as const };
  }
  return { profile };
}

router.get("/", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireSeeker(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const balanceCents = await getWalletBalanceCents(uid);
    const entitlements = await import("../lib/data-plane").then((m) =>
      m.listEntitlementBlueprintIds(uid)
    );

    res.json({
      balance_cents: balanceCents,
      balance: balanceCents / 100,
      currency: "USD",
      unlocked_blueprints: entitlements,
    });
  } catch (err: any) {
    console.error("[WALLET] summary failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load wallet" });
  }
});

router.get("/ledger", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireSeeker(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const limit = parseInt(String(req.query.limit || "50"), 10) || 50;
    const entries = await listWalletLedger(uid, limit);
    res.json({
      entries: entries.map((e) => ({
        id: e.id,
        entry_type: e.entryType,
        amount_cents: e.amountCents,
        amount: e.amountCents / 100,
        currency: e.currency,
        description: e.description,
        reference_type: e.referenceType,
        reference_id: e.referenceId,
        created_at: e.createdAt,
      })),
    });
  } catch (err: any) {
    console.error("[WALLET] ledger failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load ledger" });
  }
});

export default router;
