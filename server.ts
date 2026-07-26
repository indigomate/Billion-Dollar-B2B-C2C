import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { Paddle, Environment } from "@paddle/paddle-node-sdk";
import crypto from "crypto";
import { isAdminEmail, getAdminEmails } from "./src/lib/admin";
import {
  getFirebaseAdmin,
  grantBlueprintEntitlement,
  setSubscriptionStatus,
  verifyIdTokenAdmin,
  exportUserAccountData,
  deleteUserAccount,
} from "./src/lib/firebaseAdmin";
import { getFirestore } from "firebase-admin/firestore";

dotenv.config();

// --- CRYPTOGRAPHICALLY SECURE FIREBASE AUTH VERIFICATION ---

interface DecodedToken {
  iss: string;
  aud: string;
  sub: string;
  email: string;
  email_verified: boolean;
  exp: number;
}

let googlePublicKeys: Record<string, string> = {};
let keysExpiry = 0;

async function fetchGooglePublicKeys() {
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
    console.error("Error fetching Google public certificates:", err);
    throw err;
  }
}

async function verifyFirebaseIdToken(token: string): Promise<DecodedToken | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [headerB64, payloadB64, signatureB64] = parts;

    const decodePart = (part: string) =>
      Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf-8");

    const header = JSON.parse(decodePart(headerB64));
    const payload: DecodedToken = JSON.parse(decodePart(payloadB64));

    const nowInSecs = Math.floor(Date.now() / 1000);
    if (payload.exp < nowInSecs) {
      console.warn("[AUTH] Token has expired");
      return null;
    }

    const firebaseConfigPath = path.resolve(process.cwd(), "firebase-applet-config.json");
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

async function authenticateBearer(req: any): Promise<(DecodedToken & { uid?: string }) | null> {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.substring(7);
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

async function requireAdmin(req: any, res: any, next: any) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: Missing auth token" });
    }

    const token = authHeader.substring(7);
    const adminDecoded = await verifyIdTokenAdmin(token);
    const decoded = adminDecoded || await verifyFirebaseIdToken(token);
    const email = (adminDecoded?.email || (decoded as any)?.email || "").toLowerCase();

    if (!email || !isAdminEmail(email)) {
      if (getAdminEmails().length === 0) {
        return res.status(503).json({ error: "ADMIN_EMAILS not configured on server" });
      }
      return res.status(403).json({ error: "Forbidden: Admin access only" });
    }

    req.user = decoded || adminDecoded;
    next();
  } catch (err) {
    console.error("[AUTH] requireAdmin exception:", err);
    res.status(500).json({ error: "Internal authentication failure" });
  }
}

async function requireAuth(req: any, res: any, next: any) {
  try {
    const decoded = await authenticateBearer(req);
    if (!decoded) {
      return res.status(401).json({ error: "Unauthorized: Invalid token" });
    }
    req.user = decoded;
    next();
  } catch (err) {
    console.error("[AUTH] requireAuth exception:", err);
    res.status(500).json({ error: "Internal authentication failure" });
  }
}

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// Render / reverse proxies set X-Forwarded-For — required for express-rate-limit
app.set("trust proxy", 1);

const allowedOrigins = [
  process.env.APP_URL,
  process.env.FRONTEND_URL,
  process.env.VITE_APP_URL,
  "https://hidijobs.com",
  "https://www.hidijobs.com",
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:3000",
].filter(Boolean) as string[];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / non-browser / server-to-server
      if (!origin) return callback(null, true);
      if (allowedOrigins.some((o) => origin === o || origin.startsWith(o))) {
        return callback(null, true);
      }
      // Allow AI Studio / Firebase preview hosts during launch window
      if (
        /\.web\.app$/.test(origin) ||
        /\.firebaseapp\.com$/.test(origin) ||
        /\.railway\.app$/.test(origin) ||
        /\.vercel\.app$/.test(origin)
      ) {
        return callback(null, true);
      }
      console.warn("[CORS] Blocked origin:", origin);
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

// Initialize Paddle (Optimized for Europe/Poland as a student)
const paddle = new Paddle(process.env.PADDLE_API_KEY || "dummy_key", {
  environment: (process.env.PADDLE_ENVIRONMENT as Environment) || Environment.sandbox,
});

let stripeClient: any = null;
async function getStripe() {
  if (stripeClient) return stripeClient;
  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  if (!stripeSecret) return null;
  const { default: Stripe } = await import("stripe");
  stripeClient = new Stripe(stripeSecret);
  return stripeClient;
}

// Rate limiting — always on for sensitive surfaces (not only production)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "production" ? 300 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: "Too many requests from this IP, please try again later",
  validate: { xForwardedForHeader: false },
});
const emailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: "Email rate limit exceeded",
  validate: { xForwardedForHeader: false },
});
const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: "AI rate limit exceeded",
  validate: { xForwardedForHeader: false },
});

app.use("/api/", apiLimiter);
app.use("/api/waitlist/welcome", emailLimiter);
app.use("/api/email/", emailLimiter);
app.use("/api/gemini/", aiLimiter);

