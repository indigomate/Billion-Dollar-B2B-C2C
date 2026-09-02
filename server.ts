import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import helmet from "helmet";
import cors from "cors";
import dotenv from "dotenv";

import authRouter from "./src/server/routes/auth";
import hidijobsRouter from "./src/server/routes/hidijobs";
import billingRouter from "./src/server/routes/billing";
import accountRouter from "./src/server/routes/account";
import marketplaceRouter from "./src/server/routes/marketplace";
import walletRouter from "./src/server/routes/wallet";
import tokensRouter from "./src/server/routes/tokens";
import payoutsRouter from "./src/server/routes/payouts";
import inquiriesRouter, { verificationRouter } from "./src/server/routes/inquiries";
import chatRouter from "./src/server/routes/chat";
import uploadsRouter from "./src/server/routes/uploads";
import { startJobWorker } from "./src/server/lib/queue";
import { createApiRateLimiter } from "./src/server/lib/rate-limit";
import adminRouter from "./src/server/routes/admin";
import internalCronRouter from "./src/server/routes/internal-cron";
import { ensureSchemaPatches } from "./src/server/lib/ensure-schema";

dotenv.config();

process.on("unhandledRejection", (reason) => {
  console.error("[CRITICAL ALERT] Unhandled Promise Rejection:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("[CRITICAL ALERT] Uncaught Exception caught:", error);
});

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
/** When true, skip Vite/static SPA — API-only process for horizontal scale. */
const API_ONLY = process.env.API_ONLY === "true" || process.env.SERVE_STATIC === "false";

app.set("trust proxy", 1);

const allowedOrigins = [
  process.env.APP_URL,
  process.env.FRONTEND_URL,
  process.env.VITE_APP_URL,
  process.env.STATIC_SITE_URL,
  process.env.VITE_API_URL,
  "https://hidijobs.com",
  "https://www.hidijobs.com",
  "https://hidi-web.onrender.com",
  "https://hidi-api.onrender.com",
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:3000",
].filter(Boolean) as string[];

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/$/, "");
}

const allowedOriginSet = new Set(allowedOrigins.map(normalizeOrigin));

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  if (process.env.NODE_ENV !== "production") return true;
  return allowedOriginSet.has(normalizeOrigin(origin));
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      console.warn("[CORS] Blocked origin:", origin);
      return callback(null, false);
    },
    credentials: true,
  })
);

// Ensure preflight succeeds even when downstream handlers fail early.
app.options(
  "*",
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
  })
);

const globalApiLimiter = createApiRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 150,
  prefix: "rl:hidi:api:",
  message: { error: "Too many requests from this IP, please try again after 15 minutes" },
});
app.use("/api/", globalApiLimiter);

if (process.env.NODE_ENV === "production") {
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
            "https://js.stripe.com",
          ],
          connectSrc: [
            "'self'",
            "https://*.googleapis.com",
            "https://*.firebaseio.com",
            "https://*.google-analytics.com",
            "https://*.google.com",
            "https://*.paddle.com",
            "https://*.paddleapi.com",
            "https://api.stripe.com",
            "https://*.railway.app",
            "https://*.onrender.com",
            "https://hidijobs.com",
            "https://www.hidijobs.com",
          ],
          imgSrc: ["'self'", "data:", "https:"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          frameSrc: ["'self'", "https://*.firebaseapp.com", "https://*.paddle.com", "https://js.stripe.com"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );
}

// Stripe webhooks need the raw body for signature verification (must run before json()).
const stripeWebhookRaw = express.raw({ type: "application/json" });
app.use("/api/billing/stripe-webhook", stripeWebhookRaw);
app.use("/api/billing/stripe", stripeWebhookRaw);
app.use("/api/webhooks/stripe-webhook", stripeWebhookRaw);
app.use("/api/webhooks/stripe", stripeWebhookRaw);

app.use(express.json({ limit: "10mb" }));

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    mode: process.env.NODE_ENV || "development",
    apiOnly: API_ONLY,
    time: new Date().toISOString(),
    routes: [
      "/api/health",
      "/api/jobs",
      "/api/gemini/analyze",
      "/api/waitlist/*",
      "/api/auth/*",
      "/api/billing/*",
      "/api/account/*",
      "/api/marketplace/*",
      "/api/wallet/*",
      "/api/payouts/*",
      "/api/inquiries/*",
      "/api/verification/*",
      "/api/chat/*",
      "/api/email/session-confirmation",
    ],
  });
});

app.use("/api/jobs", hidijobsRouter);
app.use("/api/gemini", hidijobsRouter);
app.use("/api/waitlist", authRouter);
app.use("/api/auth", authRouter);
app.use("/api/billing", billingRouter);
app.use("/api/account", accountRouter);
app.use("/api/marketplace", marketplaceRouter);
app.use("/api/wallet", walletRouter);
app.use("/api/tokens", tokensRouter);
app.use("/api/payouts", payoutsRouter);
app.use("/api/inquiries", inquiriesRouter);
app.use("/api/verification", verificationRouter);
app.use("/api/chat", chatRouter);
app.use("/api/uploads", uploadsRouter);
app.use("/api/internal", internalCronRouter);
app.use("/api/admin", adminRouter);
app.use("/api/email", authRouter);
app.use("/api/webhooks", billingRouter);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[API] Unhandled error:", err);
  if (!res.headersSent) {
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/sitemap.xml", (req, res) => {
  const host = req.headers.host || "hidijobs.com";
  const isSecure = req.secure || req.headers["x-forwarded-proto"] === "https";
  const protocol = isSecure ? "https" : "http";
  const baseUrl = `${protocol}://${host}`;

  const routes = [
    { path: "/", changefreq: "daily", priority: "1.0" },
    { path: "/pricing", changefreq: "weekly", priority: "0.9" },
    { path: "/waitlist", changefreq: "weekly", priority: "0.8" },
    { path: "/for-lawyers", changefreq: "weekly", priority: "0.8" },
    { path: "/login", changefreq: "monthly", priority: "0.5" },
    { path: "/signup", changefreq: "monthly", priority: "0.5" },
  ];

  const urlEntries = routes
    .map(
      (route) => `  <url>
    <loc>${baseUrl}${route.path}</loc>
    <lastmod>${new Date().toISOString().split("T")[0]}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`
    )
    .join("\n");

  res.header("Content-Type", "application/xml");
  res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>`);
});

async function startServer() {
  try {
    await ensureSchemaPatches();
  } catch (err) {
    console.error("[SCHEMA] Failed to apply patches — continuing boot:", err);
  }
  startJobWorker();

  const distPath = path.join(process.cwd(), "dist");
  const isProduction = process.env.NODE_ENV === "production" || fs.existsSync(path.join(distPath, "index.html"));

  if (API_ONLY) {
    console.log("[HIDI] API_ONLY mode — static SPA not served from this process");
  } else if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);

    app.use("*", async (req, res, next) => {
      const url = req.originalUrl;
      if (url.startsWith("/api") || url === "/sitemap.xml") {
        return next();
      }
      try {
        const templatePath = path.resolve(process.cwd(), "index.html");
        let template = await fs.promises.readFile(templatePath, "utf-8");
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).send(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api")) {
        return res.status(404).json({ error: "API route not found" });
      }
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[HIDI SECURE CORE] Server running on http://localhost:${PORT} (apiOnly=${API_ONLY})`);
  });
}

startServer();
