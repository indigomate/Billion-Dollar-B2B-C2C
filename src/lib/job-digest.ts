import { SEEKER_PLANS, formatMonthlyPrice } from "../config/pricing";
import { jobCardDescription } from "./job-feed";
import { publicAppOrigin } from "./hidi-email";
import { digestInviteCopy } from "./referral";
import pricingTokens from "../pricing_tokens.json";

/** One corridor email per seeker, not a daily blast. */
export const JOB_DIGEST_INTERVAL_MS = 3 * 24 * 60 * 60 * 1000;
export const JOBS_PER_DIGEST = 3;
/** Below this, the listing is noise and will not convert. */
export const DIGEST_MIN_MATCH_SCORE = 28;
export const APPLY_TOKEN_COST = pricingTokens.token_actions.job_apply.tokens;
export const REPORT_TOKEN_COST = pricingTokens.token_actions.job_deep_match.tokens;

export type DigestJob = {
  id: string;
  title: string;
  company?: string | null;
  location?: string | null;
  remote?: boolean | null;
  matchScore?: number | null;
  description?: string | null;
};

export type DigestSeeker = {
  fullName?: string | null;
  origin?: string | null;
  destination?: string | null;
  targetRole?: string | null;
  planId?: string | null;
  spendableTokens?: number | null;
  inviteJoinUrl?: string | null;
};

export function jobDigestIsDue(lastSentAt: Date | string | null | undefined, now = Date.now()): boolean {
  if (!lastSentAt) return true;
  const at = lastSentAt instanceof Date ? lastSentAt.getTime() : Date.parse(String(lastSentAt));
  if (!Number.isFinite(at)) return true;
  return now - at >= JOB_DIGEST_INTERVAL_MS;
}

export function isDigestEmailAddress(email: string | null | undefined): boolean {
  const value = String(email || "").trim().toLowerCase();
  if (!value || !value.includes("@")) return false;
  if (value.endsWith("@hidijobs.local")) return false;
  if (value.endsWith("@example.com")) return false;
  return true;
}

export function pickDigestJobs<T extends DigestJob>(jobs: T[], alreadySentIds: Iterable<string>, limit = JOBS_PER_DIGEST): T[] {
  const sent = new Set([...alreadySentIds].map(String));
  const picked: T[] = [];
  for (const job of jobs) {
    if (!job.id || sent.has(job.id)) continue;
    if ((job.matchScore ?? 0) < DIGEST_MIN_MATCH_SCORE) continue;
    picked.push(job);
    if (picked.length >= limit) break;
  }
  return picked;
}

export function digestNeedsUpgrade(seeker: Pick<DigestSeeker, "planId" | "spendableTokens">): boolean {
  if (seeker.planId === "free" || !seeker.planId) return true;
  if (seeker.spendableTokens == null) return false;
  return seeker.spendableTokens < APPLY_TOKEN_COST;
}

export function jobDigestPath(jobId: string): string {
  return `/dashboard/opportunities?job=${encodeURIComponent(jobId)}&panel=report&from=digest`;
}

export function jobDigestUrl(jobId: string, origin = publicAppOrigin()): string {
  return `${origin.replace(/\/$/, "")}${jobDigestPath(jobId)}`;
}

export function planFromDigestUrl(origin = publicAppOrigin()): string {
  return `${origin.replace(/\/$/, "")}/dashboard/wallet?from=digest`;
}

export function digestUnsubscribePath(token: string): string {
  return `/api/email/unsubscribe?token=${encodeURIComponent(token)}`;
}

function firstName(fullName: string | null | undefined): string {
  const part = String(fullName || "").trim().split(/\s+/)[0];
  return part || "there";
}

function corridorLabel(seeker: DigestSeeker): string {
  if (seeker.origin && seeker.destination) return `${seeker.origin} → ${seeker.destination}`;
  return seeker.destination || "your corridor";
}

export function digestSubject(jobs: DigestJob[], seeker: DigestSeeker): string {
  const n = jobs.length;
  const corridor = corridorLabel(seeker);
  const top = jobs[0]?.title;
  if (n === 1 && top) return `${top} on your ${corridor} corridor`;
  return `${n} roles on your ${corridor} corridor`;
}

export function digestUpgradeLine(seeker: DigestSeeker, topJob?: DigestJob): string | null {
  if (!digestNeedsUpgrade(seeker)) return null;
  const starter = SEEKER_PLANS.starter;
  const jobBit = topJob?.title ? `${topJob.title} is live on your corridor. ` : "";
  if (seeker.planId === "free" || !seeker.planId) {
    return `${jobBit}Apply with HIDI is on ${starter.name} (${formatMonthlyPrice(starter.priceCents)}, ${starter.includedTokens.toLocaleString()} tokens). Open listing stays free.`;
  }
  return `You have ${Math.max(0, seeker.spendableTokens || 0)} tokens left — not enough for a HIDI apply (${APPLY_TOKEN_COST}). ${starter.name} is ${formatMonthlyPrice(starter.priceCents)} and grants ${starter.includedTokens.toLocaleString()} tokens so you can keep reporting, tailoring CVs, and applying.`;
}

