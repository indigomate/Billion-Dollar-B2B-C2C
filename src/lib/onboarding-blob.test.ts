import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeSeekerOnboarding } from "./onboarding-blob";

describe("mergeSeekerOnboarding", () => {
  it("writes industry_track and track together so jobs and the homepage agree", () => {
    const next = mergeSeekerOnboarding(
      { origin_country: "Zimbabwe" },
      {
        origin_country: "Mozambique",
        destination_country: "United Kingdom",
        industry_track: "healthcare",
        target_role: "Registered Nurse",
        skills: "NMC, ICU",
      }
    );
    assert.equal(next.origin_country, "Mozambique");
    assert.equal(next.destination_country, "United Kingdom");
    assert.equal(next.industry_track, "healthcare");
    assert.equal(next.track, "healthcare");
    assert.equal(next.target_role, "Registered Nurse");
    assert.deepEqual(next.skills, ["NMC", "ICU"]);
    assert.ok(String(next.visa_route).length > 0);
  });
});
