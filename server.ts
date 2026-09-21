import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import helmet from "helmet";
import cors from "cors";
import dotenv from "dotenv";

import authRouter from "./src/server/routes/auth";
import hidijobsRouter from "./src/server/routes/hidijobs";
import cvRouter from "./src/server/routes/cv";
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
import { createApiRateLimiter, isReadRequest } from "./src/server/lib/rate-limit";
import adminRouter from "./src/server/routes/admin";
import internalCronRouter from "./src/server/routes/internal-cron";
import { ensureSchemaPatches } from "./src/server/lib/ensure-schema";
import { runMigrations } from "./src/db/migrate";
import seoRouter from "./src/server/routes/seo";
import { resolveSeoForPath, sitemapEntries } from "./src/seo/catalog";
import { buildSitemapXml, injectSeoHtml } from "./src/seo/inject-html";
import { canonicalPath } from "./src/seo/origin";
import { queryClient } from "./src/db/index";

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
  "https://billion-dollar-b2-b-c2-c.vercel.app",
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
    // Lets the CV export download keep its server-chosen filename cross-origin.
    exposedHeaders: ["Content-Disposition"],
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

// Dashboard reads (jobs, wallet, messages polling) burn through a shared
// 150/15 min IP bucket in minutes, then every page shows "failed to load".
// Reads get a generous per-user bucket; writes keep the tight one.
const RATE_WINDOW_MS = 15 * 60 * 1000;
const isHealthCheck = (req: express.Request) => req.path === "/health" || req.path === "/ready";
const apiReadLimiter = createApiRateLimiter({
  windowMs: RATE_WINDOW_MS,
  max: 1500,
  prefix: "rl:hidi:api:read:",
  keyByBearer: true,
  skip: (req) => !isReadRequest(req) || isHealthCheck(req),
  message: { error: "HIDI is busy right now. Please try again in a few minutes." },
});
const apiWriteLimiter = createApiRateLimiter({
  windowMs: RATE_WINDOW_MS,
  max: 300,
  prefix: "rl:hidi:api:write:",
  keyByBearer: true,
  skip: (req) => isReadRequest(req),
  message: { error: "Too many requests. Please wait a few minutes and try again." },
});
app.use("/api/", apiReadLimiter, apiWriteLimiter);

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
      "/api/ready",
      "/api/jobs",
      "/api/gemini/analyze",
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
      "/api/seo/blueprints",
    ],
  });
});

/**
 * Readiness: proves the database answers, not just that the process is up.
 * Point Render's health check here so a booted-but-DB-less instance is not
 * put into rotation. Cached briefly so keep-alive pings do not stampede Neon.
 */
const READY_TTL_MS = 3000;
let readyCache: { ok: boolean; at: number; dbMs: number } | null = null;

app.get("/api/ready", async (_req, res) => {
  const startedAt = Date.now();
  if (readyCache && Date.now() - readyCache.at < READY_TTL_MS) {
    if (readyCache.ok) {
      return res.json({
        status: "ready",
        db: "ok",
        dbMs: readyCache.dbMs,
        cached: true,
        time: new Date().toISOString(),
      });
    }
    return res.status(503).json({
      status: "degraded",
      db: "unreachable",
      cached: true,
      time: new Date().toISOString(),
    });
  }
  try {
    await Promise.race([
      queryClient`select 1`,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("db timeout")), 5000)),
    ]);
    const dbMs = Date.now() - startedAt;
    readyCache = { ok: true, at: Date.now(), dbMs };
    res.json({ status: "ready", db: "ok", dbMs, time: new Date().toISOString() });
  } catch (err) {
    readyCache = { ok: false, at: Date.now(), dbMs: Date.now() - startedAt };
    console.error("[READY] database check failed:", err);
    res.status(503).json({ status: "degraded", db: "unreachable", time: new Date().toISOString() });
  }
});

// Render health checks hit `/` — only claim it when this process is API-only.
if (API_ONLY) {
  app.get("/", (_req, res) => {
    res.json({ status: "ok", service: "hidi-api", time: new Date().toISOString() });
  });
}

