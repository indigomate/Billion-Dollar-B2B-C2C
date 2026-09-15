import { Queue, Worker, type Job } from "bullmq";
import { GoogleGenAI } from "@google/genai";
import { getRedis, redisGetJson, redisSetJson } from "./redis";
import { dispatchTransactionalEmail } from "./email";
import { insertWaitlistEntry } from "./data-plane";

const QUEUE_NAME = "hidi-jobs";
const GEMINI_RESULT_TTL_SEC = 3600;
const geminiResultKey = (jobId: string) => `gemini:job:${jobId}`;

export type WelcomeJobPayload = {
  type: "waitlist_welcome";
  email: string;
  full_name?: string;
  role?: string;
  target_role?: string;
  target_company?: string;
  corridor_id?: string;
  origin_country?: string;
  destination_country?: string;
  visa_category?: string;
  firm_name?: string;
  bar_number?: string;
  jurisdiction?: string;
};

export type GeminiJobPayload = {
  type: "gemini_analyze";
  prompt: string;
  userId: string;
};

type JobPayload = WelcomeJobPayload | GeminiJobPayload;

let queue: Queue<JobPayload> | null = null;
let worker: Worker<JobPayload> | null = null;
const geminiResults = new Map<string, { status: string; text?: string; error?: string }>();

async function persistGeminiResult(
  jobId: string,
  result: { status: string; text?: string; error?: string }
): Promise<void> {
  geminiResults.set(jobId, result);
  await redisSetJson(geminiResultKey(jobId), result, GEMINI_RESULT_TTL_SEC);
}

async function callGemini(prompt: string): Promise<string> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Gemini API key not configured");
  }
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
  const cleanPrompt = prompt.slice(0, 12000);
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `You are an executive job placement advisor for HIDI Marketplace. Analyze the following candidate query strictly adhering to high-value career standards and zero-leak confidentiality:\n\n[USER INPUT]\n${cleanPrompt}`,
          },
        ],
      },
    ],
  });
  return response.text || "No response generated.";
}

function connectionOpts() {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  return { url };
}

export function getJobQueue(): Queue<JobPayload> | null {
  if (queue) return queue;
  const conn = connectionOpts();
  if (!conn) return null;
  queue = new Queue<JobPayload>(QUEUE_NAME, { connection: conn });
  return queue;
}

async function processWelcome(data: WelcomeJobPayload) {
  const sanitizedEmail = data.email.trim().toLowerCase();
  const sanitizedName = (data.full_name || "Valued Member").trim();
  const userRole = data.role || "seeker";
  const userTargetRole = data.target_role || "General Intake";
  const userTargetCompany = data.target_company || "Elite Companies";

  await insertWaitlistEntry({
    email: sanitizedEmail,
    fullName: sanitizedName,
    role: userRole,
    targetRole: userTargetRole,
    targetCompany: userTargetCompany,
    corridorId: data.corridor_id,
    originCountry: data.origin_country,
    destinationCountry: data.destination_country,
    visaCategory: data.visa_category,
    firmName: data.firm_name,
    barNumber: data.bar_number,
    jurisdiction: data.jurisdiction,
  });

  let subject = `Welcome to HIDI, ${sanitizedName}! Your Priority Queue Spot is Verified`;
  let body = "";

  if (process.env.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });
      const prompt = `Write a professional, warm, and highly engaging welcome email for a user joining the waitlist for HIDI (The Insider Job Intake Blueprint Marketplace).
Name: ${sanitizedName}
Role type: ${userRole === "seeker" ? "Job Placement Seeker" : userRole === "legal_partner" ? "Licensed Immigration Lawyer" : "Industry Expert / Mentor (Earner)"}
Target Role/Title: ${userTargetRole}
Target/Current Company: ${userTargetCompany}

In corporate/expert style, outline how HIDI enables users to copy placement blueprints and secure mentorship safely without employment leakage. Include 2-3 specific custom tips or words of encouragement for someone targeting the "${userTargetRole}" role at "${userTargetCompany}". Keep the tone premium, respectful, and encouraging. Respond with ONLY the email body in clear text paragraphs (no html tags, markdown headers or standard sign-offs; just the main email content).`;
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });
      body = response.text || "";
    } catch (err) {
      console.warn("[QUEUE] Gemini welcome email failed, using template:", err);
    }
  }

  if (!body) {
    body = `Dear ${sanitizedName},

Thank you for claiming your priority spot on the HIDI Waitlist! We are excited to welcome you.

Your path focuses on ${userTargetRole} at ${userTargetCompany}. We will notify you when cohort slots open.

Sincerely,
The HIDI Executive Team`;
  }

  await dispatchTransactionalEmail({
    to: sanitizedEmail,
    subject,
    body,
    fullName: sanitizedName,
    type: "waitlist_welcome",
  });
}

