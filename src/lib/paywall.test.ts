import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SEEKER_PLANS } from "../config/pricing";
import {
  JOBS_PAGE_PATH,
  contextFromPaywallError,
  jobsResumePath,
  nextPaidPlanId,
  paidToolNeed,
  parsePaywallSearch,
  paywallHeadline,
  paywallPath,
  paywallToolLabel,
  shouldExportPaidTool,
  tokenMeterCopy,
  tokenShortageCopy,
  TokenPaywallError,
} from "./paywall";
import { PLAN_PAGE_PATH } from "./plan-tokens";

describe("paywall navigation", () => {
  it("exports to wallet with the job, tool, need, and have", () => {
    const path = paywallPath({
      action: "tailored_cv",
      jobId: "job-1",
      jobTitle: "Registered Nurse",
      need: 20,
      have: 10,
      reason: "tokens",
    });
    assert.ok(path.startsWith(`${PLAN_PAGE_PATH}?`));
    const parsed = parsePaywallSearch(path.slice(path.indexOf("?")));
    assert.equal(parsed.fromPaywall, true);
    assert.equal(parsed.action, "tailored_cv");
    assert.equal(parsed.jobId, "job-1");
    assert.equal(parsed.jobTitle, "Registered Nurse");
    assert.equal(parsed.need, 20);
    assert.equal(parsed.have, 10);
    assert.equal(parsed.reason, "tokens");
  });

  it("resumes the same job panel after checkout", () => {
    assert.equal(
      jobsResumePath({ jobId: "job-1", action: "tailored_cv", extra: { purchase: "success" } }),
      `${JOBS_PAGE_PATH}?job=job-1&panel=cv&purchase=success`
    );
    assert.equal(jobsResumePath({ jobId: "job-1", action: "application_package" }), `${JOBS_PAGE_PATH}?job=job-1`);
    assert.equal(jobsResumePath({}), JOBS_PAGE_PATH);
  });

  it("names the tool and Starter on the intercept copy", () => {
    const copy = tokenShortageCopy({
      action: "tailored_cv",
      jobTitle: "ICU Nurse",
      need: 20,
      have: 10,
    });
    assert.match(copy, /ICU Nurse/);
    assert.match(copy, /needs 20 tokens/);
    assert.match(copy, /You have 10/);
    assert.match(copy, /Starter/);
    assert.match(copy, /\$14\.99/);
    assert.match(copy, /500/);
    assert.equal(paywallHeadline({ action: "job_apply", reason: "plan", jobTitle: "ICU Nurse" }), "Apply with HIDI is on Starter");
    assert.equal(paywallToolLabel("job_deep_match"), "Deep job match report");
  });
});

describe("pre-click export", () => {
  it("leaves Open listing / saved CVs / already-tracked applies alone", () => {
    assert.equal(
      shouldExportPaidTool({
        action: "job_deep_match",
        planId: "free",
        spendable: 0,
        unlimited: false,
        hasReport: true,
      }),
      false
    );
    assert.equal(
      shouldExportPaidTool({
        action: "tailored_cv",
        planId: "free",
        spendable: 0,
        unlimited: false,
        hasCv: true,
      }),
      false
    );
    assert.equal(
      shouldExportPaidTool({
        action: "job_apply",
        planId: "free",
        spendable: 0,
        unlimited: false,
        alreadyTracked: true,
      }),
      false
    );
  });

  it("exports Free apply and package, and unaffordable CV when 10 tokens remain", () => {
    assert.equal(
      shouldExportPaidTool({
        action: "job_apply",
        planId: "free",
        spendable: 40,
        unlimited: false,
      }),
      true
    );
    assert.equal(
      shouldExportPaidTool({
        action: "application_package",
        planId: "free",
        spendable: 40,
        unlimited: false,
      }),
      true
    );
    assert.equal(
      shouldExportPaidTool({
        action: "job_deep_match",
        planId: "free",
        spendable: 10,
        unlimited: false,
      }),
      false
    );
    assert.equal(
      shouldExportPaidTool({
        action: "tailored_cv",
        planId: "free",
        spendable: 10,
        unlimited: false,
        hasReport: true,
      }),
      true
    );
    assert.equal(paidToolNeed({ action: "tailored_cv", hasReport: false }), 30);
    assert.equal(paidToolNeed({ action: "tailored_cv", hasReport: true }), 20);
  });

  it("never walls unlimited QA accounts", () => {
    assert.equal(
      shouldExportPaidTool({
        action: "job_apply",
        planId: "free",
        spendable: 0,
        unlimited: true,
      }),
      false
    );
  });
});

describe("token strip copy", () => {
  it("tells the truth when 10 of 40 remain", () => {
    const tight = tokenMeterCopy({ planId: "free", spendable: 10, included: 40, unlimited: false });
    assert.match(tight.text, /10 of 40/);
    assert.match(tight.text, /deep report, not a CV/);
    assert.equal(tight.cta, "Upgrade to Starter");

    const empty = tokenMeterCopy({ planId: "free", spendable: 0, included: 40, unlimited: false });
    assert.match(empty.text, /not enough for a deep report/);
    assert.match(empty.text, /\$14\.99/);

    const plenty = tokenMeterCopy({ planId: "free", spendable: 40, included: 40, unlimited: false });
    assert.match(plenty.text, /Apply with HIDI needs Starter/);

    const starter = tokenMeterCopy({ planId: "starter", spendable: 500, included: 500, unlimited: false });
    assert.match(starter.text, /Starter/);
    assert.equal(starter.cta, "See plans");
  });

  it("picks the next paid plan for Continue", () => {
    assert.equal(nextPaidPlanId("free"), "starter");
    assert.equal(nextPaidPlanId("starter"), "pro");
    assert.equal(nextPaidPlanId("pro"), "premium");
    assert.equal(nextPaidPlanId("premium"), null);
    assert.equal(SEEKER_PLANS.starter.includedTokens, 500);
  });
});

describe("402 mapping", () => {
  it("carries action, spendable, and job into the upgrade path", () => {
    const err = new TokenPaywallError({
      message: "needs more tokens",
      tokenCost: 20,
      spendable: 10,
      actionId: "tailored_cv",
      jobTitle: "Band 5 Nurse",
      code: "upgrade_required",
    });
    const ctx = contextFromPaywallError(err, { id: "job-9", title: "Fallback" }, "job_deep_match");
    assert.equal(ctx.action, "tailored_cv");
    assert.equal(ctx.jobId, "job-9");
    assert.equal(ctx.jobTitle, "Band 5 Nurse");
    assert.equal(ctx.need, 20);
    assert.equal(ctx.have, 10);
    assert.equal(ctx.reason, "tokens");
  });
});
