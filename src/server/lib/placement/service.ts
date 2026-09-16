import { splitTokenSpend } from "../../../lib/plan-tokens";
import { buildCoverLetter } from "../../../lib/placement/cover-letter";
import { emptyParsedCv } from "../../../lib/placement/defaults";
import { mergeApplicationStatus } from "../../../lib/placement/application-status";
import { usableApplyUrl } from "../../../lib/placement/apply-url";
import { shouldReuseSavedCv } from "../../../lib/placement/cv-reuse";
import type { ApplyKit, ApplicationStatus, DeepReport, ParsedCv, TailoredCvDocument } from "../../../lib/placement/types";
import { getActionCost } from "../token-actions";
import { getProfileById } from "../data-plane";
import { profileFromOnboarding, type SeekerJobProfile } from "../job-intelligence";
import {
  debitTokens,
  getTokenBudgetForUser,
  hasPaidForAction,
  InsufficientTokensError,
} from "../token-spend";
import { findMasterCv } from "../cv/store";
import { mergeCvSkills } from "../cv/service";
import { cvHasContent } from "../../../lib/cv/health";
import { parseCvFromText } from "./cv-parse";
import { generateDeepReport, generateTailoredCvDocument } from "./generate";
import { buildFallbackReport } from "./report-fallback";
import {
  findApplication,
  findCv,
  findJob,
  findReport,
  findVault,
  insertApplicationIfAbsent,
  listApplications,
  updateApplicationStatus,
  upsertApplication,
  upsertCv,
  upsertReport,
  upsertVault,
} from "./store";

export class PlacementError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "PlacementError";
    this.status = status;
  }
}

async function requireJob(jobId: string) {
  const job = await findJob(jobId);
  if (!job) throw new PlacementError("Job not found", 404);
  return job;
}

async function seekerProfile(uid: string): Promise<SeekerJobProfile> {
  const [profile, master] = await Promise.all([getProfileById(uid), findMasterCv(uid)]);
  return mergeCvSkills(profileFromOnboarding((profile?.onboardingData as Record<string, unknown>) ?? {}), master);
}

async function assertAffordable(uid: string, actionId: "job_deep_match" | "tailored_cv" | "job_apply" | "application_package") {
  const cost = getActionCost(actionId);
  const budget = await getTokenBudgetForUser(uid);
  if (!splitTokenSpend(cost, budget).affordable) {
    throw new InsufficientTokensError({
      actionId,
      tokenCost: cost,
      spendable: budget.spendable,
    });
  }
}

/** Skip the 402 check when this job was already paid — persist may have failed after debit. */
async function assertAffordableUnlessPaid(
  uid: string,
  actionId: "job_deep_match" | "tailored_cv" | "job_apply" | "application_package",
  jobId: string
) {
  if (await hasPaidForAction(uid, actionId, jobId)) return;
  await assertAffordable(uid, actionId);
}

export async function getSavedReport(uid: string, jobId: string) {
  await requireJob(jobId);
  return findReport(uid, jobId);
}

export async function createDeepReport(uid: string, jobId: string) {
  const job = await requireJob(jobId);
  const existing = await findReport(uid, jobId);
  if (existing) {
    return { saved: existing, reused: true, tokenCost: getActionCost("job_deep_match") };
  }

  await assertAffordableUnlessPaid(uid, "job_deep_match", job.id);
  const profile = await seekerProfile(uid);
  const report = await generateDeepReport(profile, job);
  await debitTokens({
    seekerId: uid,
    actionId: "job_deep_match",
    referenceId: job.id,
    description: `Deep match report · ${job.title}`,
  });
  const saved = await upsertReport(uid, job.id, report);
  return { saved, reused: false, tokenCost: getActionCost("job_deep_match") };
}

export async function getJobCv(uid: string, jobId: string) {
  await requireJob(jobId);
  const [cv, vault] = await Promise.all([findCv(uid, jobId), findVault(uid)]);
  return { cv, vault };
}