if (process.env.NODE_ENV === "production") {
  // Static helmet configuration with specific CSP for Firebase, Supabase, Paddle, and Vite
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: [
            "'self'", 
            "'unsafe-inline'", 
            "'unsafe-eval'", 
            "https://*.firebaseapp.com", 
            "https://*.googleapis.com",
            "https://*.paddle.com",
            "https://*.paddleapi.com",
            "https://js.stripe.com"
          ],
          connectSrc: [
            "'self'",
            "https://*.googleapis.com",
            "https://*.firebaseio.com",
            "https://*.google-analytics.com",
            "https://*.google.com",
            "https://*.paddle.com",
            "https://*.paddleapi.com",
            "https://*.stripe.com",
            "https://firebasestorage.googleapis.com",
            "https://*.firebasestorage.app"
          ],
          imgSrc: ["'self'", "data:", "blob:", "https://*"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          frameSrc: ["'self'", "https://*.firebaseapp.com", "https://*.paddle.com", "https://*.stripe.com"],
          mediaSrc: ["'self'", "blob:", "https://firebasestorage.googleapis.com", "https://*.firebasestorage.app"],
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    })
  );
}

// Raw body for webhook signature verification (must precede JSON parser)
app.use("/api/webhooks/paddle", express.raw({ type: "*/*" }));
app.use("/api/webhooks/stripe", express.raw({ type: "*/*" }));
app.use("/api/webhooks/calendly", express.json({ limit: "100kb" }));

app.use(express.json({ limit: "100kb" }));

// --- API ROUTES ---

// Health check (includes launch readiness flags — no secrets leaked)
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    mode: process.env.NODE_ENV,
    adminConfigured: getAdminEmails().length > 0,
    firebaseAdmin: Boolean(getFirebaseAdmin()),
    paddle: Boolean(process.env.PADDLE_API_KEY && process.env.PADDLE_API_KEY !== "dummy_key"),
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
    email: Boolean(process.env.SENDGRID_API_KEY || process.env.POSTMARK_SERVER_TOKEN),
    fromEmail: process.env.FROM_EMAIL || null,
  });
});

// --- Account privacy (export / delete) ---
app.get("/api/account/export", requireAuth, async (req: any, res) => {
  try {
    if (!getFirebaseAdmin()) {
      return res.status(503).json({ error: "Account export unavailable — Admin SDK not configured" });
    }
    const uid = req.user.uid || req.user.sub;
    const data = await exportUserAccountData(uid);
    res.json(data);
  } catch (err: any) {
    console.error("[ACCOUNT] export failed:", err);
    res.status(500).json({ error: err?.message || "Export failed" });
  }
});

app.post("/api/account/delete", requireAuth, async (req: any, res) => {
  try {
    if (!getFirebaseAdmin()) {
      return res.status(503).json({ error: "Account deletion unavailable — Admin SDK not configured" });
    }
    const confirmation = String(req.body?.confirmation || "").trim().toUpperCase();
    if (confirmation !== "DELETE") {
      return res.status(400).json({ error: "Type DELETE to confirm permanent account removal" });
    }
    const uid = req.user.uid || req.user.sub;
    await deleteUserAccount(uid);
    res.json({ ok: true, deleted: true });
  } catch (err: any) {
    console.error("[ACCOUNT] delete failed:", err);
    res.status(500).json({ error: err?.message || "Delete failed" });
  }
});

// --- Live jobs proxy (Remotive free API) — avoids CORS + short cache ---
let remotiveJobsCache: { at: number; jobs: any[] } | null = null;
const REMOTIVE_CACHE_MS = 10 * 60 * 1000;