export function buildJobDigestText(opts: {
  jobs: DigestJob[];
  seeker: DigestSeeker;
  origin?: string;
  unsubscribeUrl?: string;
  educationText?: string | null;
}): string {
  const origin = opts.origin || publicAppOrigin();
  const name = firstName(opts.seeker.fullName);
  const corridor = corridorLabel(opts.seeker);
  const lines = [
    `Hi ${name},`,
    "",
    `HIDI pulled live roles on your ${corridor} path. Open a listing, run the ${REPORT_TOKEN_COST}-token match report, then tailor a CV before you apply.`,
    "",
  ];
  for (const job of opts.jobs) {
    const score = job.matchScore != null ? ` · ${job.matchScore}% match` : "";
    const where = job.location || (job.remote ? "Remote" : "Location TBC");
    lines.push(`${job.title} — ${job.company || "Company"} (${where})${score}`);
    lines.push(jobDigestUrl(job.id, origin));
    lines.push("");
  }
  if (opts.educationText) {
    lines.push(opts.educationText);
    lines.push("");
  }
  const upgrade = digestUpgradeLine(opts.seeker, opts.jobs[0]);
  if (upgrade) {
    lines.push(upgrade);
    lines.push(planFromDigestUrl(origin));
    lines.push("");
  }
  if (opts.seeker.inviteJoinUrl) {
    lines.push(digestInviteCopy(opts.seeker.inviteJoinUrl));
    lines.push("");
  }
  lines.push("HIDI does not guarantee interviews, offers, or visas. Use the report to decide if the role is real for you.");
  if (opts.unsubscribeUrl) {
    lines.push("");
    lines.push(`Stop these emails: ${opts.unsubscribeUrl}`);
  }
  lines.push("");
  lines.push("— HIDI");
  return lines.join("\n");
}

export function buildJobDigestHtml(opts: {
  jobs: DigestJob[];
  seeker: DigestSeeker;
  origin?: string;
  educationHtml?: string | null;
}): string {
  const origin = opts.origin || publicAppOrigin();
  const name = firstName(opts.seeker.fullName);
  const corridor = corridorLabel(opts.seeker);
  const roleBit = opts.seeker.targetRole ? ` for ${escapeHtml(opts.seeker.targetRole)}` : "";
  const cards = opts.jobs
    .map((job) => {
      const href = jobDigestUrl(job.id, origin);
      const score = job.matchScore != null ? `${job.matchScore}% match` : "Corridor fit";
      const where = escapeHtml(job.location || (job.remote ? "Remote" : "Location TBC"));
      const excerpt = escapeHtml(jobCardDescription(job.description, 140));
      return `<tr><td style="padding:0 0 12px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:12px;">
          <tr><td style="padding:14px 16px;">
            <div style="font-size:11px;font-weight:700;letter-spacing:0.04em;color:#107A65;text-transform:uppercase;">${escapeHtml(score)}</div>
            <div style="margin-top:6px;font-size:15px;font-weight:700;color:#0F2934;">${escapeHtml(job.title)}</div>
            <div style="margin-top:4px;font-size:13px;color:#475569;">${escapeHtml(job.company || "Company")} · ${where}</div>
            ${excerpt ? `<div style="margin-top:8px;font-size:12px;line-height:1.5;color:#64748b;">${excerpt}</div>` : ""}
            <div style="margin-top:10px;">${digestJobAnchor(href)}</div>
          </td></tr>
        </table>
      </td></tr>`;
    })
    .join("");

  const upgrade = digestUpgradeLine(opts.seeker, opts.jobs[0]);
  const upgradeBlock = upgrade
    ? `<p style="margin:16px 0 0;padding:12px 14px;background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;font-size:13px;line-height:1.55;color:#9a3412;">${escapeHtml(upgrade)}</p>`
    : "";
  const invite = opts.seeker.inviteJoinUrl
    ? `<p style="margin:16px 0 0;padding:12px 14px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;font-size:13px;line-height:1.55;color:#065f46;">${escapeHtml(digestInviteCopy(opts.seeker.inviteJoinUrl).split("\n")[0])} ${hidiDigestInviteAnchor(opts.seeker.inviteJoinUrl)}</p>`
    : "";

  const educationBlock = opts.educationHtml
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${opts.educationHtml}</table>`
    : "";

  return `<p style="margin:0 0 12px;">Hi ${escapeHtml(name)},</p>
<p style="margin:0 0 16px;">Live roles on your <strong>${escapeHtml(corridor)}</strong> path${roleBit}. Open one, run the ${REPORT_TOKEN_COST}-token match report, then tailor a CV before you apply — that loop is how HIDI turns a listing into a paid placement kit.</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0">${cards}</table>
${educationBlock}
${upgradeBlock}
${invite}
<p style="margin:16px 0 0;font-size:12px;color:#64748b;">HIDI does not guarantee interviews, offers, or visas. Use the report to decide if the role is real for you.</p>`;
}

function digestJobAnchor(href: string): string {
  return `<a clicktracking="off" href="${href}" style="display:inline-block;background:#107A65;color:#ffffff;font-weight:700;font-size:12px;text-decoration:none;padding:8px 12px;border-radius:10px;">Open + report (${REPORT_TOKEN_COST} tokens)</a>`;
}

function hidiDigestInviteAnchor(href: string): string {
  return `<a clicktracking="off" href="${href}" style="color:#107A65;font-weight:700;text-decoration:underline;">Send this corridor</a>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
