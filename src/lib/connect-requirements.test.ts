import { test } from "node:test";
import assert from "node:assert/strict";
import { connectStep, describeConnectRequirements } from "./connect-requirements";

test("stripe requirement keys become actions, de-duplicated", () => {
  assert.deepEqual(
    describeConnectRequirements([
      "external_account",
      "individual.verification.document",
      "individual.dob.day",
      "individual.dob.year",
      "tos_acceptance.date",
    ]),
    ["Add a bank account for payouts", "Upload a government ID", "Confirm your date of birth", "Accept Stripe's terms"]
  );
});

test("unknown keys fall back to readable text", () => {
  assert.deepEqual(describeConnectRequirements(["settings.payouts.schedule"]), ["settings payouts schedule"]);
});

test("connect step reflects linked, incomplete and ready states", () => {
  assert.equal(connectStep({ linked: false, payouts_enabled: false, details_submitted: false, requirements: [] }), "not_linked");
  assert.equal(connectStep({ linked: true, payouts_enabled: false, details_submitted: true, requirements: ["external_account"] }), "incomplete");
  assert.equal(connectStep({ linked: true, payouts_enabled: true, details_submitted: true, requirements: ["x"] }), "incomplete");
  assert.equal(connectStep({ linked: true, payouts_enabled: true, details_submitted: true, requirements: [] }), "ready");
});
