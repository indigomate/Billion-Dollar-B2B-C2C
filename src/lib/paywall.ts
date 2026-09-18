import { SEEKER_PLANS, formatUsdFromCents, type SeekerPlanId } from "../config/pricing";
import pricingTokens from "../pricing_tokens.json";
import { PLAN_PAGE_PATH } from "./plan-tokens";
import { freePlanBlocksAction } from "./referral";

export const JOBS_PAGE_PATH = "/dashboard/opportunities";

export type PaywallActionId =
  | "job_deep_match"
  | "tailored_cv"
  | "application_package"
  | "job_apply"
  | "blueprint_unlock";

export type PaywallReason = "tokens" | "plan";

export type PaywallContext = {
  action: PaywallActionId;
  jobId?: string | null;
  jobTitle?: string | null;
  need?: number;
  have?: number;
  reason?: PaywallReason;
};

export type ParsedPaywall = {
  fromPaywall: boolean;
  action: PaywallActionId | null;
  jobId: string;
  jobTitle: string;
  need: number;
  have: number;
  reason: PaywallReason;
};

export class TokenPaywallError extends Error {
  tokenCost: number;
  unlockUrl: string;
  spendable: number;
  actionId: string;
  jobTitle: string;
  code: "upgrade_required" | "starter_required";

  constructor(data: {
    message?: string;
    tokenCost?: number;
    unlockUrl?: string;
    spendable?: number;
    actionId?: string;
    jobTitle?: string;
    code?: "upgrade_required" | "starter_required";
  }) {
    super(data.message || "This action needs more tokens this period.");
    this.name = "TokenPaywallError";
    this.tokenCost = Number(data.tokenCost || 0);
    this.unlockUrl = data.unlockUrl || PLAN_PAGE_PATH;
    this.spendable = Number(data.spendable || 0);
    this.actionId = String(data.actionId || "");
    this.jobTitle = String(data.jobTitle || "");
    this.code = data.code === "starter_required" ? "starter_required" : "upgrade_required";
  }
}

export function isPaywallActionId(value: string | null | undefined): value is PaywallActionId {
  switch (value) {
    case "job_deep_match":
    case "tailored_cv":
    case "application_package":
    case "job_apply":
    case "blueprint_unlock":
      return true;
    default:
      return false;
  }
}

export function paywallToolLabel(action: PaywallActionId): string {
  switch (action) {
    case "job_deep_match":
      return pricingTokens.token_actions.job_deep_match.label;
    case "tailored_cv":
      return pricingTokens.token_actions.tailored_cv.label;
    case "application_package":
      return pricingTokens.token_actions.application_package.label;
    case "job_apply":
      return "Apply with HIDI";
    case "blueprint_unlock":
      return pricingTokens.token_actions.blueprint_unlock.label;
    default: {
      const _never: never = action;
      return _never;
    }
  }
}

export function paywallActionCost(action: PaywallActionId): number {
  return pricingTokens.token_actions[action].tokens;
}

export function resumePanelForAction(action: PaywallActionId | null): "report" | "cv" | "apply" | null {
  switch (action) {
    case "job_deep_match":
      return "report";
    case "tailored_cv":
      return "cv";
    case "job_apply":
      return "apply";
    case "application_package":
    case "blueprint_unlock":
    case null:
      return null;
    default: {
      const _never: never = action;
      return _never;
    }
  }
}

export function paidToolNeed(opts: {
  action: PaywallActionId;
  hasReport?: boolean;
  hasCv?: boolean;
}): number {
  switch (opts.action) {
    case "job_deep_match":
      return opts.hasReport ? 0 : paywallActionCost("job_deep_match");
    case "tailored_cv":
      if (opts.hasCv) return 0;
      return opts.hasReport
        ? paywallActionCost("tailored_cv")
        : paywallActionCost("job_deep_match") + paywallActionCost("tailored_cv");
    case "application_package":
      return paywallActionCost("application_package");
    case "job_apply":
      return paywallActionCost("job_apply");
    case "blueprint_unlock":
      return paywallActionCost("blueprint_unlock");
    default: {
      const _never: never = opts.action;
      return _never;
    }
  }
}

