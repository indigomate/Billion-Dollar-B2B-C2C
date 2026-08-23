import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import {
  Engagement,
  fetchBlueprintMatches,
  fetchEngagementsByRole,
  fetchSpendingSummary,
} from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader, StatCard } from "../shell/ui";

export function SeekerOverview() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    total_spent_cents: 0,
    wallet_balance_cents: 0,
    in_escrow_cents: 0,
    unlocked_count: 0,
    consultation_count: 0,
    active_pipeline_count: 0,
    saved_count: 0,
  });
  const [matches, setMatches] = useState<
    {
      blueprint_id: string;
      title: string;
      role_title?: string | null;
      company_name?: string | null;
      destination_country?: string;
      match_score: number;
      reasons?: string[];
    }[]
  >([]);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [topMatchScore, setTopMatchScore] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [spending, matchRes, engs] = await Promise.all([
        fetchSpendingSummary(),
        fetchBlueprintMatches(4),
        profile?.uid ? fetchEngagementsByRole(profile.uid, "seeker") : Promise.resolve([]),
      ]);
      setSummary(spending);
      setMatches(matchRes.matches || []);
      setRecommendations(matchRes.recommendations || []);
      setEngagements(engs);
      const scores = (matchRes.matches || []).map((m) => m.match_score);
      setTopMatchScore(scores.length ? Math.max(...scores) : null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load overview");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid]);

  useEffect(() => {
    load();
  }, [load]);

  const od = profile?.onboardingData || {};
  const corridor =
    od.origin_country && od.destination_country
      ? `${od.origin_country} → ${od.destination_country}`
      : "Set your corridor in onboarding";
  const unlocked = profile?.unlocked_blueprints || [];

  return (
    <div>
      <PageHeader
        title="Spending overview"
        description="Track unlocks, consultation holds, and wallet credits across your corridor journey."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/dashboard/wallet"
              className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Top up wallet
            </Link>
            <Link
              to="/dashboard/marketplace"
              className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold hover:opacity-90"
            >
              Browse blueprints
            </Link>
          </div>
        }
      />

      <DataState loading={loading} error={error} onRetry={load}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            label="Total spent"
            value={`$${(summary.total_spent_cents / 100).toFixed(2)}`}
            hint="Blueprint unlocks"
          />
          <StatCard
            label="In escrow"
            value={`$${(summary.in_escrow_cents / 100).toFixed(2)}`}
            hint="Consultation holds"
          />
          <StatCard
            label="Wallet balance"
            value={`$${(summary.wallet_balance_cents / 100).toFixed(2)}`}
            hint="Available credits"
          />
          <StatCard
            label="Unlocked blueprints"
            value={String(summary.unlocked_count)}
            hint="In your library"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Consultations" value={String(summary.consultation_count)} />
          <StatCard
            label="Active pipelines"
            value={String(summary.active_pipeline_count)}
            hint="In progress"
          />
          <StatCard label="Saved bookmarks" value={String(summary.saved_count)} />
          <StatCard
            label="Top match score"
            value={topMatchScore != null ? `${Math.round(topMatchScore)}%` : "—"}
            hint={corridor}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display">Matched for you</h2>
              <Link to="/dashboard/marketplace" className="text-xs font-semibold text-[var(--hidi-teal)]">
                Marketplace
              </Link>
            </div>
            {matches.length === 0 ? (
              <EmptyState
                title="No matches yet"
                description="Publish more profile details in onboarding, or wait for earners to add blueprints."
              />
            ) : (
              <ul className="space-y-3">
                {matches.map((b) => {
                  const owned = unlocked.includes(b.blueprint_id);
                  return (
                    <li
                      key={b.blueprint_id}
                      className="flex items-start justify-between gap-3 py-3 border-b border-gray-100 last:border-0"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--hidi-slate)]">
                          {b.title || b.role_title}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {b.company_name || "Company confidential"} · {b.destination_country}
                        </p>
                        {b.reasons?.[0] ? (
                          <p className="text-[11px] text-[var(--hidi-teal)] mt-1">{b.reasons[0]}</p>
                        ) : null}
                        {owned ? (
                          <Link
                            to={`/dashboard/library/${b.blueprint_id}/overview`}
                            className="inline-block mt-2 text-xs font-semibold text-[var(--hidi-teal)]"
                          >
                            Open workspace →
                          </Link>
                        ) : null}
                      </div>
                      <span className="text-xs font-bold tabular-nums text-[var(--hidi-slate)] shrink-0">
                        {Math.round(b.match_score)}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {recommendations.length > 0 ? (
              <ul className="mt-4 space-y-1">
                {recommendations.slice(0, 3).map((r) => (
                  <li key={r} className="text-xs text-gray-600">
                    · {r}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display">Recent consultations</h2>
              <Link
                to="/dashboard/consultations"
                className="text-xs font-semibold text-[var(--hidi-teal)]"
              >
                Manage
              </Link>
            </div>
            {engagements.length === 0 ? (
              <EmptyState
                title="No consultations yet"
                description="Book a 1-on-1 with a corridor earner to start your pipeline."
                action={
                  <Link
                    to="/dashboard/consultations"
                    className="px-4 py-2 rounded-lg bg-[var(--hidi-slate)] text-white text-sm font-semibold"
                  >
                    Book consultation
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-3">
                {engagements.slice(0, 5).map((e) => (
                  <li key={e.engagement_id} className="py-3 border-b border-gray-100 last:border-0">
                    <p className="text-sm font-semibold">
                      {e.earner_name || "Corridor earner"} · {e.pipeline_stage || e.milestone_status}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {e.booking_type || "Consultation"} ·{" "}
                      {e.created_at ? new Date(e.created_at).toLocaleDateString() : ""}
                      {e.escrow_status && e.escrow_status !== "free"
                        ? ` · Escrow ${e.escrow_status.replace(/_/g, " ")}`
                        : ""}
                    </p>
                    <Link
                      to="/dashboard/pipeline"
                      className="inline-block mt-1 text-xs font-semibold text-[var(--hidi-teal)]"
                    >
                      View pipeline →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </DataState>
    </div>
  );
}
