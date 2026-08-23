import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import {
  Engagement,
  PIPELINE_STAGES,
  PipelineStage,
  advanceEngagementPipeline,
  fetchEngagementsByRole,
} from "../../../lib/db-service";
import {
  EARNER_ONLY_STAGES,
  PIPELINE_STAGE_LABELS,
  SEEKER_ADVANCEABLE_STAGES,
  canSeekerAdvancePipeline,
} from "../../../lib/blueprint-workspace-utils";
import { navigate } from "../../../App";
import { DataState, EmptyState, PageHeader } from "../shell/ui";
import { EngagementReviewModal } from "./EngagementReviewModal";

export function SeekerPipeline() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [advancing, setAdvancing] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<Engagement | null>(null);

  const load = useCallback(async () => {
    if (!profile?.uid) return;
    setLoading(true);
    setError(null);
    try {
      const engs = await fetchEngagementsByRole(profile.uid, "seeker");
      setEngagements(engs);
      if (engs[0]) setSelectedId(engs[0].engagement_id);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load pipeline");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid]);

  useEffect(() => {
    load();
  }, [load]);

  const selected = engagements.find((e) => e.engagement_id === selectedId) || engagements[0];
  const currentStage = (selected?.pipeline_stage || "corridor_match") as PipelineStage;
  const currentIndex = Math.max(0, PIPELINE_STAGES.indexOf(currentStage as PipelineStage));

  const nextSeekerStage = PIPELINE_STAGES.find(
    (stage, idx) =>
      idx === currentIndex + 1 && (SEEKER_ADVANCEABLE_STAGES as readonly string[]).includes(stage)
  ) as PipelineStage | undefined;

  const markComplete = async () => {
    if (!selected || !nextSeekerStage) return;
    setAdvancing(selected.engagement_id);
    setError(null);
    try {
      await advanceEngagementPipeline(selected.engagement_id, nextSeekerStage);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not update stage");
    } finally {
      setAdvancing(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Pipeline progress"
        description="Eight-stage placement track from corridor match through visa approval."
        actions={
          selected?.blueprint_id ? (
            <Link
              to={`/dashboard/library/${selected.blueprint_id}/tracker`}
              className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm font-semibold"
            >
              Open workspace tracker
            </Link>
          ) : null
        }
      />

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={engagements.length === 0}
        empty={
          <EmptyState
            title="No active pipeline"
            description="Book a consultation from Consultations to start tracking your placement stages with an earner."
            action={
              <Link
                to="/dashboard/consultations"
                className="px-4 py-2 rounded-lg bg-[var(--hidi-teal)] text-white text-sm font-semibold"
              >
                Book consultation
              </Link>
            }
          />
        }
      >
        {engagements.length > 1 ? (
          <div className="flex flex-wrap gap-2 mb-6">
            {engagements.map((e) => (
              <button
                key={e.engagement_id}
                type="button"
                onClick={() => setSelectedId(e.engagement_id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  selected?.engagement_id === e.engagement_id
                    ? "border-[var(--hidi-teal)] bg-[var(--hidi-teal)]/10 text-[var(--hidi-teal)]"
                    : "border-[var(--hidi-border)] bg-white text-gray-600"
                }`}
              >
                {e.earner_name || e.booking_type || "Engagement"} ·{" "}
                {PIPELINE_STAGE_LABELS[e.pipeline_stage || ""] || e.pipeline_stage || "start"}
              </button>
            ))}
          </div>
        ) : null}

        {selected ? (
          <div className="bg-white border border-[var(--hidi-border)] rounded-2xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="font-semibold text-gray-700">Overall progress</span>
              <span className="text-[var(--hidi-teal)] font-bold">
                Stage {currentIndex + 1} of {PIPELINE_STAGES.length}
              </span>
            </div>
            <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
              <div
                className="h-full bg-[var(--hidi-teal)] transition-all"
                style={{ width: `${((currentIndex + 1) / PIPELINE_STAGES.length) * 100}%` }}
              />
            </div>

            {nextSeekerStage && canSeekerAdvancePipeline(currentStage, nextSeekerStage) ? (
              <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-teal-900">
                  Ready to mark{" "}
                  <strong>{PIPELINE_STAGE_LABELS[nextSeekerStage]}</strong> complete?
                </p>
                <button
                  type="button"
                  onClick={() => void markComplete()}
                  disabled={advancing === selected.engagement_id}
                  className="px-4 py-2 rounded-xl bg-[var(--hidi-teal)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {advancing === selected.engagement_id ? "Updating…" : "Mark complete"}
                </button>
              </div>
            ) : null}

            <ol className="space-y-3">
              {PIPELINE_STAGES.map((stage, idx) => {
                const done = idx <= currentIndex;
                const isCurrent = idx === currentIndex;
                const isSeekerOwned = (SEEKER_ADVANCEABLE_STAGES as readonly string[]).includes(
                  stage
                );
                const isEarnerOwned = (EARNER_ONLY_STAGES as readonly string[]).includes(stage);
                return (
                  <li
                    key={stage}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                      done
                        ? "border-[var(--hidi-teal)]/30 bg-[var(--hidi-teal)]/5"
                        : "border-[var(--hidi-border)]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                          done
                            ? "bg-[var(--hidi-teal)] text-white"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <span className="text-sm font-semibold">
                          {PIPELINE_STAGE_LABELS[stage] || stage}
                        </span>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mt-0.5">
                          {isSeekerOwned ? "You" : isEarnerOwned ? "Earner" : "Shared"}
                        </span>
                      </div>
                    </div>
                    {isCurrent && isEarnerOwned ? (
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-600">
                        Waiting on earner
                      </span>
                    ) : null}
                    {idx === currentIndex + 1 && !done ? (
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                        Next up
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ol>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => navigate(`/dashboard/messages`)}
                className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
              >
                Message earner →
              </button>
              {(selected.pipeline_stage === "visa_approved" || selected.status === "completed") &&
              !selected.review_stars ? (
                <button
                  type="button"
                  onClick={() => setReviewTarget(selected)}
                  className="text-xs font-semibold text-amber-700 cursor-pointer"
                >
                  Leave review →
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </DataState>

      <EngagementReviewModal
        engagementId={reviewTarget?.engagement_id || ""}
        earnerName={reviewTarget?.earner_name}
        open={!!reviewTarget}
        onClose={() => setReviewTarget(null)}
        onSubmitted={load}
      />
    </div>
  );
}
