import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeSeekerNextStep } from "./seeker-next-step";
import { readCorridorFromOnboarding, type CorridorSnapshot } from "./corridor-profile";

const corridor: CorridorSnapshot = {
  origin: "Nigeria",
  destination: "United Kingdom",
  visaRoute: "Skilled Worker Visa (ISL)",
  track: "Software & IT",
  trackId: "it",
  route: { origin: "Nigeria", destination: "United Kingdom", track: "it" },
  hasCorridor: true,
};

const base = {
  corridor,
  unlockedCount: 0,
  consultationCount: 0,
  pipelineStage: null as string | null,
  savedCount: 0,
  jobCount: 0,
};

describe("readCorridorFromOnboarding", () => {
  it("reads snake_case onboarding fields used by the wizard", () => {
    const snap = readCorridorFromOnboarding({
      origin_country: "Kenya",
      destination_country: "United Kingdom",
      visa_route: "Health & Care Worker Route",
      industry_track: "Healthcare",
    });
    assert.equal(snap.origin, "Kenya");
    assert.equal(snap.destination, "United Kingdom");
    assert.equal(snap.visaRoute, "Health & Care Worker Route");
    assert.equal(snap.track, "Healthcare & Nursing");
    assert.equal(snap.trackId, "healthcare");
    assert.equal(snap.hasCorridor, true);
  });

  it("falls back to camelCase and corridor catalog visa routes", () => {
    const snap = readCorridorFromOnboarding({
      originCountry: "Nigeria",
      destinationCountry: "United Kingdom",
    });
    assert.equal(snap.hasCorridor, true);
    assert.ok(snap.visaRoute.length > 0);
  });
});

describe("computeSeekerNextStep", () => {
  it("asks a seeker without a corridor to set one first", () => {
    const step = computeSeekerNextStep({
      ...base,
      corridor: { ...corridor, origin: "", destination: "", hasCorridor: false },
    });
    assert.equal(step.id, "set_corridor");
    assert.equal(step.to, "/dashboard/settings");
  });

  it("sends a new seeker to blueprints, not a spending screen", () => {
    const step = computeSeekerNextStep(base);
    assert.equal(step.id, "browse_blueprints");
    assert.equal(step.to, "/dashboard/marketplace");
    assert.equal(step.secondaryTo, "/dashboard/opportunities");
  });

  it("prefers live jobs when the corridor already has listings", () => {
    const step = computeSeekerNextStep({ ...base, jobCount: 12 });
    assert.equal(step.id, "check_jobs");
    assert.equal(step.to, "/dashboard/opportunities");
  });

  it("asks for a mentor after a blueprint is unlocked", () => {
    const step = computeSeekerNextStep({
      ...base,
      unlockedCount: 1,
      workspaceBlueprintId: "bp-1",
    });
    assert.equal(step.id, "book_mentor");
    assert.equal(step.to, "/dashboard/consultations");
    assert.equal(step.secondaryTo, "/dashboard/library/bp-1/overview");
  });

  it("opens the workspace once a mentor is booked", () => {
    const step = computeSeekerNextStep({
      ...base,
      unlockedCount: 1,
      consultationCount: 1,
      workspaceBlueprintId: "bp-1",
    });
    assert.equal(step.id, "open_workspace");
    assert.equal(step.to, "/dashboard/library/bp-1/overview");
  });

  it("points at the pipeline during applications and interviews", () => {
    const step = computeSeekerNextStep({
      ...base,
      unlockedCount: 1,
      consultationCount: 1,
      pipelineStage: "interviewing",
    });
    assert.equal(step.id, "update_pipeline");
    assert.equal(step.to, "/dashboard/pipeline");
  });

  it("routes offer and visa stages to licensed counsel", () => {
    const step = computeSeekerNextStep({
      ...base,
      unlockedCount: 1,
      consultationCount: 0,
      pipelineStage: "offer",
    });
    assert.equal(step.id, "talk_to_counsel");
    assert.equal(step.to, "/dashboard/consultations");
  });

  it("sends a free seeker with jobs but no apply tokens to Starter", () => {
    const step = computeSeekerNextStep({
      ...base,
      jobCount: 8,
      planId: "free",
      spendableTokens: 12,
    });
    assert.equal(step.id, "upgrade_plan");
    assert.equal(step.to, "/dashboard/wallet");
  });
});
