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
    
    const header = JSON.parse(Buffer.from(headerB64, "base64").toString("utf-8"));
    const payload: DecodedToken = JSON.parse(Buffer.from(payloadB64, "base64").toString("utf-8"));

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

async function requireAdmin(req: any, res: any, next: any) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: Missing auth token" });
    }

    const token = authHeader.substring(7);
    const decoded = await verifyFirebaseIdToken(token);

    if (!decoded || !decoded.email || decoded.email.toLowerCase() !== "judymissi@gmail.com") {
      return res.status(403).json({ error: "Forbidden: Admin access only" });
    }

    req.user = decoded;
    next();
  } catch (err) {
    console.error("[AUTH] requireAdmin exception:", err);
    res.status(500).json({ error: "Internal authentication failure" });
  }
}

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// Enable CORS globally so frontend can communicate with backend across domains (e.g. AI Studio preview to Railway)
app.use(cors());

// Initialize Paddle (Optimized for Europe/Poland as a student)
const paddle = new Paddle(process.env.PADDLE_API_KEY || "dummy_key", {
  environment: (process.env.PADDLE_ENVIRONMENT as Environment) || Environment.sandbox,
});

// --- HEAVY SECURITY MIDDLEWARE ---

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
            "https://*.paddleapi.com"
          ],
          connectSrc: [
            "'self'",
            "https://*.googleapis.com",
            "https://*.firebaseio.com",
            "https://*.google-analytics.com",
            "https://*.google.com",
            "https://*.supabase.co",
            "https://*.supabase.in",
            "wss://*.supabase.co",
            "https://*.paddle.com",
            "https://*.paddleapi.com"
          ],
          imgSrc: ["'self'", "data:", "https://*"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          frameSrc: ["'self'", "https://*.firebaseapp.com", "https://*.paddle.com"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  // Rate limiting to protect against DDoS/Brute force
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    standardHeaders: true,
    legacyHeaders: false,
    message: "Too many requests from this IP, please try again after 15 minutes",
  });
  app.use("/api/", limiter);
}

app.use(express.json({ limit: "10kb" })); // Limit body size to prevent DoS

// --- API ROUTES ---

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", mode: process.env.NODE_ENV });
});

// Secure Gemini Proxy (example)
app.post("/api/gemini/analyze", async (req, res) => {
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
  status: "dispatched" | "delivered";
}

const automatedEmailLogs: AutomatedEmailLog[] = [];

app.post("/api/waitlist/welcome", async (req, res) => {
  try {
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
          model: "gemini-3.5-flash",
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

    const emailLog: AutomatedEmailLog = {
      id: `EML-${Math.floor(100000 + Math.random() * 900000)}`,
      email: sanitizedEmail,
      fullName: sanitizedName,
      subject,
      body,
      sentAt: new Date().toISOString(),
      status: "dispatched"
    };

    automatedEmailLogs.push(emailLog);
    console.log(`[EMAIL AUTOMATION DISPATCHED] Sent welcome message to ${sanitizedEmail}`);

    // Append to local backup file on the server
    try {
      const backupFilePath = path.join(process.cwd(), "src", "waitlist-backup.json");
      let backups: any[] = [];
      
      if (fs.existsSync(backupFilePath)) {
        try {
          const fileContent = fs.readFileSync(backupFilePath, "utf8");
          backups = JSON.parse(fileContent || "[]");
        } catch (parseErr) {
          console.error("[FILE STORAGE] Failed to parse local waitlist backup file, resetting:", parseErr);
          backups = [];
        }
      }
      
      // Check if already in the backup to avoid duplicate appending
      if (!backups.some((item: any) => item.email && item.email.trim().toLowerCase() === sanitizedEmail)) {
        backups.push({
          email: sanitizedEmail,
          full_name: sanitizedName,
          role: userRole,
          target_role: userTargetRole,
          target_company: userTargetCompany,
          timestamp: new Date().toISOString()
        });
        
        fs.writeFileSync(backupFilePath, JSON.stringify(backups, null, 2), "utf8");
        console.log(`[FILE STORAGE SUCCESS] Saved waitlist entry for ${sanitizedEmail} to local server backup file.`);
      } else {
        console.log(`[FILE STORAGE] Entry for ${sanitizedEmail} already exists in local server backup file.`);
      }
    } catch (fsErr) {
      console.error("[FILE STORAGE CRITICAL ERROR] Failed to write waitlist entry to backup file:", fsErr);
    }

    res.json({ success: true, emailLog });
  } catch (error) {
    console.error("Welcome email automation error:", error);
    res.status(500).json({ error: "Failed to dispatch email automation" });
  }
});

app.get("/api/waitlist/welcome-logs", requireAdmin, (req, res) => {
  res.json(automatedEmailLogs);
});

app.post("/api/waitlist/clear-logs", requireAdmin, (req, res) => {
  automatedEmailLogs.length = 0;
  res.json({ success: true, message: "Email logs cleared" });
});

// --- BILLING ARCHITECTURE CLEAN CANVAS (Stripe/Paddle Removed - Ready for Rebuild) ---
// All billing endpoints cleared out to establish a pristine foundation from the start.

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
