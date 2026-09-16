import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkinMessage,
  checkinUrgency,
  lastTouchDays,
  needsCheckin,
  sortByCheckinUrgency,
  STAGE_CHECKIN_TEMPLATES,
} from "./earner-checkins";

const NOW = Date.parse("2026-09-16T09:00:00Z");
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

const base = {
  pipeline_stage: "blueprint_ready",
  purchased_at: daysAgo(30),
  last_activity: null,
  last_guidance_at: null,
  guidance_count: 0,
  workspace_opened: false,
};

test("a buyer who never received guidance needs a check-in now", () => {
  assert.equal(checkinUrgency(base, NOW), "now");
  assert.equal(needsCheckin(base, NOW), true);
});

test("recent guidance keeps a seeker on track", () => {
  const row = { ...base, guidance_count: 2, last_guidance_at: daysAgo(2) };
  assert.equal(checkinUrgency(row, NOW), "fine");
  assert.equal(needsCheckin(row, NOW), false);
});

test("seeker activity counts as a touch even when the earner has been quiet", () => {
  const row = { ...base, guidance_count: 1, last_guidance_at: daysAgo(20), last_activity: daysAgo(1) };
  assert.equal(lastTouchDays(row, NOW), 1);
  assert.equal(checkinUrgency(row, NOW), "fine");
});

test("quiet for 5+ days is soon, 14+ days is now", () => {
  assert.equal(checkinUrgency({ ...base, guidance_count: 1, last_guidance_at: daysAgo(6) }, NOW), "soon");
  assert.equal(checkinUrgency({ ...base, guidance_count: 1, last_guidance_at: daysAgo(15) }, NOW), "now");
});

test("placed seekers are done regardless of silence", () => {
  const row = { ...base, pipeline_stage: "visa_approved", guidance_count: 0 };
  assert.equal(checkinUrgency(row, NOW), "done");
  assert.equal(needsCheckin(row, NOW), false);
});

test("queue is sorted most urgent first, then longest idle", () => {
  const rows = [
    { ...base, seeker: "fine", guidance_count: 1, last_guidance_at: daysAgo(1) },
    { ...base, seeker: "now-old", guidance_count: 1, last_guidance_at: daysAgo(20) },
    { ...base, seeker: "soon", guidance_count: 1, last_guidance_at: daysAgo(7) },
    { ...base, seeker: "now-never", guidance_count: 0, purchased_at: daysAgo(3) },
    { ...base, seeker: "done", pipeline_stage: "visa_approved" },
  ];
  const order = sortByCheckinUrgency(rows, NOW).map((r) => r.seeker);
  assert.deepEqual(order, ["now-old", "now-never", "soon", "fine", "done"]);
});

test("every pipeline stage has a check-in template with the name slot filled", () => {
  for (const stage of Object.keys(STAGE_CHECKIN_TEMPLATES)) {
    const msg = checkinMessage(stage, "Amara Okafor");
    assert.ok(msg.startsWith("Hi Amara,"), stage);
    assert.ok(!msg.includes("{name}"));
  }
});

test("unknown stage and missing name fall back sensibly", () => {
  const msg = checkinMessage("mystery", null);
  assert.ok(msg.startsWith("Hi there,"));
  assert.equal(msg, STAGE_CHECKIN_TEMPLATES.blueprint_ready.replaceAll("{name}", "there"));
});
