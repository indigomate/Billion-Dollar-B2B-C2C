import React from "react";
import { TokenPlanStrip } from "./TokenPlanStrip";

type Props = {
  isSubscriber?: boolean;
  onUpgraded?: () => void;
};

/** @deprecated Use TokenPlanStrip — kept so existing imports stay a compact plan strip. */
export function ProUpgradeBanner(_props: Props) {
  return <TokenPlanStrip />;
}

export function PathwayUpgradeBanner(_props: Props) {
  return <TokenPlanStrip />;
}
