import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  corridorDestination,
  onboardingRecoveryHtml,
  onboardingRecoveryLoginUrl,
  onboardingRecoverySubject,
  onboardingRecoveryText,
  profileNeedsCorridorRecovery,
} from "./onboarding-recovery";

describe("profileNeedsCorridorRecovery", () => {
  it("targets real seeker inboxes that never stored a destination", () => {
    assert.equal(
      profileNeedsCorridorRecovery({
        email: "ada@hidijobs.com",
        accountType: "seeker",
        isFirstTimeOnboarding: true,
      }),
      true
    );
    assert.equal(
      profileNeedsCorridorRecovery({
        email: "ada@hidijobs.com",
        accountType: "seeker",
        isFirstTimeOnboarding: false,
        onboardingData: {},
      }),
      true
    );
    assert.equal(
      profileNeedsCorridorRecovery({
        email: "ada@hidijobs.com",
        accountType: "seeker",
        isFirstTimeOnboarding: false,
        onboardingData: { destination_country: "United Kingdom" },
      }),
      false
    );
    assert.equal(
      profileNeedsCorridorRecovery({
        email: "uid@hidijobs.local",
        accountType: "seeker",
        isFirstTimeOnboarding: true,
      }),
      false
    );
    assert.equal(
      profileNeedsCorridorRecovery({
        email: "ada@hidijobs.com",
        accountType: "earner",
        isFirstTimeOnboarding: true,
      }),
      false
    );
  });

  it("reads historical destination keys", () => {
    assert.equal(corridorDestination({ destinationCountry: "Canada" }), "Canada");
    assert.equal(corridorDestination({ destination: "Sweden" }), "Sweden");
    assert.equal(corridorDestination({}), "");
  });
});

describe("onboarding recovery email", () => {
  it("apologizes and sends them to sign in, not a second signup", () => {
    assert.match(onboardingRecoverySubject(), /sorry/i);
    const text = onboardingRecoveryText({
      fullName: "Ada Okonkwo",
      email: "ada@hidijobs.com",
      origin: "https://hidijobs.com",
    });
    assert.match(text, /do not need to create a new one/i);
    assert.match(text, /hidijobs\.com\/login\?email=ada%40hidijobs\.com/);
    assert.doesNotMatch(text, /\/signup/);
    const html = onboardingRecoveryHtml({
      fullName: "Ada Okonkwo",
      email: "ada@hidijobs.com",
      origin: "https://hidijobs.com",
    });
    assert.match(html, /Sign in and finish setup/);
    assert.match(html, /clicktracking="off"/);
    assert.equal(
      onboardingRecoveryLoginUrl("ada@hidijobs.com", "https://hidijobs.com/"),
      "https://hidijobs.com/login?email=ada%40hidijobs.com"
    );
  });
});