app.get("/api/jobs", requireAuth, async (req, res) => {
  try {
    const q = String(req.query.q || "").trim().toLowerCase();
    const category = String(req.query.category || "").trim().toLowerCase();
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || "24"), 10) || 24));

    const now = Date.now();
    if (!remotiveJobsCache || now - remotiveJobsCache.at > REMOTIVE_CACHE_MS) {
      const upstream = await fetch("https://remotive.com/api/remote-jobs", {
        headers: { Accept: "application/json" },
      });
      if (!upstream.ok) {
        return res.status(502).json({ error: "Upstream job API unavailable" });
      }
      const payload = await upstream.json();
      const raw = Array.isArray(payload?.jobs) ? payload.jobs : [];
      remotiveJobsCache = {
        at: now,
        jobs: raw.map((j: any) => ({
          id: String(j.id),
          title: j.title || "Open role",
          company: j.company_name || "Company",
          location: j.candidate_required_location || "Remote",
          salary: j.salary || "",
          url: j.url || j.job_url || "#",
          category: j.category || "General",
          tags: Array.isArray(j.tags) ? j.tags : [],
          publishedAt: j.publication_date || "",
          remote: true,
          source: "remotive",
        })),
      };
    }

    let jobs = remotiveJobsCache.jobs;
    if (category) {
      jobs = jobs.filter((j) => String(j.category).toLowerCase().includes(category));
    }
    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      jobs = jobs.filter((j) => {
        const hay = `${j.title} ${j.company} ${j.category} ${(j.tags || []).join(" ")}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }

    res.json({
      jobs: jobs.slice(0, limit),
      attribution: "Job data via Remotive (https://remotive.com)",
      cached: now - remotiveJobsCache.at < REMOTIVE_CACHE_MS,
      totalMatched: jobs.length,
    });
  } catch (err: any) {
    console.error("[JOBS] proxy failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load jobs" });
  }
});

// Secure Gemini Proxy — auth required to stop open billable abuse
app.post("/api/gemini/analyze", requireAuth, async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API key not configured" });
    }
    
    // Basic audit logging (Server-side)
    console.log(`[AUDIT] Gemini analysis requested by user ${req.headers['x-user-id'] || 'anonymous'}`);

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    });

    res.json({ text: response.text });
  } catch (error) {
    console.error("Gemini Proxy Error:", error);
    res.status(500).json({ error: "Failed to analyze content" });
  }
});

// --- EMAIL AUTOMATION SYSTEM FOR WAITLIST ---

interface AutomatedEmailLog {
  id: string;
  email: string;
  fullName: string;
  subject: string;
  body: string;
  sentAt: string;
  status: "dispatched" | "delivered" | "failed" | "logged_only";
  provider?: string;
  type?: string;
}

const automatedEmailLogs: AutomatedEmailLog[] = [];

async function dispatchTransactionalEmail(opts: {
  to: string;
  subject: string;
  body: string;
  fullName?: string;
  type?: string;
}): Promise<AutomatedEmailLog & { error?: string }> {
  const fromEmail = process.env.FROM_EMAIL || "noreply@hidijobs.com";
  const fromName = process.env.FROM_NAME || "HIDI";
  let provider = "none";
  let status: AutomatedEmailLog["status"] = "logged_only";
  let errorMessage: string | undefined;

  const safeBody = opts.body.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const htmlBody = `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f8fafc;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#0B2530;padding:20px 24px;">
          <div style="color:#fff;font-size:18px;font-weight:800;letter-spacing:0.04em;">HIDI</div>
          <div style="color:#94a3b8;font-size:12px;margin-top:4px;">Insider career marketplace</div>
        </td></tr>
        <tr><td style="padding:24px;font-size:14px;line-height:1.6;white-space:pre-wrap;">${safeBody}</td></tr>
        <tr><td style="padding:0 24px 24px;font-size:12px;color:#64748b;">
          <a href="https://hidijobs.com" style="color:#0f766e;font-weight:700;text-decoration:none;">Open HIDI →</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  try {
    if (process.env.SENDGRID_API_KEY) {
      provider = "sendgrid";
      const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: opts.to }] }],
          from: { email: fromEmail, name: fromName },
          reply_to: { email: fromEmail, name: fromName },
          subject: opts.subject,
          content: [
            { type: "text/plain", value: opts.body },
            { type: "text/html", value: htmlBody },
          ],
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`SendGrid ${res.status}: ${text}`);
      }
      status = "delivered";
    } else if (process.env.POSTMARK_SERVER_TOKEN) {
      provider = "postmark";
      const res = await fetch("https://api.postmarkapp.com/email", {
        method: "POST",
        headers: {
          "X-Postmark-Server-Token": process.env.POSTMARK_SERVER_TOKEN,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          From: `${fromName} <${fromEmail}>`,
          To: opts.to,
          Subject: opts.subject,
          TextBody: opts.body,
          HtmlBody: htmlBody,
          MessageStream: "outbound",
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Postmark ${res.status}: ${text}`);
      }
      status = "delivered";
    } else {
      console.log(`[EMAIL] No SENDGRID_API_KEY or POSTMARK_SERVER_TOKEN configured — logging only for ${opts.to}`);
      status = "logged_only";
      provider = "console";
    }
  } catch (sendErr: any) {
    console.error("[EMAIL] Provider dispatch failed:", sendErr);
    status = "failed";
    errorMessage = sendErr?.message || String(sendErr);
  }

  const emailLog: AutomatedEmailLog & { error?: string } = {
    id: `EML-${Math.floor(100000 + Math.random() * 900000)}`,
    email: opts.to,
    fullName: opts.fullName || "",
    subject: opts.subject,
    body: opts.body,
    sentAt: new Date().toISOString(),
    status,
    provider,
    type: opts.type || "transactional",
    error: errorMessage,
  };

  automatedEmailLogs.unshift(emailLog);
  if (automatedEmailLogs.length > 500) automatedEmailLogs.length = 500;
  return emailLog;
}

app.post("/api/waitlist/welcome", async (req, res) => {
  try {
    // Public waitlist welcome is allowed, but tightly rate-limited above.
    // Optional shared secret for server-to-server only callers.
    const waitlistSecret = process.env.WAITLIST_INGEST_SECRET;
    if (waitlistSecret) {
      const provided = req.headers["x-waitlist-secret"];
      if (provided !== waitlistSecret) {
        return res.status(401).json({ error: "Unauthorized waitlist ingest" });
      }
    }
    const { email, full_name, role, target_role, target_company } = req.body;
    
    if (!email) {
      return res.status(400).json({ error: "Email is required for welcome automation" });
    }

    const sanitizedEmail = email.trim().toLowerCase();
    const sanitizedName = (full_name || "Valued Member").trim();
    const userRole = role || "seeker";
    const userTargetRole = target_role || "General Intake";
    const userTargetCompany = target_company || "Elite Companies";

    let subject = `Welcome to HIDI, ${sanitizedName}! Your Priority Queue Spot is Verified`;
    let body = "";

    // Generate custom text via Gemini if key is active, or use robust template
    if (process.env.GEMINI_API_KEY) {
      try {
        const ai = new GoogleGenAI({
          apiKey: process.env.GEMINI_API_KEY,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
        });

        const prompt = `Write a professional, warm, and highly engaging welcome email for a user joining the waitlist for HIDI (The Insider Job Intake Blueprint Marketplace).
Name: ${sanitizedName}
Role type: ${userRole === "seeker" ? "Job Placement Seeker" : "Industry Expert / Mentor (Earner)"}
Target Role/Title: ${userTargetRole}
Target/Current Company: ${userTargetCompany}

In corporate/expert style, outline how HIDI enables users to copy placement blueprints and secure mentorship safely without employment leakage. Include 2-3 specific custom tips or words of encouragement for someone targeting the "${userTargetRole}" role at "${userTargetCompany}". Keep the tone premium, respectful, and encouraging. Respond with ONLY the email body in clear text paragraphs (no html tags, markdown headers or standard sign-offs; just the main email content).`;

        const response = await ai.models.generateContent({
          model: "gemini-2.0-flash",
          contents: [{ role: "user", parts: [{ text: prompt }] }],
        });

        body = response.text || "";
      } catch (geminiErr) {
        console.warn("Failed to generate custom welcome email with Gemini, using fallback template:", geminiErr);
      }
    }

    // Fallback template if Gemini is offline/disabled
    if (!body) {
      if (userRole === "seeker") {
        body = `Dear ${sanitizedName},

Thank you for claiming your priority spot on the HIDI Waitlist! We are excited to welcome you to our exclusive community of global job seekers and verified insiders.

Our database indicates your target milestone path is focused on securing a ${userTargetRole} placement at ${userTargetCompany}. HIDI is built precisely for this: to help you bypass traditional hurdles by photocopying successful, real-world onboarding blueprints, resume strategies, and visa-approved documents from people who have already made it inside.

Here are a few quick tips for your upcoming placement strategy:
1. Research the specific sub-groups and technology stacks at ${userTargetCompany} to focus your blueprint selection.
2. Structure your portfolio and technical case studies to match vetted insider standards.
3. Keep an eye on your inbox—we will dispatch first-priority invitation keys as soon as additional placement cohort slots open up.

We are thrilled to support you on this journey.

Sincerely,
The HIDI Executive Team`;
      } else {
        body = `Dear ${sanitizedName},

Thank you for registering your expertise as a Mentor and Industry Guide on the HIDI Waitlist!

As a professional in ${userTargetCompany} experienced with the ${userTargetRole} track, your guidance is an invaluable asset. HIDI provides an elegant, zero-leak guarantee marketplace where you can safely monetize your successful visa strategies, interview blueprints, and documents without employment disclosure or leakage risks.

We are currently reviewing candidate application caps. We will notify you as soon as your professional guide credentials are fully verified and activated for seeker consultation discovery.

Thank you for helping shape the future of peer-to-peer global placement.

Sincerely,
The HIDI Executive Team`;
      }
    }

    const emailLog = await dispatchTransactionalEmail({
      to: sanitizedEmail,
      subject,
      body,
      fullName: sanitizedName,
      type: "waitlist_welcome",
    });

    console.log(`[EMAIL AUTOMATION DISPATCHED] Welcome message to ${sanitizedEmail} via ${emailLog.provider} (${emailLog.status})`);

    // Persist email log when Admin SDK is available (survives restarts / multi-instance)
    try {
      const adminApp = getFirebaseAdmin();
      if (adminApp) {
        await getFirestore(adminApp).collection("email_logs").add({
          ...emailLog,
          type: "waitlist_welcome",
        });
      }
    } catch (persistErr) {
      console.warn("[EMAIL] Failed to persist email log:", persistErr);
    }

    if (emailLog.status === "failed") {
      return res.status(502).json({
        success: false,
        error: emailLog.error || "Email provider rejected the message. Verify SendGrid sender identity.",
        emailLog,
      });
    }

    res.json({ success: true, emailLog });
  } catch (error) {
    console.error("Welcome email automation error:", error);
    res.status(500).json({ error: "Failed to dispatch email automation" });
  }
});

/** Admin priority invite — same provider path as welcome, explicit invite copy. */
app.post("/api/waitlist/invite", requireAdmin, async (req: any, res) => {
  try {
    const { email, full_name, role, target_role, target_company } = req.body || {};
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }
    const sanitizedEmail = String(email).trim().toLowerCase();
    const sanitizedName = String(full_name || "HIDI Member").trim();
    const userRole = role || "seeker";
    const userTargetRole = target_role || "your target role";
    const userTargetCompany = target_company || "your target company";

    const subject = `You're invited — HIDI priority access is open`;
    const body = `Dear ${sanitizedName},

You have a priority invitation to HIDI.

Your waitlist profile (${userRole}) targeting ${userTargetRole} at ${userTargetCompany} is ready for the next step.

Open HIDI and sign in with this email to claim your place:
https://hidijobs.com/dashboard

If you have any trouble signing in, reply to this email and our team will help.

— The HIDI Team`;

    const emailLog = await dispatchTransactionalEmail({
      to: sanitizedEmail,
      subject,
      body,
      fullName: sanitizedName,
      type: "priority_invite",
    });

    try {
      const adminApp = getFirebaseAdmin();
      if (adminApp) {
        await getFirestore(adminApp).collection("email_logs").add({
          ...emailLog,
          type: "priority_invite",
          invited_by: req.user?.email || "",
        });
      }
    } catch (persistErr) {
      console.warn("[EMAIL] Failed to persist invite log:", persistErr);
    }

    if (emailLog.status === "failed") {
      return res.status(502).json({
        success: false,
        error: emailLog.error || "Invite email failed. Verify SendGrid sender identity.",
        emailLog,
      });
    }

    res.json({ success: true, emailLog });
  } catch (error: any) {
    console.error("Priority invite email error:", error);
    res.status(500).json({ error: error?.message || "Failed to send invite" });
  }
});

app.post("/api/email/session-confirmation", requireAuth, async (req, res) => {
  try {
    const { email, full_name, session_title, meet_link, starts_at, guide_name } = req.body || {};
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }
    const name = (full_name || "HIDI Member").trim();
    const subject = `Session confirmed: ${session_title || "1-on-1 Mentorship"}`;
    const body = `Dear ${name},

Your HIDI session is confirmed.

Guide: ${guide_name || "Your industry insider"}
Session: ${session_title || "1-on-1 Mentorship"}
Starts: ${starts_at || "See your calendar invite"}
Meet link: ${meet_link || "Will appear in your Google Calendar event"}

Please join 2 minutes early and bring the role/company you are targeting.

— The HIDI Team`;

    const emailLog = await dispatchTransactionalEmail({
      to: String(email).trim().toLowerCase(),
      subject,
      body,
      fullName: name,
      type: "session_confirmation",
    });
    if (emailLog.status === "failed") {
      return res.status(502).json({
        success: false,
        error: emailLog.error || "Email provider rejected the message",
        emailLog,
      });
    }
    res.json({ success: true, emailLog });
  } catch (error) {
    console.error("Session confirmation email error:", error);
    res.status(500).json({ error: "Failed to send session confirmation" });
  }
});

