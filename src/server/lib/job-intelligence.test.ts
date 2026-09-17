import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { jobOpportunities } from "../../db/schema";
import {
  corridorKeywords,
  jobLocationMatchesFilter,
  locationFilterTerms,
  matchesCorridorKeyword,
  seekerFeedFamilies,
  scoreJobForSeeker,
  profileFromOnboarding,
  type SeekerJobProfile,
} from "./job-intelligence";

type JobRow = typeof jobOpportunities.$inferSelect;

function job(partial: Partial<JobRow> & Pick<JobRow, "title">): JobRow {
  return {
    id: "job-1",
    source: "remotive",
    externalId: "ext-1",
    company: "Acme",
    location: "Worldwide",
    remoteFlag: true,
    applyUrl: "https://example.com",
    description: "Software engineer role",
    tags: ["javascript"],
    postedAt: new Date(),
    createdAt: new Date(),
    occupationFamily: partial.occupationFamily ?? null,
    ...partial,
  };
}

const ugandaToUs: SeekerJobProfile = {
  originCountry: "Uganda",
  destinationCountry: "United States",
  targetRole: "Software Engineer",
  skills: ["javascript", "react"],
  remotePreference: "any",
};

describe("corridor keywords", () => {
  it("maps United States to USA and city aliases, not a bare us substring", () => {
    const keys = corridorKeywords("United States");
    assert.ok(keys.includes("usa"));
    assert.ok(keys.includes("united states"));
    assert.ok(!keys.includes("us"));
  });

  it("does not treat us inside business as a US hit", () => {
    assert.equal(matchesCorridorKeyword("business development", "us"), false);
    assert.equal(matchesCorridorKeyword("USA · Remote", "usa"), true);
    assert.equal(matchesCorridorKeyword("developer in Berlin", "de"), false);
  });
});

describe("location filter terms", () => {
  it("lets a United States corridor match USA listings, not Berlin", () => {
    assert.ok(locationFilterTerms("United States").some((t) => t.toLowerCase() === "usa"));
    assert.equal(jobLocationMatchesFilter("USA", "United States"), true);
    assert.equal(jobLocationMatchesFilter("New York, NY", "United States"), true);
    assert.equal(jobLocationMatchesFilter("Berlin, Germany", "United States"), false);
  });
});

describe("scoreJobForSeeker US corridor", () => {
  it("scores a USA Remotive listing above a generic worldwide one", () => {
    const usa = scoreJobForSeeker(
      ugandaToUs,
      job({ title: "Frontend Engineer", location: "USA", remoteFlag: true, description: "React javascript" })
    );
    const worldwide = scoreJobForSeeker(
      ugandaToUs,
      job({
        title: "Frontend Engineer",
        location: "Worldwide",
        remoteFlag: true,
        description: "React javascript",
      })
    );
    const generic = scoreJobForSeeker(
      ugandaToUs,
      job({
        title: "Account Executive",
        location: "Berlin",
        remoteFlag: false,
        description: "Sales quota",
        tags: ["sales"],
      })
    );

    assert.ok(usa.matchScore > worldwide.matchScore, `${usa.matchScore} vs ${worldwide.matchScore}`);
    assert.ok(worldwide.matchScore > generic.matchScore, `${worldwide.matchScore} vs ${generic.matchScore}`);
    assert.ok(usa.matchScore >= 40, `expected US listing above generic 20% floor, got ${usa.matchScore}`);
  });
});

describe("seeker feed families", () => {
  it("keeps software seekers on IT-adjacent families", () => {
    const families = seekerFeedFamilies(ugandaToUs);
    assert.ok(families.includes("software"));
    assert.equal(families.includes("education"), false);
  });

  it("reads industry_track from the settings blob", () => {
    const profile = profileFromOnboarding({
      origin_country: "Mozambique",
      destination_country: "Sweden",
      industry_track: "healthcare",
      target_role: "Nurse",
    });
    assert.equal(profile.industryTrack, "healthcare");
    const families = seekerFeedFamilies(profile);
    assert.ok(families.includes("healthcare") || families.includes("nursing"));
    assert.equal(families.includes("software"), false);
  });
});
