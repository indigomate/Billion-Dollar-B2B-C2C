import { PIPELINE_STAGE_LABELS } from "./blueprint-workspace-utils";
import { asPipelineStage, type CorridorSnapshot } from "./corridor-profile";
import type { PipelineStage } from "./db-service";
import { APPLY_TOKEN_COST } from "./job-digest";

export type SeekerNextStep = {
  id:
    | "set_corridor"
    | "browse_blueprints"
    | "check_jobs"
    | "book_mentor"
    | "open_workspace"
    | "update_pipeline"
    | "talk_to_counsel"
    | "upgrade_plan";
  title: string;
  body: string;
  cta: string;
  to: string;
  secondaryCta?: string;
  secondaryTo?: string;
};

export type SeekerNextStepInput = {
  corridor: CorridorSnapshot;
  unlockedCount: number;
  consultationCount: number;
  pipelineStage: string | null;
  savedCount: number;
  jobCount: number;
  workspaceBlueprintId?: string | null;
  spendableTokens?: number | null;
  planId?: string | null;
};

/**
 * One obvious next move for the seeker home. Order matches the HIDI corridor
 * journey: path → copy a hire → talk to an insider → apply → visa counsel.
 */
export function computeSeekerNextStep(input: SeekerNextStepInput): SeekerNextStep {
  const stage = asPipelineStage(input.pipelineStage);
  const workspaceTo = input.workspaceBlueprintId
    ? `/dashboard/library/${input.workspaceBlueprintId}/overview`
    : "/dashboard/library";

  if (!input.corridor.hasCorridor) {
    return {
      id: "set_corridor",
      title: "Set your corridor so HIDI can match you",
      body: "Tell us where you are and where you want to work. Jobs, blueprints, and mentors all filter from this one path.",
      cta: "Open settings",
      to: "/dashboard/settings",
    };
  }

  if (isVisaStage(stage)) {
    return {
      id: "talk_to_counsel",
      title: "Offer in hand — talk to licensed counsel",
      body: "Earners do not file visas. A bar-registered legal partner handles the official application for this corridor.",
      cta: "Request counsel",
      to: "/dashboard/consultations",
      secondaryCta: "View pipeline",
      secondaryTo: "/dashboard/pipeline",
    };
  }

  if (isApplicationStage(stage)) {
    return {
      id: "update_pipeline",
      title: `You're at ${PIPELINE_STAGE_LABELS[stage] || stage}`,
      body: "Keep the tracker honest so your mentor and HIDI know whether to prep interviews, an offer pack, or visa counsel.",
      cta: "Open pipeline",
      to: "/dashboard/pipeline",
      secondaryCta: input.unlockedCount > 0 ? "Open workspace" : undefined,
      secondaryTo: input.unlockedCount > 0 ? workspaceTo : undefined,
    };
  }

  if (
    input.jobCount > 0 &&
    input.planId === "free" &&
    input.spendableTokens != null &&
    input.spendableTokens < APPLY_TOKEN_COST
  ) {
    return {
      id: "upgrade_plan",
      title: "Your free tokens are gone — Starter keeps the loop going",
      body: "The jobs are still there. Starter grants 500 tokens a month so you can keep running reports, tailoring CVs, and applying through HIDI.",
      cta: "See Starter",
      to: "/dashboard/wallet",
      secondaryCta: "Keep browsing jobs",
      secondaryTo: "/dashboard/opportunities",
    };
  }

  if (input.unlockedCount > 0 && input.consultationCount === 0) {
    return {
      id: "book_mentor",
      title: "Book a 1-on-1 with someone who already made this move",
      body: "Your blueprint is unlocked. A 45-minute insider call is how you turn it into a CV, outreach, and interview plan.",
      cta: "Find a mentor",
      to: "/dashboard/consultations",
      secondaryCta: "Open workspace",
      secondaryTo: workspaceTo,
    };
  }

  if (input.unlockedCount > 0) {
    return {
      id: "open_workspace",
      title: "Work the blueprint — CV, tracker, and next deadline",
      body: "Your corridor workspace holds the playbook, documents, and application status in one place.",
      cta: "Continue workspace",
      to: workspaceTo,
      secondaryCta: "See jobs",
      secondaryTo: "/dashboard/opportunities",
    };
  }

  if (input.jobCount > 0 && input.savedCount === 0) {
    return {
      id: "check_jobs",
      title: `Live roles in ${input.corridor.destination}`,
      body: "HIDI matched sponsor-style jobs to your corridor. Pair a listing with a verified CV blueprint before you apply.",
      cta: "Check jobs",
      to: "/dashboard/opportunities",
      secondaryCta: "Browse blueprints",
      secondaryTo: "/dashboard/marketplace",
    };
  }

  return {
    id: "browse_blueprints",
    title: "Start by copying someone who already got hired",
    body: `Unlock a CV blueprint for ${input.corridor.origin} → ${input.corridor.destination}, then book the person who used it.`,
    cta: "Browse blueprints",
    to: "/dashboard/marketplace",
    secondaryCta: "Check jobs",
    secondaryTo: "/dashboard/opportunities",
  };
}

function isApplicationStage(stage: PipelineStage): boolean {
  switch (stage) {
    case "application_submitted":
    case "interviewing":
    case "offer":
      return true;
    case "corridor_match":
    case "one_on_one_call":
    case "blueprint_ready":
    case "visa_filed":
    case "visa_approved":
      return false;
    default: {
      const exhaustive: never = stage;
      return exhaustive;
    }
  }
}

function isVisaStage(stage: PipelineStage): boolean {
  switch (stage) {
    case "visa_filed":
    case "visa_approved":
    case "offer":
      return true;
    case "corridor_match":
    case "one_on_one_call":
    case "blueprint_ready":
    case "application_submitted":
    case "interviewing":
      return false;
    default: {
      const exhaustive: never = stage;
      return exhaustive;
    }
  }
}
