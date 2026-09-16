import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyJobListing,
  classifySeekerProfile,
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
});
