import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CORRIDOR_GUIDES } from "../data/corridor-education";
import {
  educationIsDue,
  matchCorridorGuide,
  moduleIsUnlocked,
  nextEducationModule,
  visaBulletsFromGuide,
  welcomeRemaining,
} from "./corridor-education";
import { buildDigestEducationHtml, educationUpgradeLine } from "./corridor-education-mail";

describe("matchCorridorGuide", () => {
  it("picks Nigeria → UK healthcare over other seeds", () => {
    const guide = matchCorridorGuide(CORRIDOR_GUIDES, {
      origin: "Nigeria",
      destination: "United Kingdom",
      track: "healthcare",
    });
    assert.equal(guide?.id, "ng-uk-healthcare");
  });

  it("still matches on destination when track is software on a healthcare seed corridor", () => {
    const guide = matchCorridorGuide(CORRIDOR_GUIDES, {
      origin: "Nigeria",
      destination: "UK",
      track: "it",
    });
    assert.equal(guide?.id, "ng-uk-healthcare");
  });

  it("returns null when destination has no seed guide", () => {
    assert.equal(
      matchCorridorGuide(CORRIDOR_GUIDES, { origin: "India", destination: "United States", track: "it" }),
      null
    );
  });
});

describe("education cadence and plan gates", () => {
  const ng = CORRIDOR_GUIDES[0];

  it("is due when nothing has been sent", () => {
    assert.equal(educationIsDue(null), true);
  });

  it("sends welcome modules in order and skips ones already emailed", () => {
    const remaining = welcomeRemaining([], ng);
    assert.equal(remaining.length, 3);
    assert.equal(remaining[0]?.step, 1);
    const afterOne = welcomeRemaining([remaining[0]!.id], ng);
    assert.equal(afterOne[0]?.step, 2);
  });

  it("unlocks welcome on Free and locks Pro library modules", () => {
    const welcome = ng.modules.find((m) => m.series === "welcome");
    const proLib = ng.modules.find((m) => m.minPlan === "pro");
    assert.ok(welcome && proLib);
    assert.equal(moduleIsUnlocked("free", welcome, true), true);
    assert.equal(moduleIsUnlocked("free", proLib, true), false);
    assert.equal(moduleIsUnlocked("starter", proLib, true), false);
    assert.equal(moduleIsUnlocked("pro", proLib, true), true);
  });

  it("picks the next unread module for a digest block", () => {
    const first = nextEducationModule(ng, [], "free");
    assert.equal(first?.series, "welcome");
    const second = nextEducationModule(ng, [first!.id], "free");
    assert.ok(second && second.id !== first!.id);
  });

  it("feeds report visa bullets from the guide instead of a generic H-1B line", () => {
    const bullets = visaBulletsFromGuide(ng, "Health & Care Worker");
    assert.ok(bullets.some((b) => /Nigeria/.test(b) && /United Kingdom/.test(b)));
    assert.equal(bullets.some((b) => /H-1B/.test(b)), false);
    assert.ok(bullets.some((b) => /not your immigration lawyer/.test(b)));
  });
});

describe("seed library", () => {
  it("ships three corridors with a 3-pack welcome plus four library modules", () => {
    assert.equal(CORRIDOR_GUIDES.length, 3);
    for (const guide of CORRIDOR_GUIDES) {
      assert.equal(guide.modules.length, 7);
      assert.equal(guide.modules.filter((m) => m.series === "welcome").length, 3);
      assert.ok(guide.modules.every((m) => m.sources.length > 0));
    }
  });
});

describe("education mail", () => {
  it("asks Free seekers to start Starter on a locked library teaser", () => {
    const ng = CORRIDOR_GUIDES[0];
    const proLib = ng.modules.find((m) => m.minPlan === "pro");
    assert.ok(proLib);
    const line = educationUpgradeLine({ destination: "United Kingdom", planId: "free" });
    assert.match(String(line), /Starter/);
    const html = buildDigestEducationHtml({
      guide: ng,
      module: proLib,
      seeker: { fullName: "Ada", destination: "United Kingdom", planId: "free" },
      origin: "https://hidijobs.com",
    });
    assert.match(html, /clicktracking="off"/);
    assert.match(html, /Start Starter/);
  });
});
