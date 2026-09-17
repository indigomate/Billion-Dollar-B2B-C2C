import { Queue, Worker, type Job } from "bullmq";
import { GoogleGenAI } from "@google/genai";
import { withTimeout } from "../../lib/with-timeout";
import { getRedis, redisGetJson, redisSetJson } from "./redis";

const QUEUE_NAME = "hidi-jobs";
const GEMINI_RESULT_TTL_SEC = 3600;
const GEMINI_TIMEOUT_MS = 45_000;
const geminiResultKey = (jobId: string) => `gemini:job:${jobId}`;

export type GeminiJobPayload = {
  type: "gemini_analyze";
  prompt: string;
  userId: string;
};

type JobPayload = GeminiJobPayload;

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
  const response = await withTimeout(
    ai.models.generateContent({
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
    }),
    GEMINI_TIMEOUT_MS,
    "Gemini"
  );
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
    const response = await withTimeout(
      ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt.slice(0, maxChars) }] }],
      }),
      GEMINI_TIMEOUT_MS,
      "Gemini"
    );
    return { text: response.text || "" };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Gemini failed" };
  }
}

async function handleJob(job: Job<JobPayload>) {
  if (job.data.type === "gemini_analyze") {
    await processGemini(job.id!, job.data);
  }
}

export function startJobWorker(): void {
  if (worker) return;
  if (process.env.WORKER_ENABLED === "false") {
    console.log("[QUEUE] WORKER_ENABLED=false — skipping in-process worker");
    return;
  }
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
