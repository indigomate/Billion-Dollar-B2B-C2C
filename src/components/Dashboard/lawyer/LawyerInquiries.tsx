import React, { useCallback, useEffect, useState } from "react";
import { fetchInquiries, updateInquiryStatus } from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

type Inquiry = {
  id: string;
  seeker_id: string;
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

  const setStatus = async (id: string, status: "accepted" | "declined" | "closed") => {
    try {
      await updateInquiryStatus(id, status);
      await load();
    } catch (e: any) {
      setError(e?.message || "Update failed");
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
                    Seeker {inq.seeker_id.slice(0, 10)}… · {inq.corridor || "General"} ·{" "}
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
                    onClick={() => setStatus(inq.id, "accepted")}
                    className="px-3 py-2 rounded-lg bg-[var(--hidi-teal)] text-white text-xs font-semibold cursor-pointer"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus(inq.id, "declined")}
                    className="px-3 py-2 rounded-lg border border-[var(--hidi-border)] text-xs font-semibold cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              ) : inq.status === "accepted" ? (
                <button
                  type="button"
                  onClick={() => setStatus(inq.id, "closed")}
                  className="px-3 py-2 rounded-lg border border-[var(--hidi-border)] text-xs font-semibold cursor-pointer"
                >
                  Mark closed
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </DataState>
    </div>
  );
}
