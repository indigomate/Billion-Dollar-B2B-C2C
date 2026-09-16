import { CORRIDORS } from "../data/corridors";
import { visaRoutesForDestination } from "../data/countries";
import { PIPELINE_STAGES, type PipelineStage } from "./db-service";
import { earnerProfileRoute, seekerRouteFromOnboarding, trackLabel, type Route } from "./route";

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
  /** Human label of the industry track ("Software & IT"), or the raw text if unknown. */
  track: string;
  /** Canonical track id used for matching, or "". */
  trackId: string;
  route: Route;
  hasCorridor: boolean;
};

/**
 * Seekers store origin/destination directly. Earners store the country they
 * landed in as `currentCountry`, which is their destination, so the role
 * decides how the blob is read.
 */
export function readCorridorFromOnboarding(
  onboarding: unknown,
  role: "seeker" | "earner" | "legal_partner" = "seeker"
): CorridorSnapshot {
  const data = asRecord(onboarding);
  const route = role === "earner" ? earnerProfileRoute(data) : seekerRouteFromOnboarding(data);
  const origin = route.origin;
  const destination = route.destination;
  const rawTrack =
    text(data.industry_track) ||
    text(data.track) ||
    text(data.targetRoles) ||
    text(data.roleTitle);
  const track = trackLabel(route.track) || rawTrack;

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
    trackId: route.track,
    route,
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