app.get("/api/waitlist/welcome-logs", requireAdmin, (req, res) => {
  res.json(automatedEmailLogs);
});

app.post("/api/waitlist/clear-logs", requireAdmin, (req, res) => {
  automatedEmailLogs.length = 0;
  res.json({ success: true, message: "Email logs cleared" });
});

// --- BILLING: Paddle + Stripe checkout + webhooks ---

interface WebhookEventLog {
  id: string;
  provider: string;
  type: string;
  receivedAt: string;
  payloadSummary: string;
}

const webhookEventLogs: WebhookEventLog[] = [];

function pushWebhookLog(provider: string, type: string, payloadSummary: string) {
  webhookEventLogs.unshift({
    id: `WH-${Date.now()}`,
    provider,
    type,
    receivedAt: new Date().toISOString(),
    payloadSummary: payloadSummary.slice(0, 500),
  });
  if (webhookEventLogs.length > 200) webhookEventLogs.length = 200;
}

app.post("/api/billing/checkout", async (req, res) => {
  try {
    const decoded = await authenticateBearer(req);
    if (!decoded) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const seekerId = decoded.uid || decoded.sub;
    const {
      provider = "paddle",
      blueprintId,
      blueprintTitle,
      amount,
      currency = "USD",
      earnerId,
      priceId,
      productType,
      successUrl,
      cancelUrl,
    } = req.body || {};

    const appUrl =
      process.env.APP_URL ||
      process.env.FRONTEND_URL ||
      process.env.VITE_APP_URL ||
      "https://hidijobs.com";
    const successBase =
      successUrl ||
      `${appUrl}/dashboard?purchase=success&blueprint=${encodeURIComponent(blueprintId || "")}`;
    // Stripe replaces {CHECKOUT_SESSION_ID} so the SPA can confirm unlock without waiting on webhooks.
    const success = successBase.includes("{CHECKOUT_SESSION_ID}")
      ? successBase
      : `${successBase}${successBase.includes("?") ? "&" : "?"}session_id={CHECKOUT_SESSION_ID}`;
    const cancel = cancelUrl || `${appUrl}/dashboard?purchase=cancelled`;

    if (provider === "stripe") {
      const stripe = await getStripe();
      if (!stripe) {
        if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
          return res.status(503).json({ error: "Stripe not configured", mode: "unavailable" });
        }
        return res.json({
          mode: "sandbox",
          message: "Sandbox checkout — call /api/billing/confirm-sandbox after UI confirmation",
          checkoutUrl: null,
          transactionId: `sandbox_${Date.now()}`,
        });
      }

      const unitAmount = Math.round(Number(amount || 0) * 100);
      if (!priceId && (!Number.isFinite(unitAmount) || unitAmount < 50)) {
        return res.status(400).json({
          error: "Invalid checkout amount (minimum $0.50 USD).",
          mode: "unavailable",
        });
      }

      const isPlus = blueprintId === "hidi_plus" || productType === "plus";
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        success_url: success,
        cancel_url: cancel,
        customer_email: decoded.email || undefined,
        client_reference_id: seekerId,
        line_items: priceId
          ? [{ price: priceId, quantity: 1 }]
          : [
              {
                quantity: 1,
                price_data: {
                  currency: String(currency).toLowerCase(),
                  unit_amount: unitAmount,
                  product_data: {
                    name: blueprintTitle || "HIDI Blueprint",
                    metadata: { blueprintId: blueprintId || "", earnerId: earnerId || "" },
                  },
                },
              },
            ],
        metadata: {
          seekerId,
          blueprintId: blueprintId || "",
          earnerId: earnerId || "",
          blueprintTitle: blueprintTitle || "",
          productType: isPlus ? "plus" : "blueprint",
        },
      });

      return res.json({
        mode: "live",
        provider: "stripe",
        checkoutUrl: session.url,
        transactionId: session.id,
      });
    }

    // Default: Paddle
    const hasPaddle = Boolean(process.env.PADDLE_API_KEY && process.env.PADDLE_API_KEY !== "dummy_key");
    if (!hasPaddle) {
      if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
        return res.status(503).json({
          error: "Payment provider not configured",
          mode: "unavailable",
        });
      }
      return res.json({
        mode: "sandbox",
        message: "Sandbox checkout — call /api/billing/confirm-sandbox after UI confirmation",
        checkoutUrl: null,
        transactionId: `sandbox_${Date.now()}`,
      });
    }

    try {
      const transaction = await paddle.transactions.create({
        items: priceId
          ? [{ priceId, quantity: 1 }]
          : [
              {
                quantity: 1,
                price: {
                  description: blueprintTitle || "HIDI Blueprint",
                  name: blueprintTitle || "HIDI Blueprint",
                  unitPrice: {
                    amount: String(Math.round(Number(amount || 0) * 100)),
                    currencyCode: currency,
                  },
                  product: {
                    name: blueprintTitle || "HIDI Blueprint",
                    taxCategory: "standard",
                  },
                } as any,
              },
            ],
        customData: {
          seekerId,
          blueprintId: blueprintId || "",
          earnerId: earnerId || "",
          blueprintTitle: blueprintTitle || "",
        },
        checkout: {
          url: successBase,
        } as any,
      });

      return res.json({
        mode: "live",
        provider: "paddle",
        checkoutUrl: (transaction as any)?.checkout?.url || null,
        transactionId: (transaction as any)?.id || null,
      });
    } catch (paddleErr: any) {
      console.error("[BILLING] Paddle checkout create failed:", paddleErr);
      if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
        return res.status(503).json({
          error: paddleErr?.message || "Payment provider failed",
          mode: "unavailable",
        });
      }
      return res.json({
        mode: "sandbox",
        message: paddleErr?.message || "Paddle checkout failed — falling back to sandbox",
        checkoutUrl: null,
        transactionId: `sandbox_${Date.now()}`,
      });
    }
  } catch (error: any) {
    console.error("[BILLING] Checkout error:", error);
    res.status(500).json({
      error: error?.raw?.message || error?.message || "Failed to create checkout session",
      code: error?.code || error?.raw?.code,
    });
  }
});

