import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { jobMatchesLiveQuery, remotiveJobsUrl } from "./job-ingestion";
import {
  liveSearchCacheKey,
  remotiveQueryForTrack,
  typedLiveSearchTerm,
} from "./job-live-search";

describe("live Arbeitnow/Remotive search", () => {
  it("puts the typed query on the Remotive URL", () => {
    const url = remotiveJobsUrl({ search: "react native", limit: 100 });
    assert.equal(url.includes("search=react+native") || url.includes("search=react%20native"), true);
    assert.ok(url.includes("limit=100"));
  });

  it("matches every search token against title and location", () => {
    const job = {
      title: "Staff Nurse",
      company: "NHS Trust",
      location: "Lincoln, UK",
      tags: ["nhs"],
      description: "Band 5 nursing role",
    };
    assert.equal(jobMatchesLiveQuery(job, "nurse lincoln"), true);
    assert.equal(jobMatchesLiveQuery(job, "frontend"), false);
    assert.equal(jobMatchesLiveQuery(job, ""), true);
  });

  it("maps industry tracks to a Remotive search when the box is empty", () => {
    assert.equal(remotiveQueryForTrack("it"), "software");
    assert.equal(remotiveQueryForTrack("healthcare"), "nurse");
    assert.equal(remotiveQueryForTrack("other"), "");
    assert.equal(typedLiveSearchTerm({ q: "python", tag: "react" }), "python");
    assert.equal(typedLiveSearchTerm({ q: "", tag: "react" }), "react");
  });

  it("cache keys change when the query or industry changes", () => {
    assert.notEqual(liveSearchCacheKey("nurse", "", "healthcare"), liveSearchCacheKey("react", "", "it"));
    assert.equal(liveSearchCacheKey("Nurse", "", "Healthcare"), liveSearchCacheKey("nurse", "", "healthcare"));
  });
});
