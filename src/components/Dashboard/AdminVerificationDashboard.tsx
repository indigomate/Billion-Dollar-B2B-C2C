import React, { useCallback, useEffect, useState } from "react";
import { navigate } from "../../App";
import { getApiUrl } from "../../lib/api-config";
import { auth } from "../../lib/supabaseClient";
import { HidiLogo } from "../ui/HidiLogo";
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
  created_at?: string;
};

export function AdminVerificationDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Submission[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch(getApiUrl("/api/verification/admin/pending"), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Failed to load pending verifications");
      const data = await res.json();
      setRows(data.submissions || []);
    } catch (e: any) {
      setError(e?.message || "Load failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const review = async (id: string, status: "approved" | "rejected") => {
    setBusyId(id);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch(getApiUrl(`/api/verification/admin/${id}`), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Review failed");
      await load();
    } catch (e: any) {
      setError(e?.message || "Review failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--hidi-surface)] text-[var(--hidi-slate)]">
      <header className="bg-white border-b border-[var(--hidi-border)] px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <HidiLogo size="md" />
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--hidi-teal)]">
            Admin · Verification
          </span>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate("/admin/waitlist")}
            className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
          >
            Waitlist
          </button>
          <button
            type="button"
            onClick={() => navigate("/admin/payouts")}
            className="text-xs font-semibold text-gray-500 cursor-pointer"
          >
            Payouts
          </button>
        </div>
      </header>
      <main className="max-w-4xl mx-auto px-4 py-8">
        <PageHeader
          title="Earner verification queue"
          description="Approve badge requests after reviewing LinkedIn / CV evidence."
        />
        <DataState loading={loading} error={error} onRetry={load}>
          {rows.length === 0 ? (
            <EmptyState title="No pending submissions" description="Earners will appear here after they request verification." />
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
                      <p className="text-[10px] text-gray-400 mt-1 font-mono">{r.earner_id}</p>
                    </div>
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
                  </div>
                  {r.bio ? <p className="text-sm text-gray-600 leading-relaxed">{r.bio}</p> : null}
                  <div className="flex flex-wrap gap-3 text-xs">
                    {r.linkedin_url ? (
                      <a href={r.linkedin_url} target="_blank" rel="noreferrer" className="text-[var(--hidi-teal)] font-semibold">
                        LinkedIn
                      </a>
                    ) : null}
                    {r.cv_document_url ? (
                      <a href={r.cv_document_url} target="_blank" rel="noreferrer" className="text-[var(--hidi-teal)] font-semibold">
                        CV / Doc
                      </a>
                    ) : null}
                    {r.calendly_url ? (
                      <a href={r.calendly_url} target="_blank" rel="noreferrer" className="text-[var(--hidi-teal)] font-semibold">
                        Calendly
                      </a>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DataState>
      </main>
    </div>
  );
}
