/** Structured intro brief — not a chat. Earner Accept / Decline only. */

export const INTRO_BRIEF_MIN_CHARS = 40;
export const INTRO_BRIEF_MAX_CHARS = 800;
export const INTRO_GOAL_MAX_CHARS = 200;

export type IntroRequestStatus = "open" | "accepted" | "declined" | "closed";

export function validateIntroRequestInput(opts: {
  goal?: unknown;
  corridor?: unknown;
  brief?: unknown;
}): { ok: true; goal: string; corridor: string | null; brief: string } | { ok: false; error: string } {
  const goal = typeof opts.goal === "string" ? opts.goal.trim() : "";
  const corridor = typeof opts.corridor === "string" ? opts.corridor.trim() : "";
  const brief = typeof opts.brief === "string" ? opts.brief.trim() : "";

  if (goal.length < 3) {
    return { ok: false, error: "Goal is required (what you want help with, in a few words)." };
  }
  if (goal.length > INTRO_GOAL_MAX_CHARS) {
    return { ok: false, error: `Goal must be ${INTRO_GOAL_MAX_CHARS} characters or fewer.` };
  }
  if (brief.length < INTRO_BRIEF_MIN_CHARS) {
    return {
      ok: false,
      error: "Write 2–3 sentences so the earner can accept or decline with context.",
    };
  }
  if (brief.length > INTRO_BRIEF_MAX_CHARS) {
    return { ok: false, error: `Brief must be ${INTRO_BRIEF_MAX_CHARS} characters or fewer.` };
  }

  return {
    ok: true,
    goal,
    corridor: corridor || null,
    brief,
  };
}

export function introStatusAllowsMessaging(status?: string | null): boolean {
  return status === "accepted";
}
