import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import {
  Engagement,
  PIPELINE_STAGES,
  fetchEngagementsByRole,
  startConversation,
  updateMilestoneAndFeedback,
} from "../../../lib/db-service";
import { PIPELINE_STAGE_LABELS } from "../../../lib/blueprint-workspace-utils";
import { navigate } from "../../../App";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

export function EarnerQueue() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<Engagement[]>([]);

  const load = useCallback(async () => {
    if (!profile?.uid) return;
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchEngagementsByRole(profile.uid, "earner"));
    } catch (e: any) {
      setError(e?.message || "Failed to load queue");
    } finally {
      setLoading(false);
    }
  }, [profile?.uid]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStage = async (eng: Engagement, stage: string) => {
    try {
      await updateMilestoneAndFeedback(
        eng.engagement_id,
        eng.milestone_status || "application_submitted",
        undefined,
        undefined,
        stage
      );
      await load();
    } catch (e: any) {
      setError(e?.message || "Failed to update");
    }
  };

  const messageSeeker = async (seekerId: string) => {
    try {
      const convo = await startConversation(seekerId, "Consultation chat");
      navigate(`/dashboard/messages?c=${convo.id}`);
    } catch (e: any) {
      setError(e?.message || "Could not open chat");
    }
  };

  return (
    <div>
      <PageHeader
        title="Seeker consultations"
        description="Advance the same pipeline seekers see on Home. Visa stages belong to licensed counsel — earners do not file."
        actions={
          <Link
            to="/dashboard/seekers"
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold"
          >
            Guide blueprint buyers
          </Link>
        }
      />

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={items.length === 0}
        empty={
          <EmptyState
            title="Queue is empty"
            description="When seekers book you, their consultations appear here."
          />
        }
      >
        <ul className="space-y-3">
          {items.map((eng) => (
            <li
              key={eng.engagement_id}
              className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">
                    {eng.seeker_name || "Seeker"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {eng.booking_type || "Consultation"} ·{" "}
                    {PIPELINE_STAGE_LABELS[eng.pipeline_stage || ""] ||
                      (eng.pipeline_stage || "corridor_match").replace(/_/g, " ")}{" "}
                    · {eng.created_at ? new Date(eng.created_at).toLocaleDateString() : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {eng.blueprint_id ? (
                    <Link
                      to={`/dashboard/seekers/${eng.seeker_id}/${eng.blueprint_id}`}
                      className="text-xs font-semibold text-[var(--hidi-teal)]"
                    >
                      Guide seeker
                    </Link>
                  ) : null}
                  {eng.scheduling_url ? (
                    <a
                      href={eng.scheduling_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-[var(--hidi-teal)]"
                    >
                      Open link
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => messageSeeker(eng.seeker_id)}
                    className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
                  >
                    Message
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-semibold text-gray-500">Pipeline stage</label>
                <select
                  value={eng.pipeline_stage || "corridor_match"}
                  onChange={(e) => updateStage(eng, e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--hidi-border)] text-xs"
                >
                  {PIPELINE_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>
            </li>
          ))}
        </ul>
      </DataState>
    </div>
  );
}
