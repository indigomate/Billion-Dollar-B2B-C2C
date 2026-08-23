import { Router, Response } from "express";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import { seekerHasBlueprintEntitlement } from "../lib/data-plane";
import crypto from "crypto";

const router = Router();

async function uploadToCloudinary(opts: {
  dataBase64: string;
  filename: string;
  contentType?: string;
  blueprintId?: string;
}): Promise<{ url: string; publicId: string } | null> {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !key || !secret) return null;

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = opts.blueprintId
    ? `hidi/seekers/${opts.blueprintId}`
    : "hidi/blueprints";
  const toSign = `folder=${folder}&timestamp=${timestamp}${secret}`;
  const signature = crypto.createHash("sha1").update(toSign).digest("hex");

  const raw = opts.dataBase64.includes(",")
    ? opts.dataBase64
    : `data:${opts.contentType || "application/octet-stream"};base64,${opts.dataBase64}`;

  const body = new URLSearchParams({
    file: raw,
    api_key: key,
    timestamp: String(timestamp),
    folder,
    signature,
  });

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/auto/upload`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Cloudinary upload failed: ${text.slice(0, 200)}`);
  }
  const data = (await res.json()) as { secure_url?: string; public_id?: string };
  if (!data.secure_url) throw new Error("Cloudinary response missing secure_url");
  return { url: data.secure_url, publicId: data.public_id || "" };
}

router.post("/", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    const { filename, contentType, dataBase64, blueprint_id, purpose } = req.body || {};
    if (!filename || !dataBase64) {
      return res.status(400).json({ error: "filename and dataBase64 are required" });
    }
    if (blueprint_id && uid) {
      const owned = await seekerHasBlueprintEntitlement(uid, String(blueprint_id));
      if (!owned) {
        return res.status(403).json({ error: "Unlock this blueprint to upload documents" });
      }
    }
    const sizeEstimate = Math.ceil(String(dataBase64).length * 0.75);
    if (sizeEstimate > 8 * 1024 * 1024) {
      return res.status(413).json({ error: "File too large (max 8MB)" });
    }

    const cloud = await uploadToCloudinary({
      dataBase64: String(dataBase64),
      filename: String(filename),
      contentType: contentType ? String(contentType) : undefined,
      blueprintId: blueprint_id ? String(blueprint_id) : undefined,
    });

    if (cloud) {
      return res.status(201).json({
        url: cloud.url,
        provider: "cloudinary",
        publicId: cloud.publicId,
        purpose: purpose || null,
      });
    }

    // Dev / unconfigured fallback: data URL (small files only)
    if (sizeEstimate > 1.5 * 1024 * 1024) {
      return res.status(503).json({
        error:
          "File storage is not configured. Set CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET, or paste an external document URL.",
      });
    }
    const dataUrl = String(dataBase64).includes(",")
      ? String(dataBase64)
      : `data:${contentType || "application/octet-stream"};base64,${dataBase64}`;
    return res.status(201).json({ url: dataUrl, provider: "data_url" });
  } catch (err: any) {
    console.error("[UPLOADS] failed:", err);
    res.status(500).json({ error: err?.message || "Upload failed" });
  }
});

export default router;