app.use("/api/jobs", hidijobsRouter);
app.use("/api/gemini", hidijobsRouter);
app.use("/api/auth", authRouter);
app.use("/api/billing", billingRouter);
app.use("/api/account", accountRouter);
app.use("/api/cv", cvRouter);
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
app.use("/api/seo", seoRouter);

// Unknown API paths answer JSON, never Express's default HTML page.
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[API] Unhandled error:", err);
  if (!res.headersSent) {
    res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/sitemap.xml", (_req, res) => {
  const lastmod = new Date().toISOString().split("T")[0];
  res.header("Content-Type", "application/xml");
  res.send(buildSitemapXml(sitemapEntries(), lastmod));
});

app.get("/robots.txt", (_req, res) => {
  const file = path.join(process.cwd(), "public", "robots.txt");
  res.type("text/plain").send(fs.readFileSync(file, "utf-8"));
});

function requestPathname(url: string): string {
  return canonicalPath(url.split("?")[0] || "/");
}

function isSpaDocumentRequest(url: string): boolean {
  const pathname = requestPathname(url);
  if (pathname.startsWith("/api") || pathname === "/sitemap.xml" || pathname === "/robots.txt") {
    return false;
  }
  if (/^\/google[0-9a-f]+\.html$/i.test(pathname)) {
    return false;
  }
  if (pathname.startsWith("/@") || pathname.startsWith("/node_modules") || pathname.startsWith("/src/")) {
    return false;
  }
  const ext = path.extname(pathname);
  return ext === "" || ext === ".html";
}

function sendInjectedHtml(res: express.Response, html: string, pathname: string) {
  res
    .status(200)
    .set({ "Content-Type": "text/html; charset=utf-8" })
    .send(injectSeoHtml(html, resolveSeoForPath(pathname)));
}

async function startServer() {
  const distPath = path.join(process.cwd(), "dist");
  const isProduction = process.env.NODE_ENV === "production";

  if (API_ONLY) {
    console.log("[HIDI] API_ONLY mode — static SPA not served from this process");
  } else if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          port: PORT + 20000,
        },
      },
      appType: "custom",
    });

    // Stamp unique title/canonical/JSON-LD before Vite can serve the raw index.html shell.
    app.use(async (req, res, next) => {
      if (!isSpaDocumentRequest(req.originalUrl)) {
        return next();
      }
      try {
        const templatePath = path.resolve(process.cwd(), "index.html");
        let template = await fs.promises.readFile(templatePath, "utf-8");
        template = await vite.transformIndexHtml(req.originalUrl, template);
        sendInjectedHtml(res, template, requestPathname(req.originalUrl));
      } catch (e) {
        next(e);
      }
    });

    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distPath, {
        index: false,
        redirect: false,
      })
    );
    app.use((req, res, next) => {
      const pathname = requestPathname(req.originalUrl);
      if (pathname.startsWith("/api")) {
        return res.status(404).json({ error: "API route not found" });
      }
      if (!isSpaDocumentRequest(req.originalUrl)) {
        return next();
      }
      const template = fs.readFileSync(path.join(distPath, "index.html"), "utf-8");
      sendInjectedHtml(res, template, pathname);
    });
  }

  // Bind PORT before schema/DB work so Render health checks succeed and
  // the dashboard is not stuck behind a hung migration.
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[HIDI SECURE CORE] Server running on http://localhost:${PORT} (apiOnly=${API_ONLY})`);
  });

  void finishBoot();
}

async function finishBoot() {
  try {
    await runMigrations();
  } catch (err) {
    console.error("[MIGRATION] continuing without completed migrate:", err);
  }
  try {
    await Promise.race([
      ensureSchemaPatches(),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("schema patches timed out after 20s")), 20_000);
      }),
    ]);
  } catch (err) {
    console.error("[SCHEMA] Failed to apply patches — continuing boot:", err);
  }
  startJobWorker();
}

startServer();
