import React, { useCallback, useEffect, useState } from "react";
import {
  fetchInquiries,
  startConversation,
  updateInquiryStatus,
} from "../../../lib/db-service";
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
    } catch (e: any) {
      setError(e?.message || "Failed to load inquiries");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
    } catch (e: any) {
      setError(e?.message || "Update failed");
    } finally {
      setActingId(null);
    }
  };

  const openChat = async (inq: Inquiry) => {
    try {
      const convo = await startConversation(inq.seeker_id, inq.subject || "Counsel inquiry");
      navigate(`/dashboard/messages?c=${convo.id}`);
    } catch (e: any) {
      setError(e?.message || "Could not open chat");
    }
  };

  return (
    <div>
      <PageHeader
        title="Inbound inquiries"
        description="Accept or decline seeker requests for corridor counsel."
      />

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={items.length === 0}
        empty={
          <EmptyState
            title="No inquiries yet"
            description="When seekers request counsel, their messages appear here."
          />
        }
      >
        <ul className="space-y-3">
          {items.map((inq) => (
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
                    {inq.created_at ? new Date(inq.created_at).toLocaleDateString() : ""}
                  </p>
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-gray-100">
                  {inq.status}
                </span>
              </div>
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
          ))}
        </ul>
      </DataState>
    </div>
  );
}
