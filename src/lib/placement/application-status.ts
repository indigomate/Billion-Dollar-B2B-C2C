import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from "./types";

const LEGACY_STATUS_MAP: Record<string, ApplicationStatus> = {
  submitted: "applied",
  in_progress: "preparing",
  ready: "preparing",
  interviewing: "interview",
};

export function isApplicationStatus(value: string): value is ApplicationStatus {
  return (APPLICATION_STATUSES as readonly string[]).includes(value);
}

export function normalizeApplicationStatus(value: string | null | undefined): ApplicationStatus {
  const raw = (value || "").trim().toLowerCase();
  if (isApplicationStatus(raw)) return raw;
  return LEGACY_STATUS_MAP[raw] ?? "applied";
}

export function applicationStatusLabel(status: ApplicationStatus): string {
  switch (status) {
    case "saved":
      return "Saved";
    case "preparing":
      return "Preparing";
    case "applied":
      return "Applied";
    case "interview":
      return "Interview";
    case "offer":
      return "Offer";
    case "rejected":
      return "Rejected";
    case "withdrawn":
      return "Withdrawn";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export const APPLICATION_STATUS_OPTIONS: { id: ApplicationStatus; label: string }[] =
  APPLICATION_STATUSES.map((id) => ({ id, label: applicationStatusLabel(id) }));
