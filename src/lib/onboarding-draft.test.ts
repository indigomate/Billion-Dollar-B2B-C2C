import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ONBOARDING_DRAFT_KEY,
  clearOnboardingDraft,
  initialOnboardingForm,
  parsePathwayPrefs,
  readOnboardingDraft,
  writeOnboardingDraft,
} from "./onboarding-draft";

function memoryStore(seed: Record<string, string> = {}) {
  const data = { ...seed };
  return {
    getItem(key: string) {
      return data[key] ?? null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
    removeItem(key: string) {
      delete data[key];
    },
  };
}

describe("onboarding draft storage", () => {
  it("round-trips corridor fields and survives bad JSON", () => {
    const store = memoryStore();
    writeOnboardingDraft(
      { origin_country: "Nigeria", destination_country: "Canada", industry_track: "tech" },
      store
    );
    assert.equal(readOnboardingDraft(store).destination_country, "Canada");
    store.setItem(ONBOARDING_DRAFT_KEY, "{");
    assert.deepEqual(readOnboardingDraft(store), {});
    clearOnboardingDraft(store);
    assert.deepEqual(readOnboardingDraft(store), {});
  });
});

describe("initialOnboardingForm", () => {
  it("lets the session draft win over a saved profile and homepage prefs", () => {
    const next = initialOnboardingForm({
      pathwayPrefs: { origin: "Ghana", destination: "United Kingdom", track: "healthcare" },
      profile: { origin_country: "Kenya", destination_country: "Germany", industry_track: "tech" },
      draft: { destination_country: "Canada", industry_track: "finance" },
    });
    assert.equal(next.origin_country, "Kenya");
    assert.equal(next.destination_country, "Canada");
    assert.equal(next.industry_track, "finance");
  });
});

describe("parsePathwayPrefs", () => {
  it("reads homepage corridor prefs", () => {
    const prefs = parsePathwayPrefs(
      JSON.stringify({ origin: "Nigeria", destination: "United Kingdom", track: "tech", ref: "ada" })
    );
    assert.equal(prefs.destination, "United Kingdom");
    assert.equal(prefs.ref, "ada");
    assert.deepEqual(parsePathwayPrefs("{"), {});
  });
});
