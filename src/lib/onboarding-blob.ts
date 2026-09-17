import { visaRoutesForDestination } from "../data/countries";
import { normalizeTrack, type TrackId } from "./route";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function skillsList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).map((s) => s.trim()).filter(Boolean);
  if (typeof value === "string") {
    return value.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

/**
 * One shape for seeker corridor data so onboarding, settings, homepage,
 * matching, and jobs all read the same keys.
 */
export function mergeSeekerOnboarding(
  existing: unknown,
  patch: {
    origin_country?: string;
    destination_country?: string;
    industry_track?: TrackId | string;
    target_role?: string;
    skills?: string[] | string;
    visa_route?: string;
    fullName?: string;
    currentRole?: string;
    targetCompany?: string;
    bio?: string;
  }
): Record<string, unknown> {
  const prev = asRecord(existing);
  const origin = String(patch.origin_country ?? prev.origin_country ?? "").trim();
  const destination = String(patch.destination_country ?? prev.destination_country ?? "").trim();
  const track = normalizeTrack(patch.industry_track ?? prev.industry_track ?? prev.track);
  const targetRole = String(
    patch.target_role ?? patch.currentRole ?? prev.target_role ?? prev.currentRole ?? ""
  ).trim();
  const skills = patch.skills !== undefined ? skillsList(patch.skills) : skillsList(prev.skills);
  const visa =
    String(patch.visa_route ?? "").trim() ||
    String(prev.visa_route ?? prev.visaRoute ?? "").trim() ||
    (destination ? visaRoutesForDestination(destination)[0] || "" : "");

  return {
    ...prev,
    ...patch,
    origin_country: origin,
    destination_country: destination,
    industry_track: track || prev.industry_track || "",
    track: track || prev.track || "",
    target_role: targetRole,
    currentRole: targetRole || String(prev.currentRole || ""),
    skills,
    visa_route: visa,
  };
}
