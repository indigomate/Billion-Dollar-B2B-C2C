import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeMarketValueScore,
  resolveJourney,
  resolveJourneyPhase,
  type JourneyFacts,
} from "./career-journey";

const start = new Date("2026-06-01T00:00:00Z");

function facts(partial: Partial<JourneyFacts>): JourneyFacts {
  return {
    now: new Date("2026-06-05T00:00:00Z"),
    startedAt: start,
    mode: "job_search",
    landedAt: null,
    hasCorridor: true,
    unlockedCount: 0,
    consultationCount: 0,
    jobCount: 0,
    applicationCount: 0,
    vaultCount: 0,
    pipelineStage: "corridor_match",
    completedMilestones: [],
    marketValueScore: 0,
    ...partial,
  };
}

describe("computeMarketValueScore", () => {
  it("scores a corridor seeker with matches and a blueprint in the 50–90 band", () => {
    const score = computeMarketValueScore({
      hasCorridor: true,
      skillCount: 4,
      topMatchScore: 70,
      unlockedCount: 1,
      applicationCount: 1,
    });
    assert.ok(score >= 50 && score <= 90, String(score));
  });

  it("stays low without a corridor", () => {
    const score = computeMarketValueScore({
      hasCorridor: false,
      skillCount: 0,
      unlockedCount: 0,
      applicationCount: 0,
    });
    assert.equal(score, 0);
  });
});

describe("resolveJourneyPhase", () => {
  it("starts in Audit & Foundation", () => {
    assert.equal(resolveJourneyPhase(facts({})), "audit");
  });

  it("moves to Execution after month 1 or audit complete", () => {
    assert.equal(
      resolveJourneyPhase(facts({ now: new Date("2026-07-06T00:00:00Z") })),
      "execution"
    );
  });

  it("locks Insurance when the seeker switches to first 90 days", () => {
    assert.equal(
      resolveJourneyPhase(
        facts({
          mode: "first_90_days",
          landedAt: new Date("2026-07-01T00:00:00Z"),
          now: new Date("2026-07-10T00:00:00Z"),
        })
      ),
      "insurance"
    );
  });

  it("uses continuous market intelligence after 90 days if still hunting", () => {
    const resolved = resolveJourney(facts({ now: new Date("2026-09-01T00:00:00Z") }));
    assert.equal(resolved.phase, "insurance");
    assert.equal(resolved.milestones.length, 1);
    assert.equal(resolved.milestones[0].id, "market_refresh");
  });
});

describe("resolveJourney", () => {
  it("recommends landing when pipeline hits offer", () => {
    const resolved = resolveJourney(facts({ pipelineStage: "offer" }));
    assert.equal(resolved.recommendLanded, true);
    assert.equal(resolved.mode, "job_search");
  });

  it("shows 30/60/90 check-ins in first-90-days mode", () => {
    const resolved = resolveJourney(
      facts({
        mode: "first_90_days",
        landedAt: new Date("2026-07-01T00:00:00Z"),
        now: new Date("2026-07-02T00:00:00Z"),
      })
    );
    assert.deepEqual(
      resolved.milestones.map((m) => m.id),
      ["day_30", "day_60", "day_90"]
    );
    assert.equal(resolved.nextMilestone?.id, "day_30");
  });
});
