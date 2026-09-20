import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyJobListing,
  classifySeekerProfile,
  familiesForIndustryTrack,
  feedFamiliesFor,
  jobFitsSeekerFamilies,
} from "./occupation-families";

describe("occupation families", () => {
  it("maps a software engineer to IT-adjacent roles, not teaching", () => {
    const family = classifySeekerProfile({
      targetRole: "Software Engineer",
      skills: ["javascript", "react"],
    });
    assert.equal(family, "software");
    const allowed = feedFamiliesFor(family);
    assert.ok(allowed.includes("software"));
    assert.ok(allowed.includes("data"));
    assert.equal(allowed.includes("education"), false);

    const frontend = classifyJobListing({ title: "Frontend Engineer", tags: ["react"] });
    const teacher = classifyJobListing({ title: "Primary School Teacher", tags: ["education"] });
    assert.equal(jobFitsSeekerFamilies(frontend, allowed), true);
    assert.equal(jobFitsSeekerFamilies(teacher, allowed), false);
  });

  it("keeps nursing away from software listings", () => {
    const family = classifySeekerProfile({ targetRole: "Registered Nurse" });
    assert.equal(family, "nursing");
    const allowed = feedFamiliesFor(family);
    assert.equal(
      jobFitsSeekerFamilies(classifyJobListing({ title: "Backend Engineer", tags: ["python"] }), allowed),
      false
    );
    assert.equal(jobFitsSeekerFamilies(classifyJobListing({ title: "ICU Nurse" }), allowed), true);
  });

  it("lets industry track from settings win over a mismatched job title", () => {
    const family = classifySeekerProfile({
      targetRole: "Software Engineer",
      industryTrack: "healthcare",
    });
    assert.equal(family, "healthcare");
    const allowed = familiesForIndustryTrack("healthcare");
    assert.equal(
      jobFitsSeekerFamilies(classifyJobListing({ title: "Staff Nurse", tags: ["nhs"] }), allowed),
      true
    );
    assert.equal(
      jobFitsSeekerFamilies(classifyJobListing({ title: "Frontend Engineer", tags: ["react"] }), allowed),
      false
    );
  });

  it("does not treat an empty family list as a pass", () => {
    assert.equal(jobFitsSeekerFamilies("software", []), false);
  });

  it("keeps industry tracks from leaking into other industries", () => {
    const it = familiesForIndustryTrack("it");
    assert.ok(it.includes("software"));
    assert.equal(it.includes("education"), false);
    assert.equal(it.includes("nursing"), false);
    const healthcare = familiesForIndustryTrack("healthcare");
    assert.ok(healthcare.includes("nursing"));
    assert.equal(healthcare.includes("software"), false);
  });

  it("classifies logistics jobs as logistics, not generic ops", () => {
    assert.equal(classifyJobListing({ title: "Logistics Coordinator", tags: ["warehouse"] }), "logistics");
    assert.equal(classifyJobListing({ title: "Mechanical Engineer", tags: ["cad"] }), "engineering");
    const logistics = familiesForIndustryTrack("logistics");
    assert.deepEqual(logistics, ["logistics"]);
    assert.equal(jobFitsSeekerFamilies("ops", logistics), false);
    assert.equal(jobFitsSeekerFamilies("software", familiesForIndustryTrack("engineering")), false);
  });
});
