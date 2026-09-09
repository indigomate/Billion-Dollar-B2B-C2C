import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import {
  Engagement,
  IntroRequest,
  PIPELINE_STAGES,
  fetchEngagementsByRole,
  fetchIntroRequests,
  startConversation,
  updateIntroRequest,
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
  const [intros, setIntros] = useState<IntroRequest[]>([]);

  const load = useCallback(async () => {
    if (!profile?.uid) return;
    setLoading(true);
    setError(null);
    try {
      const [queue, introData] = await Promise.all([
        fetchEngagementsByRole(profile.uid, "earner"),
        fetchIntroRequests().catch(() => ({ intro_requests: [] as IntroRequest[] })),
      ]);
      setItems(queue);
      setIntros(introData.intro_requests || []);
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

  const respondIntro = async (id: string, status: "accepted" | "declined") => {
    try {
      const updated = await updateIntroRequest(id, status);
      await load();
      if (status === "accepted") {
        const convo = await startConversation(updated.seeker_id, `Intro: ${updated.goal}`);
        navigate(`/dashboard/messages?c=${convo.id}`);
      }
    } catch (e: any) {
      setError(e?.message || "Could not update intro request");
    }
  };

  const openIntros = intros.filter((r) => r.status === "open");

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
        description="Accept intro requests, manage booked seekers, and advance pipeline stages."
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
        isEmpty={items.length === 0 && openIntros.length === 0}
        empty={
          <EmptyState
            title="Queue is empty"
            description="When seekers book a paid consultation or request an intro, they appear here."
          />
        }
      >
        {openIntros.length > 0 ? (
          <div className="mb-6">
            <h2 className="text-sm font-semibold mb-3">Intro requests</h2>
            <ul className="space-y-3">
              {openIntros.map((req) => (
                <li
                  key={req.id}
                  className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 space-y-3"
                >
                  <div>
                    <p className="text-sm font-semibold">{req.seeker_name || "Seeker"}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {req.goal}
                      {req.corridor ? ` · ${req.corridor}` : ""}
                    </p>
                    <p className="text-sm text-gray-700 mt-2 whitespace-pre-wrap">{req.brief}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void respondIntro(req.id, "accepted")}
                      className="px-3 py-2 rounded-xl bg-[var(--hidi-teal)] text-white text-xs font-semibold cursor-pointer"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => void respondIntro(req.id, "declined")}
                      className="px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-xs font-semibold cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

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
