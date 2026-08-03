import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import {
  Engagement,
  fetchBlueprintMatches,
  fetchEngagementsByRole,
} from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader, StatCard } from "../shell/ui";

export function SeekerOverview() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [matchRes, engs] = await Promise.all([
        fetchBlueprintMatches(4),
        profile?.uid ? fetchEngagementsByRole(profile.uid, "seeker") : Promise.resolve([]),
      ]);
      setMatches(matchRes.matches || []);
      setRecommendations(matchRes.recommendations || []);
      setEngagements(engs);
    } catch (e: any) {
      setError(e?.message || "Failed to load overview");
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

  return (
    <div>
      <PageHeader
        title={`Welcome${profile?.fullName ? `, ${profile.fullName.split(" ")[0]}` : ""}`}
        description="Matched blueprints from your corridor profile, plus pipeline activity."
        actions={
          <Link
            to="/dashboard/marketplace"
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold hover:opacity-90"
          >
            Browse blueprints
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard label="Corridor" value={corridor} hint={od.visa_route || "Visa route TBD"} />
        <StatCard
          label="Active consultations"
          value={String(engagements.length)}
          hint="Booked with earners"
        />
        <StatCard
          label="Unlocked blueprints"
          value={String(profile?.unlocked_blueprints?.length || 0)}
          hint="In your library"
        />
      </div>

      <DataState loading={loading} error={error} onRetry={load}>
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
                {matches.map((b) => (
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
                    </div>
                    <span className="text-xs font-bold tabular-nums text-[var(--hidi-slate)] shrink-0">
                      {Math.round(b.match_score)}%
                    </span>
                  </li>
                ))}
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
                      Stage: {e.pipeline_stage || e.milestone_status}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {e.booking_type || "Consultation"} ·{" "}
                      {e.created_at ? new Date(e.created_at).toLocaleDateString() : ""}
                    </p>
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
