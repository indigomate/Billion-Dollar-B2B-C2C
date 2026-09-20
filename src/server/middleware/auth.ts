import { Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { verifyIdTokenAdmin } from "../../lib/firebaseAdmin";
import { getAdminEmails, isAdminEmail } from "../../lib/admin";
import { verifyHidiSession } from "../lib/session-token";

export interface DecodedToken {
  iss: string;
  aud: string;
  sub: string;
  uid?: string;
  email: string;
  email_verified: boolean;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  user?: DecodedToken;
}

let googlePublicKeys: Record<string, string> = {};
let keysExpiry = 0;
let cachedFirebaseProjectId: string | undefined;

function readFirebaseProjectId(): string | null {
  if (cachedFirebaseProjectId) return cachedFirebaseProjectId;
  const firebaseConfigPath = path.resolve(process.cwd(), "firebase-applet-config.json");
  if (!fs.existsSync(firebaseConfigPath)) return null;
  const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf8")) as { projectId?: string };
  cachedFirebaseProjectId = String(firebaseConfig.projectId || "");
  return cachedFirebaseProjectId || null;
}

async function fetchGooglePublicKeys(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < keysExpiry && Object.keys(googlePublicKeys).length > 0) {
    return googlePublicKeys;
  }
  try {
    const res = await fetch("https://www.googleapis.com/robot/v1/metadata/x509/securetoken-system@system.gserviceaccount.com");
    if (!res.ok) throw new Error("Failed to fetch public keys");
    
    const cacheControl = res.headers.get("cache-control") || "";
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
    const maxAge = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) * 1000 : 3600 * 1000;
    
    googlePublicKeys = await res.json();
    keysExpiry = now + maxAge;
    return googlePublicKeys;
  } catch (err) {
    console.error("[AUTH] Error fetching Google public certificates:", err);
    throw err;
  }
}

export async function verifyFirebaseIdToken(token: string): Promise<DecodedToken | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [headerB64, payloadB64, signatureB64] = parts;
    
    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf-8"));
    const payload: DecodedToken = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf-8"));

    const nowInSecs = Math.floor(Date.now() / 1000);
    if (payload.exp < nowInSecs) {
      console.warn("[AUTH] Token has expired");
      return null;
    }

    const projectId = readFirebaseProjectId();
    if (!projectId) {
      console.warn("[AUTH] firebase-applet-config.json not found");
      return null;
    }

    if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
      console.warn("[AUTH] Invalid issuer:", payload.iss);
      return null;
    }

    if (payload.aud !== projectId) {
      console.warn("[AUTH] Invalid audience:", payload.aud);
      return null;
    }

    const publicKeys = await fetchGooglePublicKeys();
    const cert = publicKeys[header.kid];
    if (!cert) {
      console.warn("[AUTH] Public key not found for kid:", header.kid);
      return null;
    }

    const verify = crypto.createVerify("RSA-SHA256");
    verify.update(`${headerB64}.${payloadB64}`);
    
    const signature = Buffer.from(signatureB64, "base64url");
    const isValid = verify.verify(cert, signature);

    if (!isValid) {
      console.warn("[AUTH] Signature verification failed");
      return null;
    }

    return payload;
  } catch (err) {
    console.error("[AUTH] Token verification exception:", err);
    return null;
  }
}

export async function authenticateBearer(
  req: Request
): Promise<(DecodedToken & { uid?: string }) | null> {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.substring(7);

  const session = verifyHidiSession(token);
  if (session) {
    return {
      iss: "hidi_session",
      aud: "hidijobs",
      sub: session.uid,
      uid: session.uid,
      email: session.email,
      email_verified: true,
      exp: session.exp,
    };
  }

  const adminDecoded = await verifyIdTokenAdmin(token);
  if (adminDecoded) {
    return {
      iss: String(adminDecoded.iss || ""),
      aud: String(adminDecoded.aud || ""),
      sub: adminDecoded.uid,
      uid: adminDecoded.uid,
      email: String(adminDecoded.email || ""),
      email_verified: Boolean(adminDecoded.email_verified),
      exp: Number(adminDecoded.exp || 0),
    };
  }

  const fallback = await verifyFirebaseIdToken(token);
  if (!fallback) return null;
  return { ...fallback, uid: fallback.sub };
}

export async function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const decoded = await authenticateBearer(req);
    if (!decoded) {
      return res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
    }
    req.user = decoded;
    next();
  } catch (err) {
    console.error("[AUTH] authenticateToken exception:", err);
    res.status(500).json({ error: "Authentication verification failed" });
  }
}

/** Sets req.user when a valid token is present; continues anonymously otherwise. */
export async function optionalAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const decoded = await authenticateBearer(req);
    if (decoded) req.user = decoded;
    next();
  } catch (err) {
    console.error("[AUTH] optionalAuth exception:", err);
    next();
  }
}

export async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const decoded = await authenticateBearer(req);
    if (!decoded || !isAdminEmail(decoded.email)) {
      if (getAdminEmails().length === 0) {
        return res.status(503).json({ error: "ADMIN_EMAILS not configured on server" });
      }
      return res.status(decoded ? 403 : 401).json({
        error: decoded ? "Forbidden: Admin access required" : "Unauthorized: Missing auth token",
      });
    }
    req.user = decoded;
    next();
  } catch (err) {
    console.error("[AUTH] requireAdmin exception:", err);
    res.status(500).json({ error: "Internal authentication failure" });
  }
}