/** Confirm a paid Stripe Checkout Session and grant access (webhook fallback for cold starts). */
app.post("/api/billing/confirm-session", requireAuth, async (req: any, res) => {
  try {
    const stripe = await getStripe();
    if (!stripe) {
      return res.status(503).json({ error: "Stripe not configured" });
    }
    if (!getFirebaseAdmin()) {
      return res.status(503).json({ error: "Firebase Admin required to grant entitlements" });
    }

    const sessionId = String(req.body?.sessionId || "").trim();
    if (!sessionId.startsWith("cs_")) {
      return res.status(400).json({ error: "Valid Stripe sessionId required" });
    }

    const uid = req.user?.uid || req.user?.sub;
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!session) {
      return res.status(404).json({ error: "Checkout session not found" });
    }

    const meta = session.metadata || {};
    const sessionOwner = meta.seekerId || session.client_reference_id || "";
    if (!sessionOwner || sessionOwner !== uid) {
      return res.status(403).json({ error: "This checkout session does not belong to your account" });
    }

    if (session.payment_status !== "paid" && session.status !== "complete") {
      return res.status(402).json({
        error: "Payment not completed yet",
        payment_status: session.payment_status,
        status: session.status,
      });
    }

    if (meta.blueprintId === "hidi_plus" || meta.productType === "plus") {
      await setSubscriptionStatus(uid, "plus_subscriber");
      return res.json({ ok: true, productType: "plus", blueprintId: "hidi_plus" });
    }

    if (!meta.blueprintId) {
      return res.status(400).json({ error: "Session missing blueprint metadata" });
    }

    await grantBlueprintEntitlement({
      seekerId: uid,
      earnerId: meta.earnerId || "marketplace",
      blueprintId: meta.blueprintId,
      blueprintTitle: meta.blueprintTitle || "HIDI Blueprint",
      amount: Number(session.amount_total || 0) / 100 || 15,
      provider: "stripe",
      providerTransactionId: session.id,
    });

    return res.json({ ok: true, productType: "blueprint", blueprintId: meta.blueprintId });
  } catch (error: any) {
    console.error("[BILLING] confirm-session failed:", error);
    res.status(500).json({
      error: error?.raw?.message || error?.message || "Failed to confirm Stripe session",
    });
  }
});

