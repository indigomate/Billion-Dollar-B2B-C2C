import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applicationStatusLabel,
  isApplicationStatus,
  normalizeApplicationStatus,
} from "./application-status";

describe("application status", () => {
  it("maps legacy submitted rows onto applied", () => {
    assert.equal(normalizeApplicationStatus("submitted"), "applied");
    assert.equal(normalizeApplicationStatus("in_progress"), "preparing");
    assert.equal(normalizeApplicationStatus("interview"), "interview");
  });

  it("rejects unknown statuses from the type guard", () => {
    assert.equal(isApplicationStatus("submitted"), false);
    assert.equal(isApplicationStatus("applied"), true);
    assert.equal(isApplicationStatus("saved"), true);
    assert.equal(normalizeApplicationStatus("interviewing"), "interview");
    assert.equal(applicationStatusLabel("saved"), "Saved");
    assert.equal(applicationStatusLabel("offer"), "Offer");
  });
});
