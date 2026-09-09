/**
 * Consent-based messaging rules for seeker ↔ earner (and related) threads.
 * Cold DMs are blocked; chat unlocks after a paid booking, accepted intro,
 * blueprint purchase, or a legal-partner inquiry relationship.
 */

export type MessagingUnlockReason =
  | "existing_conversation"
  | "booked_consultation"
  | "accepted_intro"
  | "blueprint_entitlement"
  | "legal_inquiry";

export type MessagingAccessFacts = {
  existingConversation: boolean;
  hasBookedConsultation: boolean;
  hasAcceptedIntro: boolean;
  hasBlueprintEntitlement: boolean;
  hasLegalInquiryRelationship: boolean;
};

export type MessagingAccessResult =
  | { allowed: true; reason: MessagingUnlockReason }
  | { allowed: false; reason: "blocked" };

export const MESSAGING_BLOCKED_COPY =
  "Messaging unlocks after a paid consultation is booked or the earner accepts your intro request. This protects earners from cold DMs.";

export function evaluateMessagingAccess(facts: MessagingAccessFacts): MessagingAccessResult {
  if (facts.existingConversation) return { allowed: true, reason: "existing_conversation" };
  if (facts.hasBookedConsultation) return { allowed: true, reason: "booked_consultation" };
  if (facts.hasAcceptedIntro) return { allowed: true, reason: "accepted_intro" };
  if (facts.hasBlueprintEntitlement) return { allowed: true, reason: "blueprint_entitlement" };
  if (facts.hasLegalInquiryRelationship) return { allowed: true, reason: "legal_inquiry" };
  return { allowed: false, reason: "blocked" };
}

export function canCreateConversation(facts: MessagingAccessFacts): boolean {
  return evaluateMessagingAccess(facts).allowed;
}
