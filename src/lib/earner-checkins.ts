/**
 * Turns a buyer list into a mentoring queue. A seeker "needs a check-in" when
 * they have gone quiet or the earner has gone quiet; the message is a stage-
 * specific nudge the earner can send in one click and edit afterwards.
 */

export const CHECKIN_AFTER_DAYS = 5;
export const STALE_AFTER_DAYS = 14;

export type CheckinUrgency = "now" | "soon" | "fine" | "done";

export type CheckinInput = {
  pipeline_stage: string;
  purchased_at: string | Date | null;
  last_activity: string | Date | null;
  last_guidance_at: string | Date | null;
  guidance_count: number;
  workspace_opened: boolean;
};

const CLOSED_STAGES = new Set(["visa_approved"]);

function toMs(v: string | Date | null | undefined): number | null {
  if (!v) return null;
  const ms = v instanceof Date ? v.getTime() : new Date(v).getTime();
  return Number.isFinite(ms) ? ms : null;
}

export function daysSince(v: string | Date | null | undefined, now = Date.now()): number | null {
  const ms = toMs(v);
  if (ms === null) return null;
  return Math.max(0, Math.floor((now - ms) / 86_400_000));
}

/** Whichever of purchase, seeker activity or earner guidance happened most recently. */
export function lastTouchDays(input: CheckinInput, now = Date.now()): number | null {
  const candidates = [input.purchased_at, input.last_activity, input.last_guidance_at]
    .map((v) => toMs(v))
    .filter((v): v is number => v !== null);
  if (!candidates.length) return null;
  return Math.max(0, Math.floor((now - Math.max(...candidates)) / 86_400_000));
}

export function checkinUrgency(input: CheckinInput, now = Date.now()): CheckinUrgency {
  if (CLOSED_STAGES.has(input.pipeline_stage)) return "done";
  if (input.guidance_count === 0) return "now";
  const idle = lastTouchDays(input, now);
  if (idle === null) return "soon";
  if (idle >= STALE_AFTER_DAYS) return "now";
  if (idle >= CHECKIN_AFTER_DAYS) return "soon";
  return "fine";
}

export function needsCheckin(input: CheckinInput, now = Date.now()): boolean {
  const u = checkinUrgency(input, now);
  return u === "now" || u === "soon";
}

const URGENCY_ORDER: Record<CheckinUrgency, number> = { now: 0, soon: 1, fine: 2, done: 3 };

export function sortByCheckinUrgency<T extends CheckinInput>(rows: T[], now = Date.now()): T[] {
  return [...rows].sort((a, b) => {
    const ua = URGENCY_ORDER[checkinUrgency(a, now)];
    const ub = URGENCY_ORDER[checkinUrgency(b, now)];
    if (ua !== ub) return ua - ub;
    return (lastTouchDays(b, now) ?? 0) - (lastTouchDays(a, now) ?? 0);
  });
}

export function checkinUrgencyLabel(u: CheckinUrgency): { label: string; tone: "red" | "amber" | "emerald" | "gray" } {
  switch (u) {
    case "now":
      return { label: "Check in now", tone: "red" };
    case "soon":
      return { label: "Check in soon", tone: "amber" };
    case "fine":
      return { label: "On track", tone: "emerald" };
    case "done":
      return { label: "Placed", tone: "gray" };
    default: {
      const exhaustive: never = u;
      return exhaustive;
    }
  }
}

/** First-person nudge per stage; `{name}` is the seeker's first name. */
export const STAGE_CHECKIN_TEMPLATES: Record<string, string> = {
  corridor_match:
    "Hi {name}, welcome aboard. Before we dig in: what's your target start date, and do you already hold any work authorisation for this destination? Reply here or in the workspace and I'll map your first two weeks.",
  one_on_one_call:
    "Hi {name}, let's lock in our intro call. Send me two time slots that work this week plus your top three questions about the role, and I'll come prepared with employer-specific pointers.",
  blueprint_ready:
    "Hi {name}, checking in on the blueprint. Have you read it end to end? Your next step is the tailored CV: paste your current draft into the workspace and I'll mark it up against what this employer actually screens for.",
  application_submitted:
    "Hi {name}, how did the submission go? Share the confirmation and the recruiter's name if you have it. If you haven't heard back within a week, I'll give you a follow-up message that has worked for me.",
  interviewing:
    "Hi {name}, interview stage is where the blueprint earns its keep. Tell me the format of your next round (technical, HR, panel) and I'll send the questions I was asked and how I answered them. Want a mock run?",
  offer:
    "Hi {name}, congratulations on the offer. Before you sign, share the headline terms (redacted is fine) and I'll tell you where this employer usually has room to move and what to lock in for the visa.",
  visa_filed:
    "Hi {name}, quick visa-stage check: do you have certified copies of your degree and employment letters ready? Tell me where you are in the process and I'll flag the usual delays before they bite.",
  visa_approved:
    "Hi {name}, visa approved. Let's close this properly: I'll send you my relocation checklist and first-week tips. When you have a moment, a short review of the blueprint helps the next seeker find it.",
};

export function checkinMessage(stage: string, seekerName: string | null | undefined): string {
  const template = STAGE_CHECKIN_TEMPLATES[stage] || STAGE_CHECKIN_TEMPLATES.blueprint_ready;
  const first = (seekerName || "").trim().split(/\s+/)[0] || "there";
  return template.replaceAll("{name}", first);
}
