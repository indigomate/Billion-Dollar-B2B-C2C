import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  corridorLoopLabel,
  earnerAttentionScore,
  earnerNextAction,
  isLegalHandoffStage,
  legalNextAction,
  pickNextEarnerBuyer,
  pickNextLegalInquiry,
  type CorridorLoopBuyer,
  type CorridorLoopInquiry,
} from "./corridor-loop";

function buyer(partial: Partial<CorridorLoopBuyer>): CorridorLoopBuyer {
  return {
    seeker_id: "s1",
    blueprint_id: "b1",
    seeker_name: "Ada",
    blueprint_title: "NHS nurse packet",
    destination_country: "United Kingdom",
    pipeline_stage: "blueprint_ready",
    guidance_count: 1,
    workspace_opened: true,
    ...partial,
  };
}

function inquiry(partial: Partial<CorridorLoopInquiry>): CorridorLoopInquiry {
  return {
    id: "i1",
    seeker_id: "s1",
    seeker_name: "Ada",
    corridor: "Nigeria → United Kingdom",
    subject: "Counsel request",
    status: "open",
    pipeline_stage: "offer",
    ...partial,
  };
}

describe("isLegalHandoffStage", () => {
  it("hands offer and visa stages to licensed counsel", () => {
    assert.equal(isLegalHandoffStage("offer"), true);
    assert.equal(isLegalHandoffStage("visa_filed"), true);
    assert.equal(isLegalHandoffStage("visa_approved"), true);
  });

  it("keeps the hunt with earners", () => {
    assert.equal(isLegalHandoffStage("interviewing"), false);
    assert.equal(isLegalHandoffStage("blueprint_ready"), false);
    assert.equal(isLegalHandoffStage(null), false);
  });
});

describe("pickNextEarnerBuyer", () => {
  it("prioritizes a buyer who has never received guidance", () => {
    const next = pickNextEarnerBuyer([
      buyer({ seeker_id: "guided", guidance_count: 2, pipeline_stage: "interviewing" }),
      buyer({ seeker_id: "new", seeker_name: "Chidi", guidance_count: 0, pipeline_stage: "corridor_match" }),
    ]);
    assert.equal(next?.seeker_id, "new");
    assert.match(earnerNextAction(next!).title, /first guidance/i);
  });

  it("asks the earner to hand an offer to counsel instead of filing a visa", () => {
    const offered = buyer({ pipeline_stage: "offer", guidance_count: 2, seeker_name: "Ngozi" });
    const action = earnerNextAction(offered);
    assert.match(action.title, /counsel/i);
    assert.match(action.body, /do not file visas/i);
    assert.ok(earnerAttentionScore(offered) > earnerAttentionScore(buyer({ pipeline_stage: "visa_filed" })));
  });
});

describe("pickNextLegalInquiry", () => {
  it("surfaces an open offer before a closed visa file", () => {
    const next = pickNextLegalInquiry([
      inquiry({ id: "old", status: "closed", pipeline_stage: "visa_filed" }),
      inquiry({ id: "hot", status: "open", pipeline_stage: "offer", seeker_name: "Ife" }),
    ]);
    assert.equal(next?.id, "hot");
    assert.match(legalNextAction(next!).title, /Offer in hand/i);
  });
});

describe("corridorLoopLabel", () => {
  it("names who owns the stage", () => {
    assert.equal(corridorLoopLabel("interviewing"), "Earner-led hunt");
    assert.equal(corridorLoopLabel("offer"), "Handoff to counsel");
    assert.equal(corridorLoopLabel("visa_filed"), "Legal-led visa");
  });
});
