import { CORRIDORS } from "../data/corridors";
import { visaRoutesForDestination } from "../data/countries";
import { PIPELINE_STAGES, type PipelineStage } from "./db-service";

type OnboardingBlob = Record<string, unknown>;

function asRecord(value: unknown): OnboardingBlob {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as OnboardingBlob)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export type CorridorSnapshot = {
  origin: string;
  destination: string;
  visaRoute: string;
  track: string;
  hasCorridor: boolean;
};

export function readCorridorFromOnboarding(onboarding: unknown): CorridorSnapshot {
  const data = asRecord(onboarding);
  const origin =
    text(data.origin_country) ||
    text(data.originCountry) ||
    text(data.origin) ||
    text(data.currentCountry);
  const destination =
    text(data.destination_country) ||
    text(data.destinationCountry) ||
    text(data.destination);
  const track =
    text(data.industry_track) ||
    text(data.track) ||
    text(data.targetRoles) ||
    text(data.roleTitle);

  const matched = CORRIDORS.find(
    (c) =>
      c.origin.toLowerCase() === origin.toLowerCase() &&
      c.destination.toLowerCase() === destination.toLowerCase()
  );

  const visaRoute =
    text(data.visa_route) ||
    text(data.visaRoute) ||
    text(data.visaRouteUsed) ||
    matched?.visaRoute ||
    (destination ? visaRoutesForDestination(destination)[0] : "");

  return {
    origin,
    destination,
    visaRoute,
    track,
    hasCorridor: Boolean(origin && destination),
  };
}

export function asPipelineStage(value: string | null | undefined): PipelineStage {
  if (value && (PIPELINE_STAGES as readonly string[]).includes(value)) {
    return value as PipelineStage;
  }
  return "corridor_match";
}

export function pipelineStageShortLabel(stage: PipelineStage): string {
  switch (stage) {
    case "corridor_match":
      return "Match";
    case "one_on_one_call":
      return "Call";
    case "blueprint_ready":
      return "Blueprint";
    case "application_submitted":
      return "Apply";
    case "interviewing":
      return "Interview";
    case "offer":
      return "Offer";
    case "visa_filed":
      return "Visa";
    case "visa_approved":
      return "Relocate";
    default: {
      const exhaustive: never = stage;
      return exhaustive;
    }
  }
}

export function firstName(fullName: string | null | undefined): string {
  const trimmed = (fullName || "").trim();
  if (!trimmed) return "there";
  return trimmed.split(/\s+/)[0];
}
