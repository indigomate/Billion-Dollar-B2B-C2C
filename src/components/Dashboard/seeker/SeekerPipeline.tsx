import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../hooks/useAuth";
import {
  Engagement,
  PIPELINE_STAGES,
  PipelineStage,
  fetchEngagementsByRole,
  updateMilestoneAndFeedback,
} from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

const STAGE_LABELS: Record<string, string> = {
  corridor_match: "Corridor Match",
  one_on_one_call: "1-on-1 Call",
  blueprint_ready: "Blueprint Ready",
  application_submitted: "Application Submitted",
  interviewing: "Interviewing",
  offer: "Offer",
  visa_filed: "Visa Filed",
  visa_approved: "Visa Approved",
};

export function SeekerPipeline() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!profile?.uid) return;
    setLoading(true);
    setError(null);
    try {
      const engs = await fetchEngagementsByRole(profile.uid, "seeker");
      setEngagements(engs);
      if (engs[0]) setSelectedId(engs[0].engagement_id);
    } catch (e: any) {
      setError(e?.message || "Failed to load pipeline");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid]);

  useEffect(() => {
    load();
  }, [load]);

  const selected = engagements.find((e) => e.engagement_id === selectedId) || engagements[0];
  const currentStage = (selected?.pipeline_stage || "corridor_match") as PipelineStage;
  const currentIndex = Math.max(0, PIPELINE_STAGES.indexOf(currentStage as any));

  const advance = async (stage: PipelineStage) => {
    if (!selected) return;
    setSaving(true);
    try {
      await updateMilestoneAndFeedback(
        selected.engagement_id,
        selected.milestone_status || "application_submitted",
        undefined,
        undefined,
        stage
      );
      await load();
    } catch (e: any) {
      setError(e?.message || "Failed to update stage");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Pipeline progress"
        description="Eight-stage placement track from corridor match through visa approval."
      />

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={engagements.length === 0}
        empty={
          <EmptyState
            title="No active pipeline"
            description="Book a consultation from Consultations to start tracking your placement stages with an earner. Engaged seekers you own appear here automatically."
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
                {e.booking_type || "Engagement"} · {e.pipeline_stage || "start"}
              </button>
            ))}
          </div>
        ) : null}

        {selected ? (
          <div className="bg-white border border-[var(--hidi-border)] rounded-2xl p-6 space-y-6">
            <div className="flex items-center justify-between text-sm">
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

            <ol className="space-y-3">
              {PIPELINE_STAGES.map((stage, idx) => {
                const done = idx <= currentIndex;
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
                      <span className="text-sm font-semibold">{STAGE_LABELS[stage] || stage}</span>
                    </div>
                    {idx === currentIndex + 1 ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => advance(stage)}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[var(--hidi-slate)] text-white disabled:opacity-50 cursor-pointer"
                      >
                        Mark complete
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>
        ) : null}
      </DataState>
    </div>
  );
}
