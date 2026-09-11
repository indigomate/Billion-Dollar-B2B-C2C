/**
 * Career journey engine used as Home memory (Vault + first-90-days prompt).
 * Placement pipeline (engagements.pipeline_stage) stays the 8-step corridor
 * tracker shared with earners and legal partners. Do not surface this as a
 * second nav product beside Home.
 */

export const JOURNEY_PHASES = ["audit", "execution", "insurance"] as const;
export type JourneyPhase = (typeof JOURNEY_PHASES)[number];

export const JOURNEY_MODES = ["job_search", "first_90_days"] as const;
export type JourneyMode = (typeof JOURNEY_MODES)[number];

export const VAULT_KINDS = [
  "deep_report",
  "tailored_cv",
  "outreach",
  "application",
  "interview_debrief",
  "mock_interview",
  "recruiter_targeting",
  "portfolio",
  "blueprint_note",
  "check_in",
] as const;
export type VaultKind = (typeof VAULT_KINDS)[number];

export const PHASE_DURATION_DAYS = 30;
export const ROADMAP_DAYS = 90;

export type JourneyMilestoneId =
  | "corridor_set"
  | "score_baseline"
  | "blueprint_or_jobs"
  | "deep_report"
  | "tailored_cv"
  | "apply"
  | "blueprint_unlock"
  | "mentor"
  | "mock_interview"
  | "recruiter_targeting"
  | "pipeline_update"
  | "day_30"
  | "day_60"
  | "day_90"
  | "market_refresh";

export type JourneyMilestone = {
  id: JourneyMilestoneId;
  phase: JourneyPhase;
  title: string;
  body: string;
  done: boolean;
  to?: string;
  tokenAction?: "job_deep_match" | "tailored_cv" | "job_apply" | "mock_interview" | "recruiter_targeting";
};

export type JourneyFacts = {
  now: Date;
  startedAt: Date;
  mode: JourneyMode;
  landedAt: Date | null;
  hasCorridor: boolean;
  unlockedCount: number;
  consultationCount: number;
  jobCount: number;
  applicationCount: number;
  vaultCount: number;
  pipelineStage: string | null;
  completedMilestones: JourneyMilestoneId[];
  marketValueScore: number;
};

export type ResolvedJourney = {
  phase: JourneyPhase;
  mode: JourneyMode;
  day: number;
  week: number;
  phaseLabel: string;
  phaseBody: string;
  recommendLanded: boolean;
  milestones: JourneyMilestone[];
  nextMilestone: JourneyMilestone | null;
};

export function isJourneyPhase(value: string | null | undefined): value is JourneyPhase {
  return JOURNEY_PHASES.includes(value as JourneyPhase);
}

export function isJourneyMode(value: string | null | undefined): value is JourneyMode {
  return JOURNEY_MODES.includes(value as JourneyMode);
}

export function isVaultKind(value: string | null | undefined): value is VaultKind {
  return VAULT_KINDS.includes(value as VaultKind);
}

export function daysBetween(from: Date, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)));
}

export function computeMarketValueScore(input: {
  hasCorridor: boolean;
  skillCount: number;
  topMatchScore?: number;
  unlockedCount: number;
  applicationCount: number;
}): number {
  const corridor = input.hasCorridor ? 20 : 0;
  const skills = Math.min(15, Math.max(0, input.skillCount) * 3);
  const match = Math.round(Math.min(40, Math.max(0, input.topMatchScore ?? 0) * 0.4));
  const blueprint = input.unlockedCount > 0 ? 15 : 0;
  const applies = Math.min(10, Math.max(0, input.applicationCount) * 5);
  return Math.max(0, Math.min(100, corridor + skills + match + blueprint + applies));
}

