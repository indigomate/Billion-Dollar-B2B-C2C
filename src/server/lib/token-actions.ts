import pricingTokens from "../../pricing_tokens.json";

export type TokenActionId =
  | "blueprint_unlock"
  | "tailored_cv"
  | "application_package"
  | "job_deep_match"
  | "job_apply"
  | "mock_interview"
  | "recruiter_targeting";

type TokenPackId = keyof typeof pricingTokens.token_packs;

export function getTokenPack(packId: string) {
  const pack = pricingTokens.token_packs[packId as TokenPackId];
  return pack ?? null;
}

export function listTokenPacks() {
  return Object.entries(pricingTokens.token_packs).map(([id, pack]) => ({
    id,
    ...pack,
  }));
}

export function getActionCost(actionId: TokenActionId): number {
  return pricingTokens.token_actions[actionId].tokens;
}

export function getActionMeta(actionId: TokenActionId) {
  return pricingTokens.token_actions[actionId];
}

export { pricingTokens };
