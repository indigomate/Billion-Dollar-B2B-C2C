import { Router } from "express";
import { authenticateToken, type AuthenticatedRequest } from "../middleware/auth";
import { debitTokens, buildUpgradePayload, InsufficientTokensError } from "../lib/token-spend";
import { getActionCost } from "../lib/token-actions";
import { getProfileById } from "../lib/data-plane";
import { profileFromOnboarding } from "../lib/job-intelligence";
import { readCorridorFromOnboarding } from "../../lib/corridor-profile";
import {
  isJourneyMode,
  type JourneyMilestoneId,
  type JourneyMode,
} from "../../lib/career-journey";
import {
  buildJourneyPayload,
  getOrCreateJourney,
  listVaultArtifacts,
  markMilestone,
  saveVaultArtifact,
  setJourneyMode,
} from "../lib/career-journey-store";

const router = Router();

function uidOf(req: AuthenticatedRequest): string | null {
  return (req.user as { uid?: string; sub?: string } | undefined)?.uid || req.user?.sub || null;
}

router.get("/", authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const payload = await buildJourneyPayload(uid);
    res.json(payload);
  } catch (err: unknown) {
    console.error("[JOURNEY] get failed:", err);
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load journey" });
  }
});

router.get("/vault", authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    await getOrCreateJourney(uid);
    const artifacts = await listVaultArtifacts(uid, 60);
    res.json({ artifacts });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load vault" });
  }
});

router.patch("/", authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const mode = String(req.body?.mode || "");
    if (!isJourneyMode(mode)) {
      return res.status(400).json({ error: "mode must be job_search or first_90_days" });
    }
    await setJourneyMode(uid, mode as JourneyMode, {
      landedRoleTitle: req.body?.landedRoleTitle ? String(req.body.landedRoleTitle).slice(0, 160) : undefined,
      landedCompany: req.body?.landedCompany ? String(req.body.landedCompany).slice(0, 160) : undefined,
    });
    res.json(await buildJourneyPayload(uid));
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to update journey" });
  }
});

router.post("/milestones/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const id = String(req.params.id) as JourneyMilestoneId;
    await markMilestone(uid, id);
    if (id === "day_30" || id === "day_60" || id === "day_90") {
      await saveVaultArtifact({
        seekerId: uid,
        kind: "check_in",
        title: `${id.replace("_", " ")} career check-in`,
        body: String(req.body?.notes || "Check-in recorded in the Career Vault."),
        sourceType: "journey",
        sourceId: id,
      });
    }
    res.json(await buildJourneyPayload(uid));
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to save milestone" });
  }
});

router.post("/actions/mock-interview", authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const profile = await getProfileById(uid);
    const seeker = profileFromOnboarding((profile?.onboardingData as Record<string, unknown>) ?? {});
    const corridor = readCorridorFromOnboarding(profile?.onboardingData);
    const role = String(req.body?.targetRole || seeker.targetRole || "target role");
    const company = String(req.body?.company || "a sponsor employer");

    try {
      await debitTokens({
        seekerId: uid,
        actionId: "mock_interview",
        referenceId: `mock:${uid}:${role}:${company}`.slice(0, 180),
        description: `Mock interview · ${role}`,
      });
    } catch (err: unknown) {
      if (err instanceof InsufficientTokensError) {
        return res.status(402).json(buildUpgradePayload(err.actionId, err.spendable));
      }
      throw err;
    }

    const body = [
      `Mock interview debrief · ${role} at ${company}`,
      corridor.hasCorridor ? `Corridor: ${corridor.origin} → ${corridor.destination}` : "",
      "",
      "Drill (treat as a live voice/video round):",
      `1. Walk me through a project that would transfer to ${corridor.destination || "this market"}.`,
      `2. How would you handle a sponsorship / visa question in the first screen?`,
      `3. Describe a conflict with a stakeholder and the outcome.`,
      `4. What would your 30-60-90 plan look like on this team?`,
      `5. Why this company, not a generic remote listing?`,
      "",
      "Score yourself 1–5 on: signal, specificity, corridor fluency, close.",
      "Save the recording notes here — HIDI keeps this in the Career Vault across phases.",
    ]
      .filter(Boolean)
      .join("\n");

    const artifact = await saveVaultArtifact({
      seekerId: uid,
      kind: "mock_interview",
      title: `Mock interview · ${role}`,
      body,
      sourceType: "journey_action",
      tokenCost: getActionCost("mock_interview"),
    });
    res.json({ artifact, tokenCost: getActionCost("mock_interview") });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Mock interview failed" });
  }
});

router.post("/actions/recruiter-targeting", authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ error: "Unauthorized" });
    const profile = await getProfileById(uid);
    const seeker = profileFromOnboarding((profile?.onboardingData as Record<string, unknown>) ?? {});
    const corridor = readCorridorFromOnboarding(profile?.onboardingData);
    const role = String(req.body?.targetRole || seeker.targetRole || "your target role");

    try {
      await debitTokens({
        seekerId: uid,
        actionId: "recruiter_targeting",
        referenceId: `recruit:${uid}:${role}`.slice(0, 180),
        description: `Recruiter targeting · ${role}`,
      });
    } catch (err: unknown) {
      if (err instanceof InsufficientTokensError) {
        return res.status(402).json(buildUpgradePayload(err.actionId, err.spendable));
      }
      throw err;
    }

    const dest = corridor.destination || "the destination market";
    const body = [
      `Recruiter targeting brief · ${role}`,
      corridor.hasCorridor ? `Corridor: ${corridor.origin} → ${dest}` : "",
      "",
      "Who to target this week:",
      `1. In-house talent at firms that already sponsor ${role} in ${dest}.`,
      "2. Corridor-specialist agencies (not generic volume recruiters).",
      "3. Hiring managers one level above the role — skip the general HR alias.",
      "",
      "Outreach sequence (save replies in the Vault):",
      "Day 0 — 5-line note: corridor + one proof point + ask for 15 minutes.",
      "Day 4 — bump with a tailored CV artifact link from HIDI.",
      "Day 10 — new signal (job live, team post) or close the thread.",
      "",
      "Do not spray 50 identical InMails. Ten hyper-custom conversations beat a blast.",
    ]
      .filter(Boolean)
      .join("\n");

    const artifact = await saveVaultArtifact({
      seekerId: uid,
      kind: "recruiter_targeting",
      title: `Recruiter targeting · ${role}`,
      body,
      sourceType: "journey_action",
      tokenCost: getActionCost("recruiter_targeting"),
    });
    res.json({ artifact, tokenCost: getActionCost("recruiter_targeting") });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Targeting brief failed" });
  }
});

export default router;
