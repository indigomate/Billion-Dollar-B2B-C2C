import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MESSAGING_BLOCKED_COPY,
  canCreateConversation,
  evaluateMessagingAccess,
} from "./messaging-access";

const blocked: Parameters<typeof evaluateMessagingAccess>[0] = {
  existingConversation: false,
  hasBookedConsultation: false,
  hasAcceptedIntro: false,
  hasBlueprintEntitlement: false,
  hasLegalInquiryRelationship: false,
};

describe("messaging access", () => {
  it("rejects cold DMs with no booked consult or accepted intro", () => {
    const result = evaluateMessagingAccess(blocked);
    assert.equal(result.allowed, false);
    assert.equal(result.reason, "blocked");
    assert.equal(canCreateConversation(blocked), false);
    assert.match(MESSAGING_BLOCKED_COPY, /paid consultation/i);
    assert.match(MESSAGING_BLOCKED_COPY, /intro request/i);
  });

  it("unlocks after a booked consultation", () => {
    const result = evaluateMessagingAccess({ ...blocked, hasBookedConsultation: true });
    assert.equal(result.allowed, true);
    if (result.allowed) assert.equal(result.reason, "booked_consultation");
  });

  it("unlocks after the earner accepts an intro", () => {
    const result = evaluateMessagingAccess({ ...blocked, hasAcceptedIntro: true });
    assert.equal(result.allowed, true);
    if (result.allowed) assert.equal(result.reason, "accepted_intro");
  });

  it("unlocks for blueprint buyers and legal inquiries without treating them as cold DMs", () => {
    const blueprint = evaluateMessagingAccess({ ...blocked, hasBlueprintEntitlement: true });
    const legal = evaluateMessagingAccess({ ...blocked, hasLegalInquiryRelationship: true });
    assert.equal(blueprint.allowed, true);
    assert.equal(legal.allowed, true);
  });

  it("allows continuing an existing unlocked thread", () => {
    const result = evaluateMessagingAccess({ ...blocked, existingConversation: true });
    assert.equal(result.allowed, true);
    if (result.allowed) assert.equal(result.reason, "existing_conversation");
  });
});
