import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bestRouteMatch,
  blueprintRoute,
  dedupeRoutes,
  earnerProfileRoute,
  isOnRoute,
  makeRoute,
  normalizeCountry,
  normalizeTrack,
  routeLabel,
  routeMatch,
  seekerRouteFromOnboarding,
  sortByRouteMatch,
} from "./route";

test("country aliases collapse to one canonical name", () => {
  assert.equal(normalizeCountry("uk"), "United Kingdom");
  assert.equal(normalizeCountry(" United kingdom "), "United Kingdom");
  assert.equal(normalizeCountry("gb"), "United Kingdom");
  assert.equal(normalizeCountry("USA"), "United States");
  assert.equal(normalizeCountry("London, United Kingdom"), "United Kingdom");
  assert.equal(normalizeCountry("Zimbabwe"), "Zimbabwe");
  assert.equal(normalizeCountry("Atlantis"), "Atlantis");
  assert.equal(normalizeCountry(""), "");
});

test("tracks normalise from ids, labels, legacy prefs and job titles", () => {
  assert.equal(normalizeTrack("tech"), "it");
  assert.equal(normalizeTrack("Software & IT"), "it");
  assert.equal(normalizeTrack("Senior Software Engineer @ Shopify Canada"), "it");
  assert.equal(normalizeTrack("healthcare"), "healthcare");
  assert.equal(normalizeTrack("Registered Nurse, NHS"), "healthcare");
  assert.equal(normalizeTrack("Finance & Accounting"), "finance");
  assert.equal(normalizeTrack("Senior Accountant @ Deloitte UK"), "finance");
  assert.equal(normalizeTrack("Skilled trades"), "trades");
  assert.equal(normalizeTrack("Other"), "other");
  assert.equal(normalizeTrack("Astronaut"), "");
  assert.equal(normalizeTrack("IT"), "it");
  assert.equal(normalizeTrack("Audit"), "finance");
});

test("route match levels: exact > corridor > destination > none", () => {
  const seeker = makeRoute("Zimbabwe", "UK", "tech");
  assert.equal(routeMatch(seeker, makeRoute("Zimbabwe", "United Kingdom", "Software & IT")), "exact");
  assert.equal(routeMatch(seeker, makeRoute("Zimbabwe", "United Kingdom", "Healthcare & Nursing")), "corridor");
  assert.equal(routeMatch(seeker, makeRoute("Zimbabwe", "United Kingdom", "")), "corridor");
  assert.equal(routeMatch(seeker, makeRoute("Nigeria", "United Kingdom", "tech")), "destination");
  assert.equal(routeMatch(seeker, makeRoute("Zimbabwe", "Canada", "tech")), "none");
  assert.equal(routeMatch(null, makeRoute("Zimbabwe", "Canada", "tech")), "none");
  assert.equal(routeMatch(makeRoute("", "", ""), makeRoute("Zimbabwe", "Canada", "tech")), "none");
});

test("seekers only see exact and corridor matches by default", () => {
  assert.equal(isOnRoute("exact"), true);
  assert.equal(isOnRoute("corridor"), true);
  assert.equal(isOnRoute("destination"), false);
  assert.equal(isOnRoute("none"), false);
});

test("an earner with several routes is judged by their best one", () => {
  const seeker = makeRoute("Zimbabwe", "United Kingdom", "it");
  const offers = [makeRoute("Nigeria", "United Kingdom", "finance"), makeRoute("Zimbabwe", "United Kingdom", "it")];
  assert.equal(bestRouteMatch(seeker, offers), "exact");
  assert.equal(bestRouteMatch(seeker, [makeRoute("Kenya", "Germany", "it")]), "none");
});

test("seeker and earner onboarding blobs read into routes", () => {
  assert.deepEqual(
    seekerRouteFromOnboarding({ origin_country: "Zimbabwe", destination_country: "uk", track: "tech" }),
    { origin: "Zimbabwe", destination: "United Kingdom", track: "it" }
  );
  // Earner onboarding stores the landing country as currentCountry; that is the destination, never the origin.
  assert.deepEqual(
    earnerProfileRoute({ currentCountry: "United Kingdom", roleTitle: "Senior Accountant @ Deloitte UK" }),
    { origin: "", destination: "United Kingdom", track: "finance" }
  );
  assert.deepEqual(
    earnerProfileRoute({ origin_country: "Zimbabwe", currentCountry: "Netherlands", industry_track: "Software & IT" }),
    { origin: "Zimbabwe", destination: "Netherlands", track: "it" }
  );
});

test("blueprint route uses the reviewed submission origin", () => {
  assert.deepEqual(
    blueprintRoute({ destination_country: "United Kingdom", industry_track: "Software & IT", submission: { origin_country: "Zimbabwe" } }),
    { origin: "Zimbabwe", destination: "United Kingdom", track: "it" }
  );
  assert.deepEqual(blueprintRoute({ target_country: "Canada", industry_track: null, submission: null }), {
    origin: "",
    destination: "Canada",
    track: "",
  });
});

test("labels and dedupe", () => {
  assert.equal(routeLabel(makeRoute("Zimbabwe", "UK", "tech")), "Zimbabwe → United Kingdom · Software & IT");
  assert.equal(routeLabel(makeRoute("Zimbabwe", "UK", "")), "Zimbabwe → United Kingdom");
  assert.equal(routeLabel(makeRoute("", "", "")), "your route");
  const routes = dedupeRoutes([
    makeRoute("Zimbabwe", "UK", "tech"),
    makeRoute("zimbabwe", "United Kingdom", "it"),
    makeRoute("", "UK", "tech"),
    makeRoute("Kenya", "Germany", ""),
  ]);
  assert.equal(routes.length, 2);
});

test("sorting puts the seeker's route first", () => {
  const seeker = makeRoute("Zimbabwe", "UK", "it");
  const rows = [
    { name: "dest", r: [makeRoute("Nigeria", "UK", "it")] },
    { name: "exact", r: [makeRoute("Zimbabwe", "UK", "it")] },
    { name: "none", r: [makeRoute("Kenya", "Germany", "it")] },
    { name: "corridor", r: [makeRoute("Zimbabwe", "UK", "finance")] },
  ];
  assert.deepEqual(
    sortByRouteMatch(rows, seeker, (x) => x.r).map((x) => x.name),
    ["exact", "corridor", "dest", "none"]
  );
});
