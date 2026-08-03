import React, { useCallback, useEffect, useState } from "react";
import { adminUpdatePayout, fetchAdminPendingPayouts } from "../../lib/db-service";
import { navigate } from "../../App";
import { useAuth } from "../../hooks/useAuth";
import { DataState, EmptyState, PageHeader } from "./shell/ui";
import { HidiLogo } from "../ui/HidiLogo";

export function AdminPayoutsDashboard() {
  const { signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payouts, setPayouts] = useState<
    {
      id: string;
      earner_id: string;
      earner_name?: string | null;
      earner_email?: string | null;
      amount: number;
      status: string;
      created_at?: string;
    }[]
  >([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPayouts(await fetchAdminPendingPayouts());
    } catch (e: any) {
      setError(e?.message || "Failed to load payouts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (id: string, status: string, force_transfer?: boolean) => {
    try {
      await adminUpdatePayout(id, status, { force_transfer });
      await load();
    } catch (e: any) {
      setError(e?.message || "Update failed");
    }
  };

  return (
    <div className="min-h-screen bg-[var(--hidi-surface)] text-[var(--hidi-slate)]">
      <header className="bg-white border-b border-[var(--hidi-border)] px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <HidiLogo size="md" />
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--hidi-teal)]">
            Admin · Payouts
          </span>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate("/admin/verification")}
            className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
          >
            Verification
          </button>
          <button
            type="button"
            onClick={() => navigate("/admin/waitlist")}
            className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
          >
            Waitlist
          </button>
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="text-xs font-semibold text-gray-500 cursor-pointer"
          >
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => signOut()}
            className="text-xs font-semibold text-gray-500 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="max-w-4xl mx-auto px-4 py-8">
        <PageHeader
          title="Pending payouts"
          description="Mark paid, reject, or force a Stripe Connect transfer."
        />
        <DataState
          loading={loading}
          error={error}
          onRetry={load}
          isEmpty={payouts.length === 0}
          empty={<EmptyState title="No pending payouts" />}
        >
          <ul className="space-y-3">
            {payouts.map((p) => (
              <li
                key={p.id}
                className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold">${p.amount.toFixed(2)}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {p.earner_name || p.earner_email || "Earner"} · {p.status} ·{" "}
                    {p.created_at ? new Date(p.created_at).toLocaleString() : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => act(p.id, "paid", true)}
                    className="px-3 py-2 rounded-lg bg-[var(--hidi-teal)] text-white text-xs font-semibold cursor-pointer"
                  >
                    Pay via Connect
                  </button>
                  <button
                    type="button"
                    onClick={() => act(p.id, "paid")}
                    className="px-3 py-2 rounded-lg border border-[var(--hidi-border)] text-xs font-semibold cursor-pointer"
                  >
                    Mark paid
                  </button>
                  <button
                    type="button"
                    onClick={() => act(p.id, "rejected")}
                    className="px-3 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </DataState>
      </main>
    </div>
  );
}
