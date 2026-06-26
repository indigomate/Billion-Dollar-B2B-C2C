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
const PORT = 3000;

// Initialize Paddle (Optimized for Europe/Poland as a student)
const paddle = new Paddle(process.env.PADDLE_API_KEY || "dummy_key", {
  environment: (process.env.PADDLE_ENVIRONMENT as Environment) || Environment.sandbox,
});

// --- HEAVY SECURITY MIDDLEWARE ---

if (process.env.NODE_ENV === "production") {
  // Static helmet configuration with specific CSP for Firebase and Vite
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
            "https://*.googleapis.com"
          ],
          connectSrc: [
            "'self'",
            "https://*.googleapis.com",
            "https://*.firebaseio.com",
            "https://*.google-analytics.com",
            "https://*.google.com"
          ],
          imgSrc: ["'self'", "data:", "https://*"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          frameSrc: ["'self'", "https://*.firebaseapp.com"],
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
} else {
  // Relaxed for development
  app.use(cors());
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
