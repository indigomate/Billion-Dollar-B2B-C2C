import { SEEKER_PLANS, formatMonthlyPrice, type SeekerPlanId } from "../config/pricing";
import { publicAppOrigin } from "./hidi-email";
import {
  EDUCATION_DISCLAIMER,
  educationLearnPath,
  kindLabel,
  moduleIsUnlocked,
  type CorridorGuide,
  type EducationModule,
  type EducationSeeker,
} from "./corridor-education";
import { resolveSeekerPlan } from "./subscription-plan";

export type EducationMailSeeker = EducationSeeker & {
  fullName?: string | null;
};

function planIdOf(seeker: EducationMailSeeker): SeekerPlanId {
  return resolveSeekerPlan({ subscriptionPlan: seeker.planId });
}

function firstName(fullName: string | null | undefined): string {
  const part = String(fullName || "").trim().split(/\s+/)[0];
  return part || "there";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function educationCtaHref(module: EducationModule, origin = publicAppOrigin()): string {
  const path = module.ctaPath.startsWith("http") ? module.ctaPath : module.ctaPath;
  const base = origin.replace(/\/$/, "");
  if (path.startsWith("http")) return path;
  return `${base}${path}`;
}

export function educationUpgradeLine(seeker: EducationMailSeeker): string | null {
  const planId = planIdOf(seeker);
  if (planId !== "free") return null;
  const starter = SEEKER_PLANS.starter;
  return `The full ${seeker.destination || "corridor"} library (COS, salary floors, apply loops) is on ${starter.name} (${formatMonthlyPrice(starter.priceCents)}). Open listing stays free.`;
}

export function buildEducationBriefBlock(opts: {
  guide: CorridorGuide;
  module: EducationModule;
  seeker: EducationMailSeeker;
  unlocked: boolean;
}): { kicker: string; headline: string; body: string; ctaLabel: string; ctaPath: string } {
  const procedure = opts.module.procedure ? ` ${opts.module.procedure}` : "";
  const body = opts.unlocked
    ? `${opts.module.body}${procedure ? `\n\n${opts.module.procedure}` : ""}`
    : `${opts.module.teaser}${procedure} ${educationUpgradeLine(opts.seeker) || ""}`.trim();
  return {
    kicker: `${opts.guide.origin} → ${opts.guide.destination} · ${kindLabel(opts.module.kind)}`,
    headline: opts.module.headline,
    body,
    ctaLabel: opts.unlocked ? opts.module.ctaLabel : "Start Starter for the full brief",
    ctaPath: opts.unlocked ? opts.module.ctaPath : "/dashboard/wallet?from=brief",
  };
}

export function educationSubject(guide: CorridorGuide, module: EducationModule): string {
  return module.subject || `${guide.origin} → ${guide.destination} · ${module.headline}`;
}

export function buildEducationEmailText(opts: {
  guide: CorridorGuide;
  module: EducationModule;
  seeker: EducationMailSeeker;
  origin?: string;
  unsubscribeUrl?: string;
}): string {
  const planId = planIdOf(opts.seeker);
  const unlocked = moduleIsUnlocked(planId, opts.module, true);
  const block = buildEducationBriefBlock({
    guide: opts.guide,
    module: opts.module,
    seeker: opts.seeker,
    unlocked,
  });
  const origin = opts.origin || publicAppOrigin();
  const href = educationCtaHref({ ...opts.module, ctaPath: block.ctaPath }, origin);
  const lines = [
    `Hi ${firstName(opts.seeker.fullName)},`,
    "",
    block.kicker,
    block.headline,
    "",
    block.body,
    "",
    `${block.ctaLabel}: ${href}`,
    "",
    EDUCATION_DISCLAIMER,
  ];
  if (opts.unsubscribeUrl) {
    lines.push("", `Stop corridor briefs: ${opts.unsubscribeUrl}`);
  }
  lines.push("", "— HIDI");
  return lines.join("\n");
}

export function buildEducationEmailHtml(opts: {
  guide: CorridorGuide;
  module: EducationModule;
  seeker: EducationMailSeeker;
  origin?: string;
}): string {
  const planId = planIdOf(opts.seeker);
  const unlocked = moduleIsUnlocked(planId, opts.module, true);
  const block = buildEducationBriefBlock({
    guide: opts.guide,
    module: opts.module,
    seeker: opts.seeker,
    unlocked,
  });
  const origin = opts.origin || publicAppOrigin();
  const href = educationCtaHref({ ...opts.module, ctaPath: block.ctaPath }, origin);
  const paragraphs = block.body
    .split(/\n\n/)
    .map((p) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.65;color:#0F2934;">${escapeHtml(p)}</p>`)
    .join("");
  return `<p style="margin:0 0 12px;">Hi ${escapeHtml(firstName(opts.seeker.fullName))},</p>
<div style="font-size:11px;font-weight:700;letter-spacing:0.04em;color:#107A65;text-transform:uppercase;">${escapeHtml(block.kicker)}</div>
<div style="margin:6px 0 12px;font-size:16px;font-weight:700;color:#0F2934;">${escapeHtml(block.headline)}</div>
${paragraphs}
<p style="margin:16px 0 0;">
  <a clicktracking="off" href="${href}" style="display:inline-block;background:#107A65;color:#ffffff;font-weight:700;font-size:12px;text-decoration:none;padding:8px 12px;border-radius:10px;">${escapeHtml(block.ctaLabel)}</a>
</p>
<p style="margin:16px 0 0;font-size:11px;color:#64748b;">Read the full brief in HIDI: ${escapeHtml(educationLearnPath(opts.module.id))}</p>
<p style="margin:12px 0 0;font-size:12px;color:#64748b;">${escapeHtml(EDUCATION_DISCLAIMER)}</p>`;
}

export function buildDigestEducationHtml(opts: {
  guide: CorridorGuide;
  module: EducationModule;
  seeker: EducationMailSeeker;
  origin?: string;
}): string {
  const planId = planIdOf(opts.seeker);
  const unlocked = moduleIsUnlocked(planId, opts.module, true);
  const block = buildEducationBriefBlock({
    guide: opts.guide,
    module: opts.module,
    seeker: opts.seeker,
    unlocked,
  });
  const origin = opts.origin || publicAppOrigin();
  const href = educationCtaHref({ ...opts.module, ctaPath: block.ctaPath }, origin);
  const excerpt = escapeHtml(unlocked ? opts.module.teaser : opts.module.teaser);
  return `<tr><td style="padding:4px 0 16px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #a7f3d0;background:#ecfdf5;border-radius:12px;">
      <tr><td style="padding:14px 16px;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.04em;color:#065f46;text-transform:uppercase;">${escapeHtml(block.kicker)}</div>
        <div style="margin-top:6px;font-size:15px;font-weight:700;color:#0F2934;">${escapeHtml(block.headline)}</div>
        <div style="margin-top:8px;font-size:12px;line-height:1.5;color:#065f46;">${excerpt}</div>
        <div style="margin-top:8px;font-size:12px;line-height:1.5;color:#334155;">${escapeHtml(opts.module.procedure)}</div>
        <div style="margin-top:10px;">
          <a clicktracking="off" href="${href}" style="display:inline-block;background:#107A65;color:#ffffff;font-weight:700;font-size:12px;text-decoration:none;padding:8px 12px;border-radius:10px;">${escapeHtml(block.ctaLabel)}</a>
        </div>
      </td></tr>
    </table>
  </td></tr>`;
}

export function buildDigestEducationText(opts: {
  guide: CorridorGuide;
  module: EducationModule;
  seeker: EducationMailSeeker;
  origin?: string;
}): string {
  const planId = planIdOf(opts.seeker);
  const unlocked = moduleIsUnlocked(planId, opts.module, true);
  const block = buildEducationBriefBlock({
    guide: opts.guide,
    module: opts.module,
    seeker: opts.seeker,
    unlocked,
  });
  const origin = opts.origin || publicAppOrigin();
  const href = educationCtaHref({ ...opts.module, ctaPath: block.ctaPath }, origin);
  return [`Corridor brief · ${block.kicker}`, block.headline, opts.module.teaser, opts.module.procedure, `${block.ctaLabel}: ${href}`]
    .filter(Boolean)
    .join("\n");
}
