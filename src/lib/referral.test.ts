import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  REFERRAL_MONTHLY_CAP,
  REFERRAL_REWARD_TOKENS,
  corridorShareText,
  corridorSlug,
  digestInviteCopy,
  freePlanBlocksAction,
  isPaidSeekerPlanId,
  joinPath,
  normalizeReferralCode,
  parseCorridorSlug,
  referralCreditDecision,
  starterPaywallCopy,
} from "./referral";

describe("corridor join links", () => {
  it("builds a stable ISO slug for Nigeria → UK nursing", () => {
    assert.equal(corridorSlug("Nigeria", "United Kingdom", "healthcare"), "ng-gb-healthcare");
    assert.deepEqual(parseCorridorSlug("ng-gb-healthcare"), {
      origin: "Nigeria",
      destination: "United Kingdom",
      track: "healthcare",
    });
    assert.equal(joinPath({ origin: "Nigeria", destination: "United Kingdom", track: "nursing", referralCode: "Ada-K7" }), "/join/ng-gb-healthcare?ref=adak7");
  });

  it("rejects junk slugs", () => {
    assert.equal(parseCorridorSlug("not-a-corridor"), null);
    assert.equal(parseCorridorSlug(""), null);
  });
});

describe("referral rules", () => {
  it("pays both sides until the monthly cap, then only the new payer", () => {
    assert.equal(referralCreditDecision({ alreadyCredited: false, creditedThisMonth: 0 }), "credit_both");
    assert.equal(
      referralCreditDecision({ alreadyCredited: false, creditedThisMonth: REFERRAL_MONTHLY_CAP }),
      "credit_referee_only"
    );
    assert.equal(referralCreditDecision({ alreadyCredited: true, creditedThisMonth: 0 }), "skip");
    assert.equal(REFERRAL_REWARD_TOKENS, 80);
  });

  it("credits only on paid seeker plans and gates Free apply/package", () => {
    assert.equal(isPaidSeekerPlanId("starter"), true);
    assert.equal(isPaidSeekerPlanId("free"), false);
    assert.equal(isPaidSeekerPlanId("legal_solo"), false);
    assert.equal(freePlanBlocksAction("job_apply"), true);
    assert.equal(freePlanBlocksAction("application_package"), true);
    assert.equal(freePlanBlocksAction("job_deep_match"), false);
    assert.equal(freePlanBlocksAction("tailored_cv"), false);
  });

  it("normalizes invite codes", () => {
    assert.equal(normalizeReferralCode(" Ada-K7x2 "), "adak7x2");
  });

  it("writes a share card that names the corridor and the listing", () => {
    const text = corridorShareText({
      firstName: "Ada",
      origin: "Nigeria",
      destination: "United Kingdom",
      track: "healthcare",
      jobTitle: "Band 5 Adult Nurse",
      company: "NHS Trust",
      matchScore: 72,
      joinUrl: "https://hidijobs.com/join/ng-gb-healthcare?ref=ada12xyz",
    });
    assert.match(text, /Ada found Band 5 Adult Nurse at NHS Trust/);
    assert.match(text, /Nigeria → United Kingdom/);
    assert.match(text, /72% corridor fit/);
    assert.match(text, /join\/ng-gb-healthcare\?ref=ada12xyz/);
  });

  it("names Starter and the live job on the Free apply wall", () => {
    const copy = starterPaywallCopy("job_apply", "Registered Nurse");
    assert.match(copy, /Registered Nurse/);
    assert.match(copy, /Starter/);
    assert.match(copy, /\$14\.99/);
    assert.match(copy, /Open listing stays free/);
    assert.match(digestInviteCopy("https://hidijobs.com/join/ng-gb-healthcare?ref=ada"), /80 tokens/);
    assert.match(digestInviteCopy("https://hidijobs.com/join/ng-gb-healthcare?ref=ada"), /join\/ng-gb-healthcare/);
  });
});
