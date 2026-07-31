import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";

import authRouter from "./src/server/routes/auth";
import hidijobsRouter from "./src/server/routes/hidijobs";
import billingRouter from "./src/server/routes/billing";

dotenv.config();

// Process safety error traps to prevent process crashes in production
process.on("unhandledRejection", (reason, promise) => {
  console.error("[CRITICAL ALERT] Unhandled Promise Rejection:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("[CRITICAL ALERT] Uncaught Exception caught:", error);
});

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// Enable CORS globally so frontend can communicate with backend across domains
app.use(cors());

// --- HEAVY SECURITY MIDDLEWARE & RATE LIMITING ---

// Universal rate limiting to protect all public API endpoints against DDoS/Brute force
const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 150, // Limit each IP to 150 requests per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests from this IP, please try again after 15 minutes" },
});
app.use("/api/", globalApiLimiter);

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
}

app.use(express.json({ limit: "10kb" })); // Limit body size to prevent DoS

// --- ROUTE MODULE MOUNTING ---

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", mode: process.env.NODE_ENV });
});

// Modular Routes
app.use("/api/jobs", hidijobsRouter);
app.use("/api/gemini", hidijobsRouter);
app.use("/api/waitlist", authRouter);
app.use("/api/auth", authRouter);
app.use("/api/billing", billingRouter);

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
