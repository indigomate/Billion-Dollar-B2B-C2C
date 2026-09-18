import type { jobOpportunities } from "../../../db/schema";
import type { DeepReport, ParsedCv, TailoredCvDocument } from "../../../lib/placement/types";
import type { SeekerJobProfile } from "../job-intelligence";
import { runGeminiRaw } from "../queue";
import { buildRulesTailoredCv, mergeTailoredCv } from "./cv-fallback";
import { parseLlmJson } from "./parse-llm-json";
import { buildDeepReportPrompt, buildTailoredCvJsonPrompt } from "./prompts";
import { buildFallbackReport, mergeDeepReport } from "./report-fallback";
import { sanitizeDeepReport, sanitizeTailoredCv } from "../../../lib/placement/sanitize-generated";

type JobRow = typeof jobOpportunities.$inferSelect;

export async function generateDeepReport(
  profile: SeekerJobProfile,
  job: JobRow,
  sourceCv?: ParsedCv | null
): Promise<DeepReport> {
  const base = sanitizeDeepReport(buildFallbackReport(profile, job, sourceCv));
  if (!process.env.GEMINI_API_KEY) {
    return base;
  }

  const result = await runGeminiRaw(buildDeepReportPrompt(profile, job, base, sourceCv), 32000);
  if (!result.text) {
    return base;
  }

  try {
    const parsed = parseLlmJson<Partial<DeepReport>>(result.text);
    return sanitizeDeepReport({ ...mergeDeepReport(base, parsed), generatedBy: "gemini" });
  } catch {
    return base;
  }
}

export async function generateTailoredCvDocument(opts: {
  profile: SeekerJobProfile;
  job: JobRow;
  parsed: ParsedCv;
  report: DeepReport;
}): Promise<TailoredCvDocument> {
  const base = sanitizeTailoredCv(
    buildRulesTailoredCv(opts.parsed, opts.report, opts.job.title, opts.job.company || "")
  );
  if (!process.env.GEMINI_API_KEY) {
    return base;
  }

  const result = await runGeminiRaw(
    buildTailoredCvJsonPrompt({
      profile: opts.profile,
      job: opts.job,
      parsed: opts.parsed,
      report: opts.report,
    }),
    36000
  );
  if (!result.text) return base;

  try {
    const parsed = parseLlmJson<Partial<TailoredCvDocument>>(result.text);
    return mergeTailoredCv(base, parsed, opts.parsed, opts.report);
  } catch {
    return base;
  }
}