async function processGemini(jobId: string, data: GeminiJobPayload) {
  await persistGeminiResult(jobId, { status: "processing" });
  try {
    const text = await callGemini(data.prompt);
    await persistGeminiResult(jobId, { status: "done", text });
  } catch (err: any) {
    await persistGeminiResult(jobId, {
      status: "failed",
      error: err?.message || "Gemini failed",
    });
  }
}

/** Run Gemini synchronously — used by blueprint AI routes that must return in-request. */
export async function runGeminiSync(
  payload: GeminiJobPayload
): Promise<{ text?: string; error?: string }> {
  try {
    const text = await callGemini(payload.prompt);
    return { text };
  } catch (err: any) {
    return { error: err?.message || "Gemini failed" };
  }
}

/** Structured placement prompts — no advisor wrapper, larger context window. */
export async function runGeminiRaw(
  prompt: string,
  maxChars = 24000
): Promise<{ text?: string; error?: string }> {
  if (!process.env.GEMINI_API_KEY) {
    return { error: "Gemini API key not configured" };
  }
  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt.slice(0, maxChars) }] }],
    });
    return { text: response.text || "" };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Gemini failed" };
  }
}

async function handleJob(job: Job<JobPayload>) {
  if (job.data.type === "waitlist_welcome") {
    await processWelcome(job.data);
    return;
  }
  if (job.data.type === "gemini_analyze") {
    await processGemini(job.id!, job.data);
  }
}

export function startJobWorker(): void {
  if (worker) return;
  const conn = connectionOpts();
  if (!conn) {
    console.log("[QUEUE] REDIS_URL not set — jobs will run inline");
    return;
  }
  worker = new Worker<JobPayload>(QUEUE_NAME, handleJob, { connection: conn, concurrency: 2 });
  worker.on("failed", (job, err) => {
    console.error(`[QUEUE] job ${job?.id} failed:`, err?.message || err);
  });
  console.log("[QUEUE] BullMQ worker started");
}

export async function enqueueWelcome(payload: WelcomeJobPayload): Promise<"queued" | "inline"> {
  const q = getJobQueue();
  if (q) {
    await q.add("waitlist_welcome", payload, {
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    });
    return "queued";
  }
  await processWelcome(payload);
  return "inline";
}

export async function enqueueOrRunGemini(
  payload: GeminiJobPayload
): Promise<{ mode: "queued" | "inline"; jobId?: string; text?: string }> {
  const q = getJobQueue();
  if (q) {
    const job = await q.add("gemini_analyze", payload, {
      attempts: 2,
      removeOnComplete: 500,
      removeOnFail: 1000,
    });
    await persistGeminiResult(job.id!, { status: "queued" });
    return { mode: "queued", jobId: job.id };
  }
  const inlineId = `inline_${Date.now()}`;
  await processGemini(inlineId, payload);
  const result = geminiResults.get(inlineId);
  return { mode: "inline", jobId: inlineId, text: result?.text };
}

export async function getGeminiJobResult(jobId: string) {
  const mem = geminiResults.get(jobId);
  if (mem) return mem;
  return redisGetJson<{ status: string; text?: string; error?: string }>(geminiResultKey(jobId));
}

/** Poll until a queued Gemini job finishes (used by async gemini routes). */
export async function waitForGeminiResult(
  jobId: string,
  maxWaitMs = 45000
): Promise<{ status: string; text?: string; error?: string } | null> {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    const result = await getGeminiJobResult(jobId);
    if (result?.status === "done" || result?.status === "failed") {
      return result;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return getGeminiJobResult(jobId);
}

// Touch Redis so tree-shaking keeps the module side effects clear
void getRedis;