export function phaseMeta(phase: JourneyPhase): { label: string; body: string } {
  switch (phase) {
    case "audit":
      return {
        label: "Audit & Foundation",
        body: "Month 1: lock the corridor, set a Market Value Score, and generate the first Ideal Career Blueprint.",
      };
    case "execution":
      return {
        label: "Execution & Compounding",
        body: "Month 2: run the 8-step sprint — reports, CVs, applies, mock interviews, and recruiter targeting.",
      };
    case "insurance":
      return {
        label: "Career Insurance & Growth Loop",
        body: "Month 3+: first-90-day success tracking after you land, or ongoing market intelligence if you are still hunting.",
      };
    default: {
      const exhaustive: never = phase;
      return exhaustive;
    }
  }
}

function inferredMilestones(facts: JourneyFacts): Set<JourneyMilestoneId> {
  const done = new Set(facts.completedMilestones);
  if (facts.hasCorridor) done.add("corridor_set");
  if (facts.marketValueScore > 0) done.add("score_baseline");
  if (facts.unlockedCount > 0 || facts.jobCount > 0) done.add("blueprint_or_jobs");
  if (facts.unlockedCount > 0) done.add("blueprint_unlock");
  if (facts.consultationCount > 0) done.add("mentor");
  if (facts.applicationCount > 0) done.add("apply");
  if (facts.pipelineStage === "interviewing" || facts.pipelineStage === "offer") {
    done.add("pipeline_update");
  }
  const day = daysBetween(facts.startedAt, facts.now);
  if (facts.mode === "first_90_days" && facts.landedAt) {
    const sinceLand = daysBetween(facts.landedAt, facts.now);
    if (sinceLand >= 30) done.add("day_30");
    if (sinceLand >= 60) done.add("day_60");
    if (sinceLand >= 90) done.add("day_90");
  } else if (day >= 90) {
    done.add("market_refresh");
  }
  return done;
}

export function resolveJourneyPhase(facts: JourneyFacts): JourneyPhase {
  if (facts.mode === "first_90_days") return "insurance";
  const day = daysBetween(facts.startedAt, facts.now);
  const done = inferredMilestones(facts);
  const auditReady = done.has("corridor_set") && done.has("score_baseline") && done.has("blueprint_or_jobs");
  if (day >= ROADMAP_DAYS) return "insurance";
  if (auditReady || day >= PHASE_DURATION_DAYS) return "execution";
  return "audit";
}

function offerOrVisa(stage: string | null): boolean {
  return stage === "offer" || stage === "visa_filed" || stage === "visa_approved";
}