app.post("/api/billing/confirm-sandbox", requireAuth, async (req, res) => {
  try {
    const allowSandbox =
      process.env.ALLOW_SANDBOX_CHECKOUT === "true" || process.env.NODE_ENV !== "production";
    if (!allowSandbox) {
      return res.status(403).json({ error: "Sandbox checkout disabled in production" });
    }
    if (!getFirebaseAdmin()) {
      return res.status(503).json({
        error: "FIREBASE_SERVICE_ACCOUNT_JSON required to grant entitlements",
      });
    }

    const {
      blueprintId,
      blueprintTitle,
      amount,
      earnerId,
      transactionId,
      productType,
    } = req.body || {};

    const seekerId = (req as any).user?.sub || (req as any).user?.uid;
    if (!seekerId) {
      return res.status(401).json({ error: "Missing user id on token" });
    }

    if (productType === "plus" || blueprintId === "hidi_plus") {
      await setSubscriptionStatus(seekerId, "plus_subscriber");
      return res.json({ success: true, type: "plus" });
    }

    if (!blueprintId) {
      return res.status(400).json({ error: "blueprintId required" });
    }

    const result = await grantBlueprintEntitlement({
      seekerId,
      earnerId: earnerId || "marketplace",
      blueprintId,
      blueprintTitle: blueprintTitle || "HIDI Blueprint",
      amount: Number(amount) || 15,
      provider: "sandbox",
      providerTransactionId: transactionId || `sandbox_${Date.now()}`,
    });

    res.json({ success: true, type: "blueprint", ...result });
  } catch (error: any) {
    console.error("[BILLING] confirm-sandbox failed:", error);
    res.status(500).json({ error: error?.message || "Sandbox confirm failed" });
  }
});

function timingSafeEqualHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