export async function parseJobCv(uid: string, jobId: string, sourceText: string) {
  await requireJob(jobId);
  const text = sourceText.trim();
  if (text.length < 40) {
    throw new PlacementError("Paste or drop a CV with enough text to scan (at least a few lines).");
  }
  const parsed = parseCvFromText(text.slice(0, 50000));
  const vault = await upsertVault(uid, parsed.rawText, parsed);
  return { parsed, vault };
}

export async function generateJobCv(uid: string, jobId: string, sourceText?: string) {
  const job = await requireJob(jobId);
  const existing = await findCv(uid, jobId);
  if (existing && shouldReuseSavedCv(existing.sourceText, sourceText)) {
    return { saved: existing, reused: true, tokenCost: getActionCost("tailored_cv") };
  }

  const master = await findMasterCv(uid);
  const useMaster = !sourceText && !existing?.sourceText && cvHasContent(master?.document);
  const text = (sourceText || existing?.sourceText || master?.sourceText || "").trim();
  if (text.length < 40) {
    throw new PlacementError("Upload your CV in the CV studio (or drop it here) before generating a tailored version.");
  }

  await assertAffordableUnlessPaid(uid, "tailored_cv", job.id);
  const profile = await seekerProfile(uid);
  // Studio edits live in the structured master document, so prefer it over re-parsing text.
  const parsed: ParsedCv = useMaster && master ? { ...master.document, rawText: text } : parseCvFromText(text.slice(0, 50000));
  const savedReport = await findReport(uid, jobId);
  const report: DeepReport = savedReport?.report || buildFallbackReport(profile, job);
  const document = await generateTailoredCvDocument({ profile, job, parsed, report });

  await debitTokens({
    seekerId: uid,
    actionId: "tailored_cv",
    referenceId: job.id,
    description: `Tailored CV · ${job.title}`,
  });
  await upsertVault(uid, parsed.rawText, parsed);
  const saved = await upsertCv({
    seekerId: uid,
    jobId: job.id,
    sourceText: parsed.rawText,
    parsed,
    document,
  });
  return { saved, reused: false, tokenCost: getActionCost("tailored_cv") };
}

export async function saveJobCvEdits(uid: string, jobId: string, document: TailoredCvDocument) {
  await requireJob(jobId);
  const existing = await findCv(uid, jobId);
  if (!existing) {
    throw new PlacementError("Generate a CV before editing it.", 404);
  }
  return upsertCv({
    seekerId: uid,
    jobId,
    sourceText: existing.sourceText,
    parsed: existing.parsed,
    document: { ...existing.document, ...document, generatedBy: existing.document.generatedBy },
  });
}

export async function getApplyKit(uid: string, jobId: string): Promise<ApplyKit> {
  const job = await requireJob(jobId);
  const [report, cv, application] = await Promise.all([
    findReport(uid, jobId),
    findCv(uid, jobId),
    findApplication(uid, jobId),
  ]);
  const applyUrl = usableApplyUrl(job.applyUrl) || "";
  return {
    jobId: job.id,
    title: job.title,
    company: job.company || "Company",
    applyUrl,
    listingAvailable: Boolean(applyUrl),
    report,
    cv,
    application,
    alreadyTracked: Boolean(application),
    tokenCost: getActionCost("job_apply"),
  };
}

export async function confirmApply(uid: string, jobId: string) {
  const kit = await getApplyKit(uid, jobId);
  if (!kit.listingAvailable) {
    throw new PlacementError("This listing has no employer apply URL. Use Open listing when a link is available.");
  }
  if (kit.alreadyTracked && kit.application && kit.application.status !== "saved") {
    return {
      application: kit.application,
      applyUrl: kit.applyUrl,
      reused: true,
      tokenCost: kit.tokenCost,
      message: "Application already tracked in HIDI. Continue on the employer site.",
    };
  }

  await assertAffordableUnlessPaid(uid, "job_apply", jobId);
  await debitTokens({
    seekerId: uid,
    actionId: "job_apply",
    referenceId: jobId,
    description: `Apply via HIDI · ${kit.title}`,
  });
  const latest = await findApplication(uid, jobId);
  const application = await upsertApplication({
    seekerId: uid,
    jobId,
    status: mergeApplicationStatus(latest?.status, "applied"),
    reportId: kit.report?.id ?? latest?.reportId ?? null,
    cvId: kit.cv?.id ?? latest?.cvId ?? null,
    applyUrl: kit.applyUrl,
    coverLetter: latest?.coverLetter,
  });
  return {
    application,
    applyUrl: kit.applyUrl,
    reused: false,
    tokenCost: kit.tokenCost,
    message: "Tracked in HIDI. Complete the form on the employer site with your tailored CV.",
  };
}

