import React, { useState } from 'react';
import { Crown, Loader2, Sparkles } from 'lucide-react';
import pricingData from '../../../pricing_tiers.json';
import { startProductCheckout } from '../../../lib/db-service';

type Props = {
  isSubscriber: boolean;
  onUpgraded?: () => void;
};

export function PathwayUpgradeBanner({ isSubscriber, onUpgraded }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const price = pricingData.pricing_tiers.pathway_subscription.price / 100;

  if (isSubscriber) {
    return (
      <div className="mb-6 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50 p-4 flex items-center gap-3">
        <Crown className="w-5 h-5 text-violet-600 shrink-0" />
        <div>
          <p className="text-sm font-semibold text-violet-900">Pathway subscription active</p>
          <p className="text-xs text-violet-700 mt-0.5">
            Unlimited blueprints · priority matching · legal partner directory
          </p>
        </div>
      </div>
    );
  }

  const upgrade = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await startProductCheckout({
        blueprintId: 'hidi_plus',
        blueprintTitle: 'HIDI Pathway Subscription',
        amount: price,
        productType: 'plus',
        successUrl: `${window.location.origin}/dashboard/library?subscription=success`,
        cancelUrl: `${window.location.origin}/dashboard/library?subscription=cancelled`,
      });
      if (result.checkoutUrl || result.url) {
        window.location.href = (result.checkoutUrl || result.url)!;
        return;
      }
      onUpgraded?.();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Upgrade failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mb-6 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-violet-600">
            <Sparkles className="w-3 h-3" />
            Pathway
          </span>
          <p className="text-sm font-semibold text-violet-950 mt-1">
            Unlock all corridors for ${price}/mo
          </p>
          <ul className="mt-2 space-y-1 text-xs text-violet-800">
            <li>• Unlimited access to all corridor blueprints</li>
            <li>• Priority matching with top-rated earners</li>
            <li>• Verified legal partner directory</li>
            <li>• 8-stage pipeline tracking &amp; alerts</li>
          </ul>
        </div>
        <button
          type="button"
          onClick={() => void upgrade()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-700 text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crown className="w-4 h-4" />}
          Upgrade to Pathway
        </button>
      </div>
      {error ? <p className="text-xs text-red-600 mt-2">{error}</p> : null}
    </div>
  );
}
