import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { jobOpportunities } from "../../db/schema";
import {
  corridorKeywords,
  jobFitsSeekerAccount,
  jobFitsSeekerCorridor,
  classifySeekerJobPresence,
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
    assert.equal(jobFitsSeekerCorridor(job({ title: "Nurse", location: "Lincoln" }), "United Kingdom"), true);
    assert.equal(jobFitsSeekerCorridor(job({ title: "Nurse", location: "Cambridge" }), "United Kingdom"), true);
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
  it("keeps software seekers on IT families, not teaching", () => {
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

describe("absolute industry + corridor lane", () => {
  const ukIt: SeekerJobProfile = {
    originCountry: "Nigeria",
    destinationCountry: "United Kingdom",
    industryTrack: "it",
    targetRole: "Software Engineer",
    skills: ["javascript"],
  };

  it("keeps a UK software listing and drops a UK marketing listing", () => {
    const families = seekerFeedFamilies(ukIt);
    const software = job({
      title: "Frontend Engineer",
      location: "London, UK",
      description: "React javascript in the United Kingdom",
      tags: ["react"],
    });
    const marketing = job({
      title: "Senior Product Marketing Manager",
      location: "Cambridge, UK",
      description: "Product marketing in Cambridge, United Kingdom",
      tags: ["marketing"],
    });
    assert.equal(jobFitsSeekerAccount(software, ukIt, families), true);
    assert.equal(jobFitsSeekerAccount(marketing, ukIt, families), false);
  });

  it("drops the same IT role when it is on another corridor", () => {
    const families = seekerFeedFamilies(ukIt);
    const berlin = job({
      title: "Frontend Engineer",
      location: "Berlin, Germany",
      remoteFlag: false,
      description: "React javascript in Berlin",
      tags: ["react"],
    });
    assert.equal(jobFitsSeekerCorridor(berlin, "United Kingdom"), false);
    assert.equal(jobFitsSeekerAccount(berlin, ukIt, families), false);
  });

  it("requires a destination before any listing can pass", () => {
    assert.equal(jobFitsSeekerCorridor(job({ title: "Engineer", location: "London" }), ""), false);
  });

  it("does not open the board when industry is missing", () => {
    const noTrack: SeekerJobProfile = {
      destinationCountry: "United Kingdom",
      industryTrack: "",
      targetRole: "",
    };
    assert.equal(
      jobFitsSeekerAccount(job({ title: "Frontend Engineer", location: "London, UK" }), noTrack, []),
      false
    );
  });

  it("lets Other see corridor jobs of any family", () => {
    const other: SeekerJobProfile = {
      destinationCountry: "United Kingdom",
      industryTrack: "other",
      targetRole: "Coordinator",
    };
    assert.equal(
      jobFitsSeekerAccount(job({ title: "Office Coordinator", location: "Manchester, UK" }), other, []),
      true
    );
    assert.equal(
      jobFitsSeekerAccount(job({ title: "Office Coordinator", location: "Berlin, Germany" }), other, []),
      false
    );
  });

  it("follows a settings industry change from IT to healthcare", () => {
    const afterSettings: SeekerJobProfile = {
      ...ukIt,
      industryTrack: "healthcare",
      targetRole: "Nurse",
    };
    const families = seekerFeedFamilies(afterSettings);
    assert.ok(families.includes("nursing") || families.includes("healthcare"));
    assert.equal(families.includes("software"), false);
    assert.equal(
      jobFitsSeekerAccount(
        job({ title: "Staff Nurse", location: "Lincoln, UK", tags: ["nhs"], remoteFlag: false }),
        afterSettings,
        families
      ),
      true
    );
    assert.equal(
      jobFitsSeekerAccount(
        job({ title: "Frontend Engineer", location: "London, UK", tags: ["react"], remoteFlag: false }),
        afterSettings,
        families
      ),
      false
    );
  });
});

describe("on-site vs open remote vs country-locked remote", () => {
  const ukIt: SeekerJobProfile = {
    originCountry: "Nigeria",
    destinationCountry: "United Kingdom",
    industryTrack: "it",
    targetRole: "Software Engineer",
    skills: ["javascript"],
  };

  it("lets worldwide remote through even when the listing never names the destination", () => {
    const families = seekerFeedFamilies(ukIt);
    const worldwide = job({
      title: "Frontend Engineer",
      location: "Worldwide",
      remoteFlag: true,
      description: "React javascript. Work from anywhere.",
      tags: ["react"],
    });
    assert.equal(classifySeekerJobPresence(worldwide), "open_remote");
    assert.equal(jobFitsSeekerCorridor(worldwide, "United Kingdom"), true);
    assert.equal(jobFitsSeekerAccount(worldwide, ukIt, families), true);
  });

  it("keeps on-site jobs on the destination country", () => {
    const families = seekerFeedFamilies(ukIt);
    const london = job({
      title: "Frontend Engineer",
      location: "London, United Kingdom",
      remoteFlag: false,
      description: "React javascript office role",
      tags: ["react"],
    });
    const berlin = job({
      title: "Frontend Engineer",
      location: "Berlin, Germany",
      remoteFlag: false,
      description: "React javascript office role",
      tags: ["react"],
    });
    assert.equal(classifySeekerJobPresence(london), "onsite");
    assert.equal(jobFitsSeekerAccount(london, ukIt, families), true);
    assert.equal(jobFitsSeekerAccount(berlin, ukIt, families), false);
  });

  it("treats country-locked remote as a destination rule", () => {
    const families = seekerFeedFamilies(ukIt);
    const remoteUk = job({
      title: "Frontend Engineer",
      location: "Remote, United Kingdom",
      remoteFlag: true,
      description: "Must be based in the UK. React javascript.",
      tags: ["react"],
    });
    const remoteUs = job({
      title: "Frontend Engineer",
      location: "Remote, USA",
      remoteFlag: true,
      description: "US only. Must reside in the United States. React javascript.",
      tags: ["react"],
    });
    assert.equal(classifySeekerJobPresence(remoteUk), "country_locked_remote");
    assert.equal(classifySeekerJobPresence(remoteUs), "country_locked_remote");
    assert.equal(jobFitsSeekerAccount(remoteUk, ukIt, families), true);
    assert.equal(jobFitsSeekerAccount(remoteUs, ukIt, families), false);
  });

  it("still requires industry on open remote", () => {
    const families = seekerFeedFamilies(ukIt);
    const marketing = job({
      title: "Senior Product Marketing Manager",
      location: "Worldwide",
      remoteFlag: true,
      description: "Product marketing. Work from anywhere.",
      tags: ["marketing"],
    });
    assert.equal(jobFitsSeekerCorridor(marketing, "United Kingdom"), true);
    assert.equal(jobFitsSeekerAccount(marketing, ukIt, families), false);
  });
});