export async function saveJobListing(uid: string, jobId: string) {
  const job = await requireJob(jobId);
  const [report, cv] = await Promise.all([findReport(uid, jobId), findCv(uid, jobId)]);
  return insertApplicationIfAbsent({
    seekerId: uid,
    jobId,
    status: "saved",
    reportId: report?.id ?? null,
    cvId: cv?.id ?? null,
    applyUrl: usableApplyUrl(job.applyUrl) || job.applyUrl,
  });
}

export async function createApplicationPackage(uid: string, jobId: string) {
  const job = await requireJob(jobId);
  const existingApp = await findApplication(uid, jobId);
  if (existingApp?.coverLetter) {
    const cv = await findCv(uid, jobId);
    return {
      application: existingApp,
      cv,
      coverLetter: existingApp.coverLetter,
      reused: true,
      tokenCost: getActionCost("application_package"),
    };
  }

  await assertAffordableUnlessPaid(uid, "application_package", job.id);

  const profile = await seekerProfile(uid);
  const savedReport = await findReport(uid, job.id);
  const report: DeepReport = savedReport?.report || buildFallbackReport(profile, job);

  let cv = await findCv(uid, job.id);
  let pendingCv: { sourceText: string; parsed: ParsedCv; document: TailoredCvDocument } | null = null;
  if (!cv) {
    const vault = await findVault(uid);
    const text = (vault?.sourceText || "").trim();
    const parsed = text.length >= 40 ? parseCvFromText(text.slice(0, 50000)) : emptyParsedCv(profile.targetRole || job.title);
    if (text.length >= 40) {
      parsed.skills = parsed.skills.length ? parsed.skills : profile.skills || [];
    } else {
      parsed.skills = profile.skills || [];
      parsed.headline = profile.targetRole || job.title;
    }
    const document = await generateTailoredCvDocument({ profile, job, parsed, report });
    pendingCv = { sourceText: parsed.rawText || parsed.headline, parsed, document };
  }

  const coverLetter = buildCoverLetter({
    profile,
    title: job.title,
    company: job.company || "the company",
    location: job.location,
    insights: report.roleDecoded,
  });

  await debitTokens({
    seekerId: uid,
    actionId: "application_package",
    referenceId: job.id,
    description: `Application package · ${job.title}`,
  });

  if (pendingCv) {
    cv = await upsertCv({
      seekerId: uid,
      jobId: job.id,
      sourceText: pendingCv.sourceText,
      parsed: pendingCv.parsed,
      document: pendingCv.document,
    });
  }
  if (!cv) {
    throw new PlacementError("Could not save the application package", 500);
  }

  const latest = await findApplication(uid, job.id);
  const application = await upsertApplication({
    seekerId: uid,
    jobId: job.id,
    status: mergeApplicationStatus(latest?.status, "saved"),
    reportId: savedReport?.id ?? latest?.reportId ?? null,
    cvId: cv.id,
    applyUrl: latest?.applyUrl || usableApplyUrl(job.applyUrl) || job.applyUrl,
    coverLetter,
  });

  return {
    application,
    cv,
    coverLetter,
    reused: false,
    tokenCost: getActionCost("application_package"),
  };
}

export async function listSeekerApplications(uid: string) {
  return listApplications(uid);
}

export async function changeApplicationStatus(uid: string, applicationId: string, status: ApplicationStatus) {
  const updated = await updateApplicationStatus(uid, applicationId, status);
  if (!updated) throw new PlacementError("Application not found", 404);
  return updated;
}
