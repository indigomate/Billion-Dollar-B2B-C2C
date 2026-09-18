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
  assertNotFreePlanBlocked,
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

async function assertAffordable(uid: string, actionId: "job_deep_match" | "tailored_cv" | "job_apply" | "application_package", jobTitle?: string | null) {
  await assertNotFreePlanBlocked(uid, actionId, jobTitle);
  const cost = getActionCost(actionId);
  const budget = await getTokenBudgetForUser(uid);
  if (!splitTokenSpend(cost, budget).affordable) {
    throw new InsufficientTokensError({
      actionId,
      tokenCost: cost,
      spendable: budget.spendable,
      jobTitle,
    });
  }
}

/** Skip the 402 check when this job was already paid — persist may have failed after debit. */
async function assertAffordableUnlessPaid(
  uid: string,
  actionId: "job_deep_match" | "tailored_cv" | "job_apply" | "application_package",
  jobId: string,
  jobTitle?: string | null
) {
  if (await hasPaidForAction(uid, actionId, jobId)) return;
  await assertAffordable(uid, actionId, jobTitle);
}

async function assertAffordableTotal(
  uid: string,
  cost: number,
  actionId: "job_deep_match" | "tailored_cv" | "job_apply" | "application_package",
  jobTitle?: string | null,
  alreadyPaid = false
) {
  if (!alreadyPaid) await assertNotFreePlanBlocked(uid, actionId, jobTitle);
  if (cost <= 0) return;
  const budget = await getTokenBudgetForUser(uid);
  if (!splitTokenSpend(cost, budget).affordable) {
    throw new InsufficientTokensError({
      actionId,
      tokenCost: cost,
      spendable: budget.spendable,
      jobTitle,
    });
  }
}

export async function getSavedReport(uid: string, jobId: string) {
  await requireJob(jobId);
  return findReport(uid, jobId);
}

export async function createDeepReport(uid: string, jobId: string, sourceCv?: ParsedCv | null) {
  const job = await requireJob(jobId);
  const existing = await findReport(uid, jobId);
  if (existing) {
    return { saved: existing, reused: true, tokenCost: getActionCost("job_deep_match") };
  }

  await assertAffordableUnlessPaid(uid, "job_deep_match", job.id);
  const profile = await seekerProfile(uid);
  const report = await generateDeepReport(profile, job, sourceCv);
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
  const [cv, vault, report] = await Promise.all([findCv(uid, jobId), findVault(uid), findReport(uid, jobId)]);
  return { cv, vault, report };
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
  const master = await findMasterCv(uid);
  const useMaster = !sourceText && !existing?.sourceText && cvHasContent(master?.document);
  const text = (sourceText || existing?.sourceText || master?.sourceText || "").trim();
  if (text.length < 40) {
    throw new PlacementError("Upload your CV in the CV studio (or drop it here) before generating a tailored version.");
  }

  const parsed: ParsedCv =
    useMaster && master ? { ...master.document, rawText: text } : parseCvFromText(text.slice(0, 50000));
  const reuseCv = Boolean(existing && shouldReuseSavedCv(existing.sourceText, sourceText));
  const existingReport = await findReport(uid, jobId);
  const reportAlreadyPaid = await hasPaidForAction(uid, "job_deep_match", job.id);
  const cvAlreadyPaid = await hasPaidForAction(uid, "tailored_cv", job.id);
  const needReportTokens = !existingReport && !reportAlreadyPaid;
  const needCvTokens = !reuseCv && !cvAlreadyPaid;
  const tokenCost =
    (needReportTokens ? getActionCost("job_deep_match") : 0) + (needCvTokens ? getActionCost("tailored_cv") : 0);
  await assertAffordableTotal(uid, tokenCost, needCvTokens ? "tailored_cv" : "job_deep_match");

  const reportResult = await createDeepReport(uid, jobId, parsed);

  if (reuseCv && existing) {
    return {
      saved: existing,
      reused: true,
      report: reportResult.saved,
      reportReused: reportResult.reused,
      tokenCost,
    };
  }

  const profile = await seekerProfile(uid);
  const document = await generateTailoredCvDocument({
    profile,
    job,
    parsed,
    report: reportResult.saved.report,
  });

  await debitTokens({
    seekerId: uid,
    actionId: "tailored_cv",
    referenceId: job.id,
    description: `Industry CV · ${job.title}`,
  });
  await upsertVault(uid, parsed.rawText, parsed);
  const saved = await upsertCv({
    seekerId: uid,
    jobId: job.id,
    sourceText: parsed.rawText,
    parsed,
    document,
  });
  return {
    saved,
    reused: false,
    report: reportResult.saved,
    reportReused: reportResult.reused,
    tokenCost: tokenCost || getActionCost("tailored_cv"),
  };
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

  await assertAffordableUnlessPaid(uid, "job_apply", jobId, kit.title);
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

  const existingReport = await findReport(uid, job.id);
  const reportPaid = Boolean(existingReport) || (await hasPaidForAction(uid, "job_deep_match", job.id));
  const packagePaid = await hasPaidForAction(uid, "application_package", job.id);
  await assertAffordableTotal(
    uid,
    (packagePaid ? 0 : getActionCost("application_package")) + (reportPaid ? 0 : getActionCost("job_deep_match")),
    "application_package",
    job.title,
    packagePaid
  );

  const profile = await seekerProfile(uid);
  const master = await findMasterCv(uid);
  const vault = await findVault(uid);
  const sourceText = (master?.sourceText || vault?.sourceText || "").trim();
  const parsedForReport: ParsedCv | null = sourceText.length >= 40
    ? cvHasContent(master?.document) && master
      ? { ...master.document, rawText: sourceText }
      : parseCvFromText(sourceText.slice(0, 50000))
    : null;
  const reportResult = await createDeepReport(uid, job.id, parsedForReport);
  const report: DeepReport = reportResult.saved.report;

  let cv = await findCv(uid, job.id);
  let pendingCv: { sourceText: string; parsed: ParsedCv; document: TailoredCvDocument } | null = null;
  if (!cv) {
    const parsed =
      parsedForReport ||
      (sourceText.length >= 40
        ? parseCvFromText(sourceText.slice(0, 50000))
        : emptyParsedCv(profile.targetRole || job.title));
    if (sourceText.length >= 40) {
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
    reportId: reportResult.saved.id ?? latest?.reportId ?? null,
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
