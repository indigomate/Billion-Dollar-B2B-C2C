import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import { Paddle, Environment } from "@paddle/paddle-node-sdk";

dotenv.config();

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

// --- SUBSCRIPTION & GATING API (Paddle Merchant of Record - EU Optimized) ---
app.get("/api/subscription/paddle-config", (req, res) => {
  res.json({
    clientToken: process.env.PADDLE_CLIENT_TOKEN || "test_token",
    environment: process.env.PADDLE_ENVIRONMENT || "sandbox",
  });
});

app.post("/api/subscription/paddle-checkout", async (req, res) => {
  try {
    const { userId, email } = req.body;
    
    // In Paddle v2, for a simple checkout you can often just provide the Price ID 
    // to the frontend, but we can also initialize a transaction server-side.
    // For this simple build, we'll return the Price ID and custom data.
    
    res.json({
      priceId: "pri_01gszme9asbeabc123", // Example Price ID for HIDI Plus
      userId: userId,
      email: email,
      customerName: "HIDI Creator"
    });
  } catch (error) {
    console.error("Paddle Error:", error);
    res.status(500).json({ error: "Failed to initialize Paddle checkout" });
  }
});

// Mock endpoint to simulate successful upgrade locally (using Paddle webhook logic mock)
app.post("/api/subscription/mock-upgrade", (req, res) => {
  res.json({ success: true, newStatus: "plus_subscriber" });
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
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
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