export function buildMilestones(facts: JourneyFacts, phase: JourneyPhase): JourneyMilestone[] {
  const done = inferredMilestones(facts);
  const all: JourneyMilestone[] = [
    {
      id: "corridor_set",
      phase: "audit",
      title: "Lock your corridor",
      body: "Origin, destination, and visa route so every tool filters to one path.",
      done: done.has("corridor_set"),
      to: "/dashboard/settings",
    },
    {
      id: "score_baseline",
      phase: "audit",
      title: "Set Market Value Score",
      body: "Baseline from corridor fit, stack, live matches, and blueprint unlocks.",
      done: done.has("score_baseline"),
      to: "/dashboard",
    },
    {
      id: "blueprint_or_jobs",
      phase: "audit",
      title: "First Ideal Career Blueprint",
      body: "Open live jobs or unlock a verified hire packet for this corridor.",
      done: done.has("blueprint_or_jobs"),
      to: "/dashboard/marketplace",
    },
    {
      id: "deep_report",
      phase: "execution",
      title: "Deep job report",
      body: "Insights and gaps for one listing.",
      done: done.has("deep_report"),
      to: "/dashboard/opportunities",
      tokenAction: "job_deep_match",
    },
    {
      id: "tailored_cv",
      phase: "execution",
      title: "Tailored CV",
      body: "Rewrite the top third of your CV for a target role.",
      done: done.has("tailored_cv"),
      to: "/dashboard/opportunities",
      tokenAction: "tailored_cv",
    },
    {
      id: "apply",
      phase: "execution",
      title: "Apply via HIDI",
      body: "Track the application in your corridor pipeline.",
      done: done.has("apply"),
      to: "/dashboard/opportunities",
      tokenAction: "job_apply",
    },
    {
      id: "blueprint_unlock",
      phase: "execution",
      title: "Unlock a corridor blueprint",
      body: "Copy a hire who already made this move.",
      done: done.has("blueprint_unlock"),
      to: "/dashboard/marketplace",
    },
    {
      id: "mentor",
      phase: "execution",
      title: "Book an insider session",
      body: "45 minutes with someone already in the destination market.",
      done: done.has("mentor"),
      to: "/dashboard/consultations",
    },
    {
      id: "mock_interview",
      phase: "execution",
      title: "Mock interview debrief",
      body: "Voice/video-style drill with a scored debrief saved to the Career Vault.",
      done: done.has("mock_interview"),
      to: "/dashboard/vault",
      tokenAction: "mock_interview",
    },
    {
      id: "recruiter_targeting",
      phase: "execution",
      title: "Recruiter targeting brief",
      body: "Hyper-custom outreach map for sponsors and in-house talent teams.",
      done: done.has("recruiter_targeting"),
      to: "/dashboard/vault",
      tokenAction: "recruiter_targeting",
    },
    {
      id: "pipeline_update",
      phase: "execution",
      title: "Keep the pipeline honest",
      body: "Interviewing or offer? Update the tracker so HIDI can shift the OS.",
      done: done.has("pipeline_update"),
      to: "/dashboard/pipeline",
    },
    {
      id: "day_30",
      phase: "insurance",
      title: "Day 30 check-in",
      body: "Manager expectations, 30-day artifacts, internal map.",
      done: done.has("day_30"),
      to: "/dashboard",
    },
    {
      id: "day_60",
      phase: "insurance",
      title: "Day 60 check-in",
      body: "Scope, visibility, and promotion signals.",
      done: done.has("day_60"),
      to: "/dashboard",
    },
    {
      id: "day_90",
      phase: "insurance",
      title: "Day 90 review",
      body: "Internal promotion brief or next corridor loop.",
      done: done.has("day_90"),
      to: "/dashboard",
    },
    {
      id: "market_refresh",
      phase: "insurance",
      title: "Market intelligence refresh",
      body: "Still hunting — rescore the corridor and keep the vault compounding.",
      done: done.has("market_refresh"),
      to: "/dashboard/opportunities",
    },
  ];

  if (phase === "insurance" && facts.mode === "first_90_days") {
    return all.filter((m) => m.id === "day_30" || m.id === "day_60" || m.id === "day_90");
  }
  if (phase === "insurance") {
    return all.filter((m) => m.phase === "insurance" && m.id === "market_refresh");
  }
  return all.filter((m) => m.phase === phase);
}

export function resolveJourney(facts: JourneyFacts): ResolvedJourney {
  const phase = resolveJourneyPhase(facts);
  const meta = phaseMeta(phase);
  const day = daysBetween(facts.startedAt, facts.now) + 1;
  const milestones = buildMilestones(facts, phase);
  const nextMilestone = milestones.find((m) => !m.done) ?? null;
  return {
    phase,
    mode: facts.mode,
    day,
    week: Math.min(13, Math.ceil(day / 7)),
    phaseLabel: meta.label,
    phaseBody: meta.body,
    recommendLanded: facts.mode === "job_search" && offerOrVisa(facts.pipelineStage),
    milestones,
    nextMilestone,
  };
}

export function vaultKindLabel(kind: VaultKind): string {
  switch (kind) {
    case "deep_report":
      return "Deep report";
    case "tailored_cv":
      return "Tailored CV";
    case "outreach":
      return "Outreach sequence";
    case "application":
      return "Application";
    case "interview_debrief":
      return "Interview debrief";
    case "mock_interview":
      return "Mock interview";
    case "recruiter_targeting":
      return "Recruiter targeting";
    case "portfolio":
      return "Portfolio";
    case "blueprint_note":
      return "Blueprint note";
    case "check_in":
      return "90-day check-in";
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

export function modeLabel(mode: JourneyMode): string {
  switch (mode) {
    case "job_search":
      return "Job Search Mode";
    case "first_90_days":
      return "First 90-Days Career Growth";
    default: {
      const exhaustive: never = mode;
      return exhaustive;
    }
  }
}
