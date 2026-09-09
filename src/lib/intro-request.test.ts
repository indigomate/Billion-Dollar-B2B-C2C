import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { introStatusAllowsMessaging, validateIntroRequestInput } from "./intro-request";

describe("intro request validation", () => {
  it("requires a goal and a short brief, not a chat", () => {
    const short = validateIntroRequestInput({ goal: "Visa", brief: "Hi" });
    assert.equal(short.ok, false);

    const missingGoal = validateIntroRequestInput({
      brief: "I am targeting the UK Skilled Worker route and need a 1-on-1 on sponsorship timing.",
    });
    assert.equal(missingGoal.ok, false);

    const ok = validateIntroRequestInput({
      goal: "UK Skilled Worker sponsorship",
      corridor: "NG → UK",
      brief:
        "I have 6 years as a backend engineer and an offer path at a London fintech. I need help sequencing the Skilled Worker paperwork and what to ask HR.",
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.corridor, "NG → UK");
      assert.ok(ok.brief.length >= 40);
    }
  });

  it("only accepted intros unlock messaging", () => {
    assert.equal(introStatusAllowsMessaging("open"), false);
    assert.equal(introStatusAllowsMessaging("declined"), false);
    assert.equal(introStatusAllowsMessaging("accepted"), true);
  });
});