export function shouldExportPaidTool(opts: {
  action: PaywallActionId;
  planId: SeekerPlanId;
  spendable: number | null;
  unlimited: boolean;
  hasReport?: boolean;
  hasCv?: boolean;
  alreadyTracked?: boolean;
}): boolean {
  if (opts.unlimited) return false;
  if (opts.action === "job_apply" && opts.alreadyTracked) return false;
  const need = paidToolNeed(opts);
  if (need === 0) return false;
  if (freePlanBlocksAction(opts.action) && opts.planId === "free") return true;
  if (opts.spendable === null) return false;
  return opts.spendable < need;
}

export function nextPaidPlanId(planId: SeekerPlanId): "starter" | "pro" | "premium" | null {
  switch (planId) {
    case "free":
      return "starter";
    case "starter":
      return "pro";
    case "pro":
      return "premium";
    case "premium":
      return null;
    default: {
      const _never: never = planId;
      return _never;
    }
  }
}

export function paywallPath(ctx: PaywallContext): string {
  const params = new URLSearchParams();
  params.set("from", "paywall");
  params.set("action", ctx.action);
  if (ctx.jobId) params.set("job", ctx.jobId);
  const title = String(ctx.jobTitle || "").trim();
  if (title) params.set("title", title.slice(0, 160));
  const need = Math.max(0, Number(ctx.need ?? paywallActionCost(ctx.action)));
  const have = Math.max(0, Number(ctx.have ?? 0));
  params.set("need", String(need));
  params.set("have", String(have));
  params.set("reason", ctx.reason === "plan" ? "plan" : "tokens");
  return `${PLAN_PAGE_PATH}?${params.toString()}`;
}

export function parsePaywallSearch(search: string | URLSearchParams): ParsedPaywall {
  const params = typeof search === "string" ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search) : search;
  const actionRaw = params.get("action") || "";
  const reasonRaw = params.get("reason");
  return {
    fromPaywall: params.get("from") === "paywall",
    action: isPaywallActionId(actionRaw) ? actionRaw : null,
    jobId: String(params.get("job") || "").trim(),
    jobTitle: String(params.get("title") || "").trim(),
    need: Math.max(0, Number(params.get("need") || 0)),
    have: Math.max(0, Number(params.get("have") || 0)),
    reason: reasonRaw === "plan" ? "plan" : "tokens",
  };
}

export function jobsResumePath(opts: {
  jobId?: string | null;
  action?: PaywallActionId | null;
  extra?: Record<string, string | undefined>;
}): string {
  const params = new URLSearchParams();
  if (opts.jobId) params.set("job", opts.jobId);
  const panel = resumePanelForAction(opts.action ?? null);
  if (panel) params.set("panel", panel);
  if (opts.extra) {
    for (const [key, value] of Object.entries(opts.extra)) {
      if (value) params.set(key, value);
    }
  }
  const qs = params.toString();
  return qs ? `${JOBS_PAGE_PATH}?${qs}` : JOBS_PAGE_PATH;
}

export function goToUpgrade(navigate: (to: string) => void, ctx: PaywallContext): void {
  navigate(paywallPath(ctx));
}

export function contextFromPaywallError(
  err: TokenPaywallError,
  job: { id: string; title: string },
  fallbackAction: PaywallActionId
): PaywallContext {
  const action = isPaywallActionId(err.actionId) ? err.actionId : fallbackAction;
  return {
    action,
    jobId: job.id,
    jobTitle: err.jobTitle || job.title,
    need: err.tokenCost || paidToolNeed({ action }),
    have: err.spendable,
    reason: err.code === "starter_required" ? "plan" : "tokens",
  };
}

