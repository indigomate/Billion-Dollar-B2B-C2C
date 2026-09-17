import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SEEKER_PLANS } from "../../../config/pricing";
import { fetchWallet } from "../../../lib/db-service";
import { APPLY_TOKEN_COST } from "../../../lib/job-digest";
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
    : planId === "free" && left < APPLY_TOKEN_COST
      ? `${left.toLocaleString()} tokens left — not enough for a HIDI apply. Starter adds 500 tokens/month.`
      : planId === "free"
        ? `${left.toLocaleString()} of ${included.toLocaleString()} tokens left this month — reports, a CV, and one apply.`
        : `${current.name} · ${left.toLocaleString()} of ${included.toLocaleString()} tokens left this period.`;

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-[var(--hidi-border)] bg-white px-3 py-2">
      <p className="text-xs text-gray-600 leading-snug min-w-0 flex-1">{copy}</p>
      <Link
        to={PLAN_PAGE_PATH}
        className="text-xs font-semibold text-[var(--hidi-teal)] shrink-0 whitespace-nowrap"
      >
        {planId === "free" && left < APPLY_TOKEN_COST && !unlimited ? "Upgrade" : "See plans"}
      </Link>
    </div>
  );
}
