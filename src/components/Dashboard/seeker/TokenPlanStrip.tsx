import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SEEKER_PLANS } from "../../../config/pricing";
import { fetchWallet } from "../../../lib/db-service";
import { PLAN_PAGE_PATH } from "../../../lib/plan-tokens";
import { resolveSeekerPlan } from "../../../lib/subscription-plan";
import { useAuth } from "../../../hooks/useAuth";

/**
 * One-line token reminder for Jobs and Workspace.
 * Full plan compare stays on Plan & tokens — this must not become a pricing wall.
 */
export function TokenPlanStrip() {
  const { profile } = useAuth();
  const planId = resolveSeekerPlan(profile);
  const current = SEEKER_PLANS[planId];
  const [spendable, setSpendable] = useState<number | null>(null);
  const [included, setIncluded] = useState(current.includedTokens);
  const [unlimited, setUnlimited] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchWallet()
      .then((wallet) => {
        if (cancelled) return;
        setIncluded(Number(wallet.included_tokens ?? current.includedTokens));
        setSpendable(Number(wallet.spendable ?? wallet.remaining_included ?? current.includedTokens));
        setUnlimited(Boolean(wallet.unlimited_tokens));
      })
      .catch(() => {
        if (!cancelled) setSpendable(current.includedTokens);
      });
    return () => {
      cancelled = true;
    };
  }, [current.includedTokens, planId]);

  const left = spendable ?? current.includedTokens;
  const copy = unlimited
    ? "Unlimited tokens · QA account. Reports, CVs, and applies are not metered."
    : planId === "free"
      ? `${left.toLocaleString()} of ${included.toLocaleString()} tokens left this month — one deep report and a CV. Apply with HIDI needs Starter.`
      : `${current.name} · ${left.toLocaleString()} of ${included.toLocaleString()} tokens left this period.`;

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-[var(--hidi-border)] bg-white px-3 py-2">
      <p className="text-xs text-gray-600 leading-snug min-w-0 flex-1">{copy}</p>
      <Link
        to={PLAN_PAGE_PATH}
        className="text-xs font-semibold text-[var(--hidi-teal)] shrink-0 whitespace-nowrap"
      >
        {planId === "free" && !unlimited ? "Upgrade to Starter" : "See plans"}
      </Link>
    </div>
  );
}
