/** Where a notification takes the user when clicked, by type and role. */

export type NotificationRole = "seeker" | "earner" | "legal_partner";

const EARNER_ROUTES: Record<string, string> = {
  blueprint_sold: "/dashboard/seekers",
  blueprint_approved: "/dashboard/blueprints",
  blueprint_rejected: "/dashboard/blueprints",
  consultation_requested: "/dashboard/queue",
  payout_sent: "/dashboard/payouts",
  payout_approved: "/dashboard/payouts",
};

const SEEKER_ROUTES: Record<string, string> = {
  pipeline_milestone: "/dashboard/pipeline",
  consultation_accepted: "/dashboard/consultations",
  consultation_declined: "/dashboard/consultations",
  earner_guidance: "/dashboard/library",
  route_blueprint_published: "/dashboard/marketplace",
};

export function notificationHref(
  type: string,
  metadata: Record<string, unknown> | null | undefined,
  role: NotificationRole
): string {
  const table = role === "earner" ? EARNER_ROUTES : SEEKER_ROUTES;
  const base = table[type];
  if (base) {
    if (type === "blueprint_sold" && typeof metadata?.blueprint_id === "string" && typeof metadata?.seeker_id === "string") {
      return `/dashboard/seekers/${metadata.seeker_id}/${metadata.blueprint_id}`;
    }
    if (type === "earner_guidance" && typeof metadata?.blueprint_id === "string") {
      return `/dashboard/library/${metadata.blueprint_id}`;
    }
    return base;
  }
  return "/dashboard";
}

/** Short relative time for a list row; falls back to a date after a week. */
export function relativeTime(iso: string, now = Date.now()): string {
  const ms = new Date(iso).getTime();
  if (!Number.isFinite(ms)) return "";
  const diff = Math.max(0, now - ms);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
