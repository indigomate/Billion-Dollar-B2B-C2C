import React, { useCallback, useEffect, useState } from "react";
import { getApiUrl, hidiFetch } from "../../lib/api-config";
import { requireBearerHeaders } from "../../lib/auth-token";
import { DataState, EmptyState, PageHeader } from "./shell/ui";

type Submission = {
  id: string;
  earner_id: string;
  full_name?: string | null;
  email?: string | null;
  linkedin_url?: string | null;
  cv_document_url?: string | null;
  calendly_url?: string | null;
  bio?: string | null;
  status: string;
  rejection_reason?: string | null;
  created_at?: string;
};

export function AdminVerificationDashboard({ embedded = false }: { embedded?: boolean }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Submission[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"pending" | "all">("pending");
  const [rejectReason, setRejectReason] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const path =
        statusFilter === "pending"
          ? "/api/verification/admin/pending"
          : "/api/verification/admin/all";
      const res = await hidiFetch(getApiUrl(path), {
        headers: await requireBearerHeaders(false),
      });
      if (!res.ok) throw new Error("Failed to load verifications");
      const data = await res.json();
      setRows(data.submissions || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const review = async (id: string, status: "approved" | "rejected") => {
    setBusyId(id);
    try {
      const res = await hidiFetch(getApiUrl(`/api/verification/admin/${id}`), {
        method: "PATCH",
        headers: await requireBearerHeaders(),
        body: JSON.stringify({
          status,
          rejection_reason: status === "rejected" ? rejectReason[id] || "Does not meet verification criteria" : undefined,
        }),
      });
      if (!res.ok) throw new Error("Review failed");
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Review failed");
    } finally {
      setBusyId(null);
    }
  };

  const body = (
    <>
      <PageHeader
        title="Earner verification queue"
        description="Approve badge requests after reviewing LinkedIn / CV evidence."
        actions={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "pending" | "all")}
            className="text-xs font-semibold border border-[var(--hidi-border)] rounded-lg px-3 py-2 bg-white cursor-pointer"
          >
            <option value="pending">Pending only</option>
            <option value="all">All submissions</option>
          </select>
        }
      />
      <DataState loading={loading} error={error} onRetry={load}>
        {rows.length === 0 ? (
          <EmptyState
            title="No submissions"
            description="Earners will appear here after they request verification."
          />
        ) : (
          <ul className="space-y-4">
            {rows.map((r) => (
              <li
                key={r.id}
                className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{r.full_name || "Earner"}</p>
                    <p className="text-xs text-gray-500">{r.email}</p>
                    <p className="text-[10px] uppercase tracking-wider text-gray-400 mt-1">{r.status}</p>
                  </div>
                  {r.status === "pending" ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => review(r.id, "approved")}
                        className="px-3 py-2 rounded-lg bg-[var(--hidi-teal)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => review(r.id, "rejected")}
                        className="px-3 py-2 rounded-lg border border-red-200 text-red-600 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  ) : null}
                </div>
                {r.status === "pending" ? (
                  <input
                    type="text"
                    placeholder="Rejection reason (optional)"
                    value={rejectReason[r.id] || ""}
                    onChange={(e) => setRejectReason((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    className="w-full text-xs border border-[var(--hidi-border)] rounded-lg px-3 py-2"
                  />
                ) : r.rejection_reason ? (
                  <p className="text-xs text-red-600">Rejected: {r.rejection_reason}</p>
                ) : null}
                {r.bio ? <p className="text-sm text-gray-600 leading-relaxed">{r.bio}</p> : null}
                <div className="flex flex-wrap gap-3 text-xs">
                  {r.linkedin_url ? (
                    <a
                      href={r.linkedin_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[var(--hidi-teal)] font-semibold"
                    >
                      LinkedIn
                    </a>
                  ) : null}
                  {r.cv_document_url ? (
                    <a
                      href={r.cv_document_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[var(--hidi-teal)] font-semibold"
                    >
                      CV / Doc
                    </a>
                  ) : null}
                  {r.calendly_url ? (
                    <a
                      href={r.calendly_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[var(--hidi-teal)] font-semibold"
                    >
                      Calendly
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </>
  );

  if (embedded) return body;
  return <div className="max-w-4xl mx-auto px-4 py-8">{body}</div>;
}