export function tokenShortageCopy(opts: {
  action: PaywallActionId;
  jobTitle?: string | null;
  need: number;
  have: number;
}): string {
  const starter = SEEKER_PLANS.starter;
  const named = String(opts.jobTitle || "").trim();
  const jobBit = named ? `${named}: ` : "";
  return `${jobBit}${paywallToolLabel(opts.action)} needs ${opts.need} tokens. You have ${opts.have}. ${starter.name} is ${formatUsdFromCents(starter.priceCents)} for ${starter.includedTokens.toLocaleString()} tokens.`;
}

export function paywallHeadline(ctx: Pick<ParsedPaywall, "action" | "reason" | "jobTitle">): string {
  const tool = ctx.action ? paywallToolLabel(ctx.action) : "This HIDI job tool";
  if (ctx.reason === "plan") return `${tool} is on Starter`;
  return `Not enough tokens for ${tool}`;
}

export function paywallBody(ctx: ParsedPaywall): string {
  const starter = SEEKER_PLANS.starter;
  const named = ctx.jobTitle ? ` for ${ctx.jobTitle}` : "";
  if (ctx.reason === "plan") {
    return `Apply with HIDI and application packages${named} unlock on ${starter.name}. Open listing stays free.`;
  }
  if (ctx.action) {
    return tokenShortageCopy({
      action: ctx.action,
      jobTitle: ctx.jobTitle,
      need: ctx.need || paywallActionCost(ctx.action),
      have: ctx.have,
    });
  }
  return `You need more tokens to continue${named}. ${starter.name} is ${formatUsdFromCents(starter.priceCents)} for ${starter.includedTokens.toLocaleString()} tokens.`;
}

export function tokenMeterCopy(opts: {
  planId: SeekerPlanId;
  spendable: number;
  included: number;
  unlimited: boolean;
}): { text: string; cta: string } {
  if (opts.unlimited) {
    return {
      text: "Unlimited tokens · QA account. Reports, CVs, and applies are not metered.",
      cta: "See plans",
    };
  }
  const left = opts.spendable;
  const of = `${left.toLocaleString()} of ${opts.included.toLocaleString()} tokens left`;
  const report = paywallActionCost("job_deep_match");
  const cv = paywallActionCost("tailored_cv");
  const starter = SEEKER_PLANS.starter;
  const upgradeCta =
    opts.planId === "free" ? "Upgrade to Starter" : opts.planId === "starter" ? "Upgrade to Pro" : opts.planId === "pro" ? "Upgrade to Premium" : "See plans";

  if (left < report) {
    return {
      text: `${of} this period — not enough for a deep report. ${starter.name} is ${formatUsdFromCents(starter.priceCents)} for ${starter.includedTokens.toLocaleString()} tokens.`,
      cta: upgradeCta,
    };
  }
  if (left < cv) {
    return {
      text: `${of} — enough for a deep report, not a CV.`,
      cta: opts.planId === "free" ? "Upgrade to Starter" : "See plans",
    };
  }
  if (opts.planId === "free") {
    return {
      text: `${of} this month — one deep report and a CV. Apply with HIDI needs Starter.`,
      cta: "Upgrade to Starter",
    };
  }
  return {
    text: `${SEEKER_PLANS[opts.planId].name} · ${of} this period.`,
    cta: "See plans",
  };
}

export function tokenPaywallFromBody(data: Record<string, unknown>, fallback: string): TokenPaywallError {
  const code = data.error === "starter_required" ? "starter_required" : "upgrade_required";
  return new TokenPaywallError({
    message: String(data.message || data.error || fallback),
    tokenCost: Number(data.tokenCost || 0),
    unlockUrl: String(data.unlockUrl || PLAN_PAGE_PATH),
    spendable: Number(data.spendable || 0),
    actionId: typeof data.actionId === "string" ? data.actionId : "",
    jobTitle: typeof data.jobTitle === "string" ? data.jobTitle : "",
    code,
  });
}
