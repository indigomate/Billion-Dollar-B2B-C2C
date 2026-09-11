import { EARNER_STAGE_PLAYBOOK, pipelineStageIndex } from "./blueprint-workspace-utils";
import { asPipelineStage } from "./corridor-profile";
import type { PipelineStage } from "./db-service";

/**
 * Shared corridor loop for seeker Home, earner guidance, and legal counsel.
 * Placement pipeline stays the 8-stage tracker — earners coach the hunt,
 * licensed partners take over at offer/visa.
 */
export function isLegalHandoffStage(stage: string | null | undefined): boolean {
  const current = asPipelineStage(stage);
  switch (current) {
    case "offer":
    case "visa_filed":
    case "visa_approved":
      return true;
    case "corridor_match":
    case "one_on_one_call":
    case "blueprint_ready":
    case "application_submitted":
    case "interviewing":
      return false;
    default: {
      const exhaustive: never = current;
      return exhaustive;
    }
  }
}

export const LEGAL_STAGE_PLAYBOOK: Record<
  PipelineStage,
  { title: string; actions: string[] }
> = {
  corridor_match: {
    title: "Eligibility, not a visa file yet",
    actions: [
      "Confirm the seeker is asking about route eligibility, not asking you to file",
      "Send them back to their earner for CV and applications until they have an offer",
    ],
  },
  one_on_one_call: {
    title: "Still in the hunt",
    actions: [
      "Answer authorization questions without starting a visa file",
      "Keep the earner as the coach until an offer lands",
    ],
  },
  blueprint_ready: {
    title: "Still in the hunt",
    actions: [
      "Flag any corridor-specific document they should gather early",
      "Do not file until the pipeline shows an offer",
    ],
  },
  application_submitted: {
    title: "Applications in flight",
    actions: [
      "Confirm the role’s sponsorship path if they ask",
      "Wait for offer before opening a visa matter",
    ],
  },
  interviewing: {
    title: "Interviews — prep the file, do not file yet",
    actions: [
      "Share the document checklist so they are ready if an offer comes",
      "Earners run mocks; you own work-authorization counsel",
    ],
  },
  offer: {
    title: "Offer in hand — start the visa file",
    actions: [
      "Confirm the offer letter, job title, and start date",
      "Map the visa route for this corridor",
      "Send the document checklist so the seeker is not waiting on the earner",
    ],
  },
  visa_filed: {
    title: "Visa filed — keep the timeline honest",
    actions: [
      "Confirm biometrics / decision windows",
      "Tell the seeker and their earner what still blocks travel",
    ],
  },
  visa_approved: {
    title: "Visa approved — close the corridor loop",
    actions: [
      "Confirm entry window and any follow-up filings",
      "Hand relocation tips back to the earner; you stay on compliance",
    ],
  },
};

export type CorridorLoopBuyer = {
  seeker_id: string;
  blueprint_id: string;
  seeker_name: string;
  blueprint_title: string;
  destination_country: string;
  pipeline_stage: string;
  guidance_count: number;
  workspace_opened: boolean;
};

export type CorridorLoopInquiry = {
  id: string;
  seeker_id: string;
  seeker_name?: string | null;
  corridor?: string | null;
  subject?: string | null;
  status: string;
  pipeline_stage?: string | null;
};

export function earnerAttentionScore(buyer: CorridorLoopBuyer): number {
  const stage = asPipelineStage(buyer.pipeline_stage);
  let score = pipelineStageIndex(stage);
  if (buyer.guidance_count === 0) score += 20;
  if (!buyer.workspace_opened) score += 8;
  if (stage === "interviewing") score += 6;
  if (stage === "offer") score += 10;
  if (stage === "visa_filed" || stage === "visa_approved") score -= 8;
  return score;
}

export function pickNextEarnerBuyer(buyers: CorridorLoopBuyer[]): CorridorLoopBuyer | null {
  if (buyers.length === 0) return null;
  return [...buyers].sort((a, b) => earnerAttentionScore(b) - earnerAttentionScore(a))[0];
}

export function sortEarnerBuyersByAttention<T extends CorridorLoopBuyer>(buyers: T[]): T[] {
  return [...buyers].sort((a, b) => earnerAttentionScore(b) - earnerAttentionScore(a));
}

export function earnerNextAction(buyer: CorridorLoopBuyer): { title: string; body: string } {
  const stage = asPipelineStage(buyer.pipeline_stage);
  if (buyer.guidance_count === 0) {
    const first = EARNER_STAGE_PLAYBOOK[stage]?.actions[0];
    return {
      title: `Send first guidance — ${buyer.seeker_name}`,
      body:
        first ||
        "Confirm corridor fit and share two employer-specific tips from the blueprint.",
    };
  }
  if (isLegalHandoffStage(stage)) {
    return {
      title: `Handoff ${buyer.seeker_name} to licensed counsel`,
      body: "Review offer terms if they need you, then send them to a legal partner. Earners do not file visas.",
    };
  }
  const playbook = EARNER_STAGE_PLAYBOOK[stage];
  return {
    title: playbook?.title || "Guide this seeker",
    body: playbook?.actions[0] || "Open the seeker workspace and keep the pipeline honest.",
  };
}

export function legalAttentionScore(inquiry: CorridorLoopInquiry): number {
  const stage = inquiry.pipeline_stage ? asPipelineStage(inquiry.pipeline_stage) : null;
  let score = 0;
  if (inquiry.status === "open") score += 30;
  else if (inquiry.status === "accepted") score += 10;
  if (stage === "offer") score += 20;
  else if (stage === "visa_filed") score += 18;
  else if (stage === "visa_approved") score += 12;
  else if (stage === "interviewing") score += 6;
  return score;
}

export function pickNextLegalInquiry(inquiries: CorridorLoopInquiry[]): CorridorLoopInquiry | null {
  const active = inquiries.filter((i) => i.status === "open" || i.status === "accepted");
  const pool = active.length > 0 ? active : inquiries;
  if (pool.length === 0) return null;
  return [...pool].sort((a, b) => legalAttentionScore(b) - legalAttentionScore(a))[0];
}

export function sortLegalInquiriesByAttention<T extends CorridorLoopInquiry>(inquiries: T[]): T[] {
  return [...inquiries].sort((a, b) => legalAttentionScore(b) - legalAttentionScore(a));
}

export function legalNextAction(inquiry: CorridorLoopInquiry): { title: string; body: string } {
  const stage = asPipelineStage(inquiry.pipeline_stage);
  const playbook = LEGAL_STAGE_PLAYBOOK[stage];
  const who = inquiry.seeker_name || "This seeker";
  return {
    title: `${playbook.title} · ${who}`,
    body: playbook.actions[0],
  };
}

export function corridorLoopLabel(stage: string | null | undefined): string {
  const current = asPipelineStage(stage);
  switch (current) {
    case "corridor_match":
    case "one_on_one_call":
    case "blueprint_ready":
    case "application_submitted":
    case "interviewing":
      return "Earner-led hunt";
    case "offer":
      return "Handoff to counsel";
    case "visa_filed":
    case "visa_approved":
      return "Legal-led visa";
    default: {
      const exhaustive: never = current;
      return exhaustive;
    }
  }
}
