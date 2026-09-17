import { Router, type Response } from "express";
import { authenticateToken, type AuthenticatedRequest } from "../middleware/auth";
import {
  CvServiceError,
  exportCv,
  getCvVersions,
  getMasterCv,
  ingestMasterCv,
  refreshMasterCvHealth,
  saveMasterCv,
} from "../lib/cv/service";
import type { CvExportFormat } from "../../lib/cv/types";

const router = Router();

function uidOf(req: AuthenticatedRequest): string | null {
  return (req.user as { uid?: string } | undefined)?.uid || null;
}

function sendError(res: Response, err: unknown, fallback: string) {
  if (err instanceof CvServiceError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(`[CV] ${fallback}:`, err);
  return res.status(500).json({ error: fallback });
}

router.get("/", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    res.json(await getMasterCv(uid));
  } catch (err) {
    sendError(res, err, "Failed to load your CV");
  }
});

router.post("/upload", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const body = (req.body || {}) as { fileName?: string; mimeType?: string; contentBase64?: string };
    if (!body.contentBase64) return res.status(400).json({ error: "contentBase64 is required" });
    const master = await ingestMasterCv(uid, body);
    res.json({ master });
  } catch (err) {
    sendError(res, err, "Failed to read your CV");
  }
});

router.post("/text", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const text = String((req.body as { text?: string })?.text || "");
    const master = await ingestMasterCv(uid, { text });
    res.json({ master });
  } catch (err) {
    sendError(res, err, "Failed to read your CV");
  }
});

router.put("/", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const document = (req.body as { document?: unknown })?.document;
    if (!document) return res.status(400).json({ error: "document is required" });
    const master = await saveMasterCv(uid, document);
    res.json({ master });
  } catch (err) {
    sendError(res, err, "Failed to save your CV");
  }
});

router.get("/health", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const master = await refreshMasterCvHealth(uid);
    res.json({ health: master?.health ?? null });
  } catch (err) {
    sendError(res, err, "Failed to score your CV");
  }
});

router.get("/versions", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    res.json({ versions: await getCvVersions(uid) });
  } catch (err) {
    sendError(res, err, "Failed to list tailored CVs");
  }
});

const FORMATS: CvExportFormat[] = ["pdf", "docx", "md"];

router.get("/export", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const format = String(req.query.format || "pdf") as CvExportFormat;
    if (!FORMATS.includes(format)) return res.status(400).json({ error: "format must be pdf, docx or md" });
    const cvId = req.query.cvId ? String(req.query.cvId) : undefined;
    const file = await exportCv(uid, { format, cvId });
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${file.fileName}"`);
    res.setHeader("Cache-Control", "private, no-store");
    res.send(file.buffer);
  } catch (err) {
    sendError(res, err, "Failed to export CV");
  }
});

export default router;
