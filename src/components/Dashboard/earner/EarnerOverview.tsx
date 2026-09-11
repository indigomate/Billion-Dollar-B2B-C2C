import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Users } from "lucide-react";
import {
  EarnerBuyerSummary,
  PIPELINE_STAGES,
  fetchEarningsSummary,
  fetchMyBlueprints,
  fetchEngagementsByRole,
  fetchEarnerBuyers,
} from "../../../lib/db-service";
import { PIPELINE_STAGE_LABELS } from "../../../lib/blueprint-workspace-utils";
import {
  corridorLoopLabel,
  earnerNextAction,
  isLegalHandoffStage,
  pickNextEarnerBuyer,
  sortEarnerBuyersByAttention,
} from "../../../lib/corridor-loop";
import { useAuth } from "../../../hooks/useAuth";
import { DataState, EmptyState, PageHeader, StatCard } from "../shell/ui";
import { EARNER_PAYOUT } from "../../../config/pricing";
import { asPipelineStage, pipelineStageShortLabel } from "../../../lib/corridor-profile";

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
  const [buyers, setBuyers] = useState<EarnerBuyerSummary[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [earn, bps, queue, buyerRes] = await Promise.all([
        fetchEarningsSummary(),
        fetchMyBlueprints(),
        profile?.uid ? fetchEngagementsByRole(profile.uid, "earner") : Promise.resolve([]),
        fetchEarnerBuyers().catch(() => ({ buyers: [] as EarnerBuyerSummary[], pipeline_stages: [] })),
      ]);
      setSummary(earn);
      setBpCount(bps.length);
      setQueueCount(queue.length);
      setBuyers(buyerRes.buyers);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load desk");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid]);

  useEffect(() => {
    load();
  }, [load]);

  const nextBuyer = useMemo(() => pickNextEarnerBuyer(buyers), [buyers]);
  const nextAction = nextBuyer ? earnerNextAction(nextBuyer) : null;
  const attentionList = useMemo(() => sortEarnerBuyersByAttention(buyers).slice(0, 4), [buyers]);
  const stage = asPipelineStage(nextBuyer?.pipeline_stage);

  return (
    <div>
      <PageHeader
        title="Corridor desk"
        description="Keep seekers moving on the same 8-stage pipeline they see on Home. You coach the hunt — licensed counsel files the visa."
        actions={
          <Link
            to="/dashboard/seekers"
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold"
          >
            Guide seekers
          </Link>
        }
      />

      <DataState loading={loading} error={error} onRetry={load}>
        {nextBuyer && nextAction ? (
          <section className="rounded-[1.75rem] bg-gradient-to-br from-[var(--hidi-slate)] via-[#163845] to-[var(--hidi-teal)] text-white p-6 sm:p-8 mb-6">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300 mb-1.5">
              Do this next
            </p>
            <h2 className="text-lg sm:text-xl font-display">{nextAction.title}</h2>
            <p className="mt-1.5 text-sm text-white/75 max-w-xl leading-relaxed">{nextAction.body}</p>
            <p className="mt-3 text-xs text-white/60">
              {nextBuyer.blueprint_title} · {nextBuyer.destination_country} ·{" "}
              {PIPELINE_STAGE_LABELS[nextBuyer.pipeline_stage] || nextBuyer.pipeline_stage} ·{" "}
              {corridorLoopLabel(nextBuyer.pipeline_stage)}
            </p>
            <Link
              to={`/dashboard/seekers/${nextBuyer.seeker_id}/${nextBuyer.blueprint_id}`}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-400 text-[var(--hidi-slate)] text-sm font-bold hover:bg-emerald-300"
            >
              <Users className="w-4 h-4" />
              Guide {nextBuyer.seeker_name}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </section>
        ) : (
          <div className="mb-6">
            <EmptyState
              title="No seekers on your corridor yet"
              description="When someone unlocks a blueprint, they appear here with the same pipeline stages they see on Home."
              action={
                <Link
                  to="/dashboard/blueprints"
                  className="px-4 py-2 rounded-lg bg-[var(--hidi-slate)] text-white text-sm font-semibold"
                >
                  Open my blueprints
                </Link>
              }
            />
          </div>
        )}

        {nextBuyer ? (
          <ol className="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-1 px-1">
            {PIPELINE_STAGES.map((item, idx) => {
              const currentIdx = PIPELINE_STAGES.indexOf(stage);
              const done = idx < currentIdx;
              const current = item === stage;
              const legal = isLegalHandoffStage(item);
              return (
                <li
                  key={item}
                  className={`shrink-0 min-w-[5.5rem] rounded-2xl border px-3 py-2.5 ${
                    current
                      ? "bg-[var(--hidi-slate)] text-white border-[var(--hidi-slate)]"
                      : done
                        ? "bg-emerald-50 border-emerald-100 text-emerald-900"
                        : "bg-white border-[var(--hidi-border)] text-gray-500"
                  }`}
                >
                  <p className="text-[10px] font-mono font-bold opacity-70">{String(idx + 1).padStart(2, "0")}</p>
                  <p className="text-xs font-semibold mt-0.5">{pipelineStageShortLabel(item)}</p>
                  {legal ? (
                    <p className={`text-[9px] mt-1 font-semibold uppercase tracking-wider ${current ? "text-emerald-200" : "text-gray-400"}`}>
                      Counsel
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : null}

        {attentionList.length > 0 ? (
          <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-display">Seekers who need you</h2>
              <Link to="/dashboard/seekers" className="text-xs font-semibold text-[var(--hidi-teal)]">
                All buyers
              </Link>
            </div>
            <ul className="space-y-3">
              {attentionList.map((b) => (
                <li key={`${b.seeker_id}-${b.blueprint_id}`} className="flex items-start justify-between gap-3 py-2 border-b border-gray-100 last:border-0">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--hidi-slate)]">{b.seeker_name}</p>
                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                      {PIPELINE_STAGE_LABELS[b.pipeline_stage] || b.pipeline_stage} · {b.blueprint_title}
                      {b.guidance_count === 0 ? " · Needs first guidance" : ""}
                    </p>
                  </div>
                  <Link
                    to={`/dashboard/seekers/${b.seeker_id}/${b.blueprint_id}`}
                    className="text-xs font-semibold text-[var(--hidi-teal)] shrink-0"
                  >
                    Guide →
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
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
          <StatCard label="Buyers to guide" value={String(buyers.length)} hint="Same corridor loop as seekers" />
          <StatCard label="Consultations" value={String(queueCount)} hint="Booked 1-on-1s" />
        </div>
      </DataState>
    </div>
  );
}
