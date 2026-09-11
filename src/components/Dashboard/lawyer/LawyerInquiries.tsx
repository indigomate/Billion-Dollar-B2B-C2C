import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchInquiries,
  startConversation,
  updateInquiryStatus,
} from "../../../lib/db-service";
import { PIPELINE_STAGE_LABELS } from "../../../lib/blueprint-workspace-utils";
import {
  corridorLoopLabel,
  isLegalHandoffStage,
  legalNextAction,
  sortLegalInquiriesByAttention,
} from "../../../lib/corridor-loop";
import { navigate } from "../../../App";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

type Inquiry = {
  id: string;
  seeker_id: string;
  seeker_name?: string | null;
  seeker_email?: string | null;
  corridor?: string | null;
  subject?: string | null;
  message: string;
  status: string;
  pipeline_stage?: string | null;
  created_at?: string;
};

export function LawyerInquiries() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<Inquiry[]>([]);
  const [actingId, setActingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchInquiries();
      setItems(data.inquiries || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load inquiries");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const ranked = useMemo(() => sortLegalInquiriesByAttention(items), [items]);

  const setStatus = async (inq: Inquiry, status: "accepted" | "declined" | "closed") => {
    setActingId(inq.id);
    setError(null);
    try {
      await updateInquiryStatus(inq.id, status);
      if (status === "accepted" && inq.seeker_id) {
        const convo = await startConversation(
          inq.seeker_id,
          inq.subject || "Counsel inquiry"
        );
        navigate(`/dashboard/messages?c=${convo.id}`);
        return;
      }
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setActingId(null);
    }
  };

  const openChat = async (inq: Inquiry) => {
    try {
      const convo = await startConversation(inq.seeker_id, inq.subject || "Counsel inquiry");
      navigate(`/dashboard/messages?c=${convo.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not open chat");
    }
  };

  return (
    <div>
      <PageHeader
        title="Inbound inquiries"
        description="Accept seekers on the same corridor pipeline they share with their earner. Offer and visa stages are yours."
      />

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={ranked.length === 0}
        empty={
          <EmptyState
            title="No inquiries yet"
            description="When seekers request counsel from Home or Mentors, they appear here with their pipeline stage."
          />
        }
      >
        <ul className="space-y-3">
          {ranked.map((inq) => {
            const playbook = legalNextAction(inq);
            const handoff = isLegalHandoffStage(inq.pipeline_stage);
            return (
              <li
                key={inq.id}
                className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">
                      {inq.subject || "Counsel inquiry"}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {inq.seeker_name || inq.seeker_email || "Seeker"} ·{" "}
                      {inq.corridor || "General"} ·{" "}
                      {PIPELINE_STAGE_LABELS[inq.pipeline_stage || ""] || "Stage unknown"} ·{" "}
                      {corridorLoopLabel(inq.pipeline_stage)}
                      {inq.created_at ? ` · ${new Date(inq.created_at).toLocaleDateString()}` : ""}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-gray-100">
                    {inq.status}
                  </span>
                </div>
                <p className={`text-xs font-semibold ${handoff ? "text-teal-800" : "text-amber-800"}`}>
                  {playbook.body}
                </p>
                <p className="text-sm text-gray-700 leading-relaxed">{inq.message}</p>
                {inq.status === "open" ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={actingId === inq.id}
                      onClick={() => setStatus(inq, "accepted")}
                      className="px-3 py-2 rounded-lg bg-[var(--hidi-teal)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Accept & message
                    </button>
                    <button
                      type="button"
                      disabled={actingId === inq.id}
                      onClick={() => setStatus(inq, "declined")}
                      className="px-3 py-2 rounded-lg border border-[var(--hidi-border)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                ) : inq.status === "accepted" ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openChat(inq)}
                      className="px-3 py-2 rounded-lg bg-[var(--hidi-teal)] text-white text-xs font-semibold cursor-pointer"
                    >
                      Open messages
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatus(inq, "closed")}
                      className="px-3 py-2 rounded-lg border border-[var(--hidi-border)] text-xs font-semibold cursor-pointer"
                    >
                      Mark closed
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </DataState>
    </div>
  );
}
