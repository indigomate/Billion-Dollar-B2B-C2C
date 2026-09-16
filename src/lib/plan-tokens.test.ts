import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SEEKER_PLANS } from "../config/pricing";
import { getActionCost } from "../server/lib/token-actions";
import {
  buildTokenBudget,
  includedTokensForPlan,
  remainingIncludedTokens,
  splitTokenSpend,
} from "./plan-tokens";

describe("plan token grants", () => {
  it("prices the package as CV + report and apply as package + report", () => {
    assert.equal(getActionCost("job_deep_match"), 10);
    assert.equal(getActionCost("tailored_cv"), 20);
    assert.equal(getActionCost("application_package"), 30);
    assert.equal(getActionCost("job_apply"), 40);
  });

  it("gives Free one working loop: 3 reports + 1 CV + 1 apply", () => {
    const loop =
      getActionCost("job_deep_match") * 3 +
      getActionCost("tailored_cv") +
      getActionCost("job_apply");
    assert.equal(loop, 90);
    assert.ok(includedTokensForPlan("free") >= loop);
    assert.equal(includedTokensForPlan("free"), 150);
    assert.equal(SEEKER_PLANS.free.tokenExempt, false);
  });

  it("gives Starter a focused hunt and Pro/Premium larger buckets", () => {
    assert.equal(includedTokensForPlan("starter"), 500);
    assert.equal(includedTokensForPlan("pro"), 1200);
    assert.equal(includedTokensForPlan("premium"), 3000);
    assert.equal(SEEKER_PLANS.pro.tokenExempt, false);
    assert.equal(SEEKER_PLANS.premium.tokenExempt, false);
  });

  it("keeps blueprint unlocks on allotment, not the 600-token wall", () => {
    assert.equal(SEEKER_PLANS.free.includedBlueprintUnlocks, 0);
    assert.equal(SEEKER_PLANS.starter.includedBlueprintUnlocks, 0);
    assert.equal(SEEKER_PLANS.pro.includedBlueprintUnlocks, 3);
    assert.equal(SEEKER_PLANS.premium.includedBlueprintUnlocks, 8);
    assert.equal(getActionCost("blueprint_unlock"), 600);
  });
});

describe("token spend split", () => {
  it("spends included tokens before purchased leftover", () => {
    const budget = buildTokenBudget({ planId: "free", tokensUsed: 0, purchasedBalance: 80 });
    const split = splitTokenSpend(getActionCost("job_apply"), budget);
    assert.equal(split.fromIncluded, 40);
    assert.equal(split.fromPurchased, 0);
    assert.equal(split.affordable, true);
  });

  it("uses purchased balance after the monthly grant is empty", () => {
    const budget = buildTokenBudget({ planId: "free", tokensUsed: 150, purchasedBalance: 80 });
    const report = splitTokenSpend(getActionCost("job_deep_match"), budget);
    assert.equal(report.fromIncluded, 0);
    assert.equal(report.fromPurchased, 10);
    assert.equal(report.affordable, true);

    const apply = splitTokenSpend(getActionCost("job_apply"), budget);
    assert.equal(apply.fromPurchased, 40);
    assert.equal(apply.affordable, true);
  });

  it("splits across included remainder and purchased tokens", () => {
    const budget = buildTokenBudget({ planId: "starter", tokensUsed: 490, purchasedBalance: 40 });
    const split = splitTokenSpend(getActionCost("job_deep_match") + getActionCost("tailored_cv"), budget);
    assert.equal(remainingIncludedTokens(500, 490), 10);
    assert.equal(split.fromIncluded, 10);
    assert.equal(split.fromPurchased, 20);
    assert.equal(split.affordable, true);
  });

  it("makes every action free for unlimited QA budgets without touching balances", () => {
    const budget = buildTokenBudget({ planId: "free", tokensUsed: 150, purchasedBalance: 0, unlimited: true });
    const split = splitTokenSpend(getActionCost("job_apply") * 50, budget);
    assert.equal(split.affordable, true);
    assert.equal(split.fromIncluded, 0);
    assert.equal(split.fromPurchased, 0);
    assert.equal(buildTokenBudget({ planId: "free", tokensUsed: 0, purchasedBalance: 0 }).unlimited, false);
  });

  it("lets Starter complete a 10-report / 5-CV / 3-apply hunt", () => {
    const hunt =
      getActionCost("job_deep_match") * 10 +
      getActionCost("tailored_cv") * 5 +
      getActionCost("job_apply") * 3;
    assert.equal(hunt, 320);
    const budget = buildTokenBudget({ planId: "starter", tokensUsed: 0, purchasedBalance: 0 });
    assert.equal(splitTokenSpend(hunt, budget).affordable, true);
    assert.equal(splitTokenSpend(includedTokensForPlan("starter") + 1, budget).affordable, false);
  });
});
