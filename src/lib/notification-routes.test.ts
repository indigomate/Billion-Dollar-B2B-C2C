import { test } from "node:test";
import assert from "node:assert/strict";
import { notificationHref, relativeTime } from "./notification-routes";

test("earner sale notifications deep-link to the buyer's guide page", () => {
  assert.equal(
    notificationHref("blueprint_sold", { blueprint_id: "bp1", seeker_id: "s1" }, "earner"),
    "/dashboard/seekers/s1/bp1"
  );
  assert.equal(notificationHref("blueprint_sold", {}, "earner"), "/dashboard/seekers");
});

test("booking requests go to the earner queue; decisions go to seeker consultations", () => {
  assert.equal(notificationHref("consultation_requested", null, "earner"), "/dashboard/queue");
  assert.equal(notificationHref("consultation_accepted", null, "seeker"), "/dashboard/consultations");
  assert.equal(notificationHref("consultation_declined", null, "seeker"), "/dashboard/consultations");
});

test("unknown types land on the dashboard home", () => {
  assert.equal(notificationHref("mystery", null, "earner"), "/dashboard");
  assert.equal(notificationHref("mystery", null, "seeker"), "/dashboard");
});

test("relative time buckets", () => {
  const now = Date.parse("2026-09-16T12:00:00Z");
  assert.equal(relativeTime("2026-09-16T11:59:40Z", now), "just now");
  assert.equal(relativeTime("2026-09-16T11:30:00Z", now), "30m ago");
  assert.equal(relativeTime("2026-09-16T07:00:00Z", now), "5h ago");
  assert.equal(relativeTime("2026-09-13T12:00:00Z", now), "3d ago");
  assert.match(relativeTime("2026-08-01T12:00:00Z", now), /Aug/);
});

test("new-on-your-route pings open the seeker marketplace", () => {
  assert.equal(notificationHref("route_blueprint_published", { blueprint_id: "bp1" }, "seeker"), "/dashboard/marketplace");
});
