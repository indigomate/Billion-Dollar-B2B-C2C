import React, { useState } from 'react';
import { Crown, Loader2, Sparkles } from 'lucide-react';
import { SEEKER_PLANS, formatMonthlyPrice, formatUsdFromCents, listPaidSeekerPlans } from '../../../config/pricing';
import type { SeekerPlanId } from '../../../config/pricing';
import { startPathwaySubscriptionCheckout } from '../../../lib/db-service';
import { resolveSeekerPlan } from '../../../lib/subscription-plan';
import { useAuth } from '../../../hooks/useAuth';

type Props = {
  isSubscriber: boolean;
  onUpgraded?: () => void;
};

/** @deprecated Use ProUpgradeBanner — kept as re-export alias for existing imports */
export const ProUpgradeBanner = ProUpgradeBannerInner;
export function PathwayUpgradeBanner(props: Props) {
  return <ProUpgradeBannerInner {...props} />;
}

function ProUpgradeBannerInner({ isSubscriber, onUpgraded }: Props) {
  const { profile } = useAuth();
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const planId = resolveSeekerPlan(profile);
  const current = SEEKER_PLANS[planId];
  const upgrades = listPaidSeekerPlans().filter((p) => p.priceCents > current.priceCents);

  const upgrade = async (targetId: SeekerPlanId) => {
    if (targetId === "free") return;
    setLoadingPlan(targetId);
    setError(null);
    try {
      const result = await startPathwaySubscriptionCheckout(targetId);
      if (result.checkoutUrl || result.url) {
        window.location.href = (result.checkoutUrl || result.url)!;
        return;
      }
      onUpgraded?.();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Upgrade failed');
    } finally {
      setLoadingPlan(null);
    }
  };

  if (planId !== "free") {
    return (
      <div className="mb-6 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50 p-4">
        <div className="flex items-start gap-3">
          <Crown className="w-5 h-5 text-violet-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-violet-900">{current.name} active · {formatMonthlyPrice(current.priceCents)}</p>
            <p className="text-xs text-violet-700 mt-0.5">
              {current.includedBlueprintUnlocks} blueprint unlocks included this period
              {current.includedInsiderSessions ? ` · ${current.includedInsiderSessions} Insider Session included` : ""}
            </p>
            {upgrades.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {upgrades.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={loadingPlan !== null}
                    onClick={() => void upgrade(p.id)}
                    className="px-3 py-1.5 rounded-lg bg-violet-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {loadingPlan === p.id ? "Starting…" : `Upgrade to ${p.name} · ${formatMonthlyPrice(p.priceCents)}`}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        {error ? <p className="text-xs text-red-600 mt-2">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="mb-6 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-violet-600">
            <Sparkles className="w-3 h-3" />
            {SEEKER_PLANS.pro.name}
          </span>
          <p className="text-sm font-semibold text-violet-950 mt-1">
            Unlimited match reports for {formatMonthlyPrice(SEEKER_PLANS.pro.priceCents)} — 3 blueprints included
          </p>
          <ul className="mt-2 space-y-1 text-xs text-violet-800">
            {SEEKER_PLANS.pro.features.slice(0, 4).map((f) => (
              <li key={f}>• {f}</li>
            ))}
          </ul>
          <p className="text-[10px] text-violet-600 mt-2">Starter {formatUsdFromCents(SEEKER_PLANS.starter.priceCents)}/mo · Premium {formatUsdFromCents(SEEKER_PLANS.premium.priceCents)}/mo</p>
        </div>
        <div className="flex flex-col gap-2 shrink-0">
          {listPaidSeekerPlans().map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => void upgrade(p.id)}
              disabled={loadingPlan !== null}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-700 text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {loadingPlan === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4" />}
              {p.name} · {formatMonthlyPrice(p.priceCents)}
            </button>
          ))}
        </div>
      </div>
      {error ? <p className="text-xs text-red-600 mt-2">{error}</p> : null}
    </div>
  );
}