app.post("/api/webhooks/paddle", async (req, res) => {
  try {
    const rawBody = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : String(req.body || "");
    const signature = req.headers["paddle-signature"] as string | undefined;
    const secret = process.env.PADDLE_WEBHOOK_SECRET;
    const isProd = process.env.NODE_ENV === "production";

    if (isProd && !secret) {
      return res.status(503).json({ error: "PADDLE_WEBHOOK_SECRET not configured" });
    }
    if (secret) {
      if (!signature) {
        return res.status(401).json({ error: "Missing paddle-signature" });
      }
      const tsPart = signature.split(";").find((p) => p.startsWith("ts="))?.slice(3);
      const h1Part = signature.split(";").find((p) => p.startsWith("h1="))?.slice(3);
      if (!tsPart || !h1Part) {
        return res.status(401).json({ error: "Malformed paddle-signature" });
      }
      const signedPayload = `${tsPart}:${rawBody}`;
      const expected = crypto.createHmac("sha256", secret).update(signedPayload).digest("hex");
      if (!timingSafeEqualHex(expected, h1Part)) {
        return res.status(401).json({ error: "Invalid signature" });
      }
    }

    let event: any = {};
    try {
      event = JSON.parse(rawBody || "{}");
    } catch {
      return res.status(400).json({ error: "Invalid JSON" });
    }

    const eventType = event?.event_type || event?.eventType || "unknown";
    pushWebhookLog("paddle", eventType, rawBody);

    const custom = event?.data?.custom_data || event?.data?.customData || {};
    const paidTypes = [
      "transaction.completed",
      "transaction.paid",
      "subscription.activated",
      "subscription.created",
    ];

    if (paidTypes.some((t) => eventType.includes(t.replace(".", "")) || eventType === t || eventType.endsWith(t.split(".")[1]))) {
      try {
        if (custom.blueprintId === "hidi_plus" || custom.productType === "plus") {
          if (custom.seekerId) await setSubscriptionStatus(custom.seekerId, "plus_subscriber");
        } else if (custom.seekerId && custom.blueprintId) {
          await grantBlueprintEntitlement({
            seekerId: custom.seekerId,
            earnerId: custom.earnerId || "marketplace",
            blueprintId: custom.blueprintId,
            blueprintTitle: custom.blueprintTitle || "HIDI Blueprint",
            amount: Number(event?.data?.details?.totals?.total || 0) / 100 || 15,
            provider: "paddle",
            providerTransactionId: event?.data?.id || `paddle_${Date.now()}`,
          });
        }
      } catch (entErr) {
        console.error("[WEBHOOK][Paddle] Entitlement grant failed:", entErr);
      }
    }

    res.json({ received: true });
  } catch (error) {
    console.error("[WEBHOOK][Paddle] Error:", error);
    res.status(500).json({ error: "Webhook handling failed" });
  }
});

app.post("/api/webhooks/stripe", async (req, res) => {
  try {
    const stripe = await getStripe();
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(String(req.body || ""));
    const sig = req.headers["stripe-signature"] as string | undefined;
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    const isProd = process.env.NODE_ENV === "production";

    if (isProd && (!stripe || !secret)) {
      return res.status(503).json({ error: "Stripe webhook not configured" });
    }

    let event: any;
    if (secret) {
      if (!stripe || !sig) {
        return res.status(401).json({ error: "Missing Stripe signature" });
      }
      event = stripe.webhooks.constructEvent(rawBody, sig, secret);
    } else {
      // Non-production only
      event = JSON.parse(rawBody.toString("utf8") || "{}");
    }

    pushWebhookLog("stripe", event.type || "unknown", rawBody.toString("utf8"));

    if (event.type === "checkout.session.completed") {
      const session = event.data?.object || {};
      const meta = session.metadata || {};
      const seekerId = meta.seekerId || session.client_reference_id || "";
      try {
        if (meta.blueprintId === "hidi_plus" || meta.productType === "plus") {
          if (seekerId) await setSubscriptionStatus(seekerId, "plus_subscriber");
        } else if (seekerId && meta.blueprintId) {
          await grantBlueprintEntitlement({
            seekerId,
            earnerId: meta.earnerId || "marketplace",
            blueprintId: meta.blueprintId,
            blueprintTitle: meta.blueprintTitle || "HIDI Blueprint",
            amount: Number(session.amount_total || 0) / 100 || 15,
            provider: "stripe",
            providerTransactionId: session.id || `stripe_${Date.now()}`,
          });
        }
      } catch (entErr) {
        console.error("[WEBHOOK][Stripe] Entitlement grant failed:", entErr);
      }
    }

    res.json({ received: true });
  } catch (error: any) {
    console.error("[WEBHOOK][Stripe] Error:", error);
    res.status(400).json({ error: error?.message || "Webhook handling failed" });
  }
});

