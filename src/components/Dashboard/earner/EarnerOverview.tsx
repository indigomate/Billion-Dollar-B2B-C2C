import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchEarningsSummary, fetchMyBlueprints, fetchEngagementsByRole, fetchEarnerBuyers } from "../../../lib/db-service";
import { useAuth } from "../../../hooks/useAuth";
import { DataState, PageHeader, StatCard } from "../shell/ui";
import { EARNER_PAYOUT } from "../../../config/pricing";

export function EarnerOverview() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    gross_cents: 0,
    held_cents: 0,
    available_cents: 0,
    platform_fee_cents: 0,
    sales_count: 0,
  });
  const [bpCount, setBpCount] = useState(0);
  const [queueCount, setQueueCount] = useState(0);
  const [buyerCount, setBuyerCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [earn, bps, queue, buyers] = await Promise.all([
        fetchEarningsSummary(),
        fetchMyBlueprints(),
        profile?.uid ? fetchEngagementsByRole(profile.uid, "earner") : Promise.resolve([]),
        fetchEarnerBuyers().catch(() => ({ buyers: [] as { seeker_id: string }[], pipeline_stages: [] })),
      ]);
      setSummary(earn);
      setBpCount(bps.length);
      setQueueCount(queue.length);
      setBuyerCount(buyers.buyers.length);
    } catch (e: any) {
      setError(e?.message || "Failed to load earnings");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Earnings overview"
        description="Volume-tiered share of charged amount, after hold-back."
        actions={
          <Link
            to="/dashboard/payouts"
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold"
          >
            Request payout
          </Link>
        }
      />

      <DataState loading={loading} error={error} onRetry={load}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Gross sales" value={`$${(summary.gross_cents / 100).toFixed(2)}`} />
          <StatCard label="In escrow" value={`$${(summary.held_cents / 100).toFixed(2)}`} />
          <StatCard
            label="Available"
            value={`$${(summary.available_cents / 100).toFixed(2)}`}
            hint="Released minus payouts"
          />
          <StatCard
            label="Platform fees"
            value={`$${(summary.platform_fee_cents / 100).toFixed(2)}`}
            hint={`Volume-tiered · earners keep ${EARNER_PAYOUT.tier1Bps / 100}–${EARNER_PAYOUT.tier3Bps / 100}%`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <StatCard label="Sales" value={String(summary.sales_count)} />
          <StatCard label="Blueprints" value={String(bpCount)} />
          <StatCard label="Buyers to guide" value={String(buyerCount)} hint="Blueprint purchasers" />
          <StatCard label="Queue" value={String(queueCount)} hint="Active seeker engagements" />
        </div>
      </DataState>
    </div>
  );
}
