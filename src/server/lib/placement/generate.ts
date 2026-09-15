import type { jobOpportunities } from "../../../db/schema";
import type { DeepReport, ParsedCv, TailoredCvDocument } from "../../../lib/placement/types";
import type { SeekerJobProfile } from "../job-intelligence";
import { runGeminiRaw } from "../queue";
import { buildRulesTailoredCv, mergeTailoredCv } from "./cv-fallback";
import { parseLlmJson } from "./parse-llm-json";
import { buildDeepReportPrompt, buildTailoredCvJsonPrompt } from "./prompts";
import { buildFallbackReport, mergeDeepReport } from "./report-fallback";

type JobRow = typeof jobOpportunities.$inferSelect;

export async function generateDeepReport(profile: SeekerJobProfile, job: JobRow): Promise<DeepReport> {
  const base = buildFallbackReport(profile, job);
  if (!process.env.GEMINI_API_KEY) {
    return base;
  }

  const result = await runGeminiRaw(buildDeepReportPrompt(profile, job, base));
  if (!result.text) {
    return base;
  }

  try {
    const parsed = parseLlmJson<Partial<DeepReport>>(result.text);
    return { ...mergeDeepReport(base, parsed), generatedBy: "gemini" };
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
  const base = buildRulesTailoredCv(
    opts.parsed,
    opts.report,
    opts.job.title,
    opts.job.company || ""
  );
  if (!process.env.GEMINI_API_KEY) {
    return base;
  }

  const result = await runGeminiRaw(
    buildTailoredCvJsonPrompt({
      profile: opts.profile,
      job: opts.job,
      sourceCv: opts.parsed.rawText || opts.parsed.summary,
      rewriteBrief: opts.report.cvRewriteBrief,
    })
  );
  if (!result.text) return base;

  try {
    const parsed = parseLlmJson<Partial<TailoredCvDocument>>(result.text);
    return mergeTailoredCv(base, parsed, opts.parsed);
  } catch {
    return base;
  }
}
