import { Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";

export interface DecodedToken {
  iss: string;
  aud: string;
  sub: string;
  email: string;
  email_verified: boolean;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  user?: DecodedToken;
}

let googlePublicKeys: Record<string, string> = {};
let keysExpiry = 0;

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
    
    const header = JSON.parse(Buffer.from(headerB64, "base64").toString("utf-8"));
    const payload: DecodedToken = JSON.parse(Buffer.from(payloadB64, "base64").toString("utf-8"));

    const nowInSecs = Math.floor(Date.now() / 1000);
    if (payload.exp < nowInSecs) {
      console.warn("[AUTH] Token has expired");
      return null;
    }

    const firebaseConfigPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(firebaseConfigPath)) {
      console.warn("[AUTH] firebase-applet-config.json not found");
      return null;
    }

    const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf8"));
    const projectId = firebaseConfig.projectId;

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

export async function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: Missing authentication token" });
    }

    const token = authHeader.substring(7);
    const decoded = await verifyFirebaseIdToken(token);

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

export async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: Missing auth token" });
    }

    const token = authHeader.substring(7);
    const decoded = await verifyFirebaseIdToken(token);

    const adminEmails = (process.env.ADMIN_EMAILS || process.env.VITE_ADMIN_EMAILS || "judymissi@gmail.com,tjsgamerspro1@gmail.com")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    if (!decoded || !decoded.email || !adminEmails.includes(decoded.email.toLowerCase())) {
      return res.status(403).json({ error: "Forbidden: Admin access required" });
    }

    req.user = decoded;
    next();
  } catch (err) {
    console.error("[AUTH] requireAdmin exception:", err);
    res.status(500).json({ error: "Internal authentication failure" });
  }
}