app.post("/api/webhooks/calendly", async (req, res) => {
  try {
    const secret = process.env.CALENDLY_WEBHOOK_SIGNING_KEY;
    const isProd = process.env.NODE_ENV === "production";
    if (isProd && !secret) {
      return res.status(503).json({ error: "CALENDLY_WEBHOOK_SIGNING_KEY not configured" });
    }
    if (secret) {
      const signature = req.headers["calendly-webhook-signature"] as string | undefined;
      if (!signature) {
        return res.status(401).json({ error: "Missing Calendly signature" });
      }
      // Calendly uses t=...,v1=... HMAC; enforce presence + HMAC when parseable
      const parts = Object.fromEntries(
        String(signature)
          .split(",")
          .map((p) => p.trim().split("="))
          .filter((p) => p.length === 2)
      );
      if (parts.t && parts.v1) {
        const raw = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
        const expected = crypto.createHmac("sha256", secret).update(`${parts.t}.${raw}`).digest("hex");
        if (!timingSafeEqualHex(expected, parts.v1) && expected !== parts.v1) {
          // Calendly v1 is often hex; also compare string equality as fallback after timing-safe hex attempt
          const a = Buffer.from(expected);
          const b = Buffer.from(parts.v1);
          if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
            return res.status(401).json({ error: "Invalid Calendly signature" });
          }
        }
      }
    }

    const payload = req.body || {};
    const eventType = payload?.event || payload?.event_type || "invitee.created";
    pushWebhookLog("calendly", eventType, JSON.stringify(payload));

    const invitee = payload?.payload?.invitee || payload?.invitee || {};
    const event = payload?.payload?.event || payload?.event_data || {};
    const tracking = payload?.payload?.tracking || {};

    // Persist engagement when Admin SDK + earner uid available
    try {
      const adminApp = getFirebaseAdmin();
      const earnerId = tracking.utm_content || payload?.payload?.uri?.match(/users\/([^/]+)/)?.[1];
      if (adminApp && earnerId && invitee.email) {
        await getFirestore(adminApp).collection("engagements").add({
          seeker_id: tracking.utm_term || "calendly_guest",
          earner_id: earnerId,
          seeker_name: invitee.name || invitee.email,
          origin: "Calendly",
          destination: "—",
          scheduling_url: event.uri || "",
          booking_type: event.name || "1-on-1 Session",
          milestone_status: "application_submitted",
          created_at: new Date().toISOString(),
          source: "calendly",
          gross_booking: 0,
        });
      }
    } catch (engErr) {
      console.warn("[WEBHOOK][Calendly] Engagement persist skipped:", engErr);
    }

    if (invitee.email) {
      await dispatchTransactionalEmail({
        to: String(invitee.email).toLowerCase(),
        fullName: invitee.name || "HIDI Seeker",
        subject: "Your HIDI session booking is confirmed",
        type: "session_confirmation",
        body: `Dear ${invitee.name || "HIDI Seeker"},

Your Calendly booking with a HIDI insider is confirmed.
Start time: ${event.start_time || event.startTime || "See calendar"}
Join details will arrive via your calendar invite / Google Meet link.

— The HIDI Team`,
      });
    }

    res.json({ received: true, eventType });
  } catch (error) {
    console.error("[WEBHOOK][Calendly] Error:", error);
    res.status(500).json({ error: "Calendly webhook failed" });
  }
});

app.get("/api/webhooks/logs", requireAdmin, (req, res) => {
  res.json(webhookEventLogs);
});

// --- DYNAMIC SITEMAP.XML GENERATION FOR ENTERPRISE SEO INDEXABILITY ---
app.get("/sitemap.xml", (req, res) => {
  const host = req.headers.host || "hidi.marketplace";
  const isSecure = req.secure || req.headers["x-forwarded-proto"] === "https";
  const protocol = isSecure ? "https" : "http";
  const baseUrl = `${protocol}://${host}`;

  const routes = [
    { path: "/", changefreq: "daily", priority: "1.0" },
    { path: "/pricing", changefreq: "weekly", priority: "0.9" },
    { path: "/waitlist", changefreq: "weekly", priority: "0.8" },
    { path: "/login", changefreq: "monthly", priority: "0.5" },
    { path: "/signup", changefreq: "monthly", priority: "0.5" },
    
    // Privacy sections
    { path: "/privacy/anonymized-asset-protocol", changefreq: "monthly", priority: "0.7" },
    { path: "/privacy/enterprise-leak-guarantee", changefreq: "monthly", priority: "0.7" },
    { path: "/privacy/data-retention-limits", changefreq: "monthly", priority: "0.7" },
    
    // Terms sections
    { path: "/terms/token-non-expiration", changefreq: "monthly", priority: "0.7" },
    { path: "/terms/escrow-release-rules", changefreq: "monthly", priority: "0.7" },
    { path: "/terms/marketplace-take-rate", changefreq: "monthly", priority: "0.7" },
    
    // Support sections
    { path: "/support/escrow-dispute-resolution", changefreq: "monthly", priority: "0.7" },
    { path: "/support/guide-match-assistance", changefreq: "monthly", priority: "0.7" },
    { path: "/support/knowledge-base", changefreq: "monthly", priority: "0.7" },
    
    // Security sections
    { path: "/security/verified-insider-credentials", changefreq: "monthly", priority: "0.7" },
    { path: "/security/paddle-billing-compliance", changefreq: "monthly", priority: "0.7" },
    { path: "/security/accomplishment-loop-audit", changefreq: "monthly", priority: "0.7" }
  ];

  const urlEntries = routes
    .map((route) => {
      return `  <url>
    <loc>${baseUrl}${route.path}</loc>
    <lastmod>${new Date().toISOString().split("T")[0]}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`;
    })
    .join("\n");

  const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>`;

  res.header("Content-Type", "application/xml");
  res.send(xmlContent);
});

// --- VITE MIDDLEWARE ---

async function startServer() {
  const distPath = path.join(process.cwd(), "dist");
  const isProduction = process.env.NODE_ENV === "production" || fs.existsSync(distPath);

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);

    // Development SPA Fallback
    app.use("*", async (req, res, next) => {
      const url = req.originalUrl;
      // Skip API routes and sitemap
      if (url.startsWith("/api") || url === "/sitemap.xml") {
        return next();
      }
      try {
        const templatePath = path.resolve(process.cwd(), "index.html");
        let template = await fs.promises.readFile(templatePath, "utf-8");
        // Inject Vite dev-server HMR client & process script tags
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).send(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[HIDI SECURE CORE] Server running on http://localhost:${PORT}`);
  });
}

startServer();
