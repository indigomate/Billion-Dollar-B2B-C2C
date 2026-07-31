import { Router, Response } from "express";
import {
  authenticateToken,
  AuthenticatedRequest,
} from "../middleware/auth";
import {
  getFirebaseAdmin,
  exportUserAccountData,
  deleteUserAccount,
} from "../../lib/firebaseAdmin";

const router = Router();

router.get("/export", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!getFirebaseAdmin()) {
      return res.status(503).json({ error: "Account export unavailable — Admin SDK not configured" });
    }
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const data = await exportUserAccountData(uid);
    res.json(data);
  } catch (err: any) {
    console.error("[ACCOUNT] export failed:", err);
    res.status(500).json({ error: err?.message || "Export failed" });
  }
});

router.post("/delete", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!getFirebaseAdmin()) {
      return res.status(503).json({ error: "Account deletion unavailable — Admin SDK not configured" });
    }
    const confirmation = String(req.body?.confirmation || "").trim().toUpperCase();
    if (confirmation !== "DELETE") {
      return res.status(400).json({ error: "Type DELETE to confirm permanent account removal" });
    }
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    await deleteUserAccount(uid);
    res.json({ ok: true, deleted: true });
  } catch (err: any) {
    console.error("[ACCOUNT] delete failed:", err);
    res.status(500).json({ error: err?.message || "Delete failed" });
  }
});

export default router;
