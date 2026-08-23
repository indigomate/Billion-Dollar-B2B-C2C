import React, { useCallback, useEffect, useState } from "react";
import {
  adminUpdatePayout,
  fetchAdminPendingPayouts,
  fetchAdminPayoutHistory,
} from "../../lib/db-service";
import { DataState, EmptyState, PageHeader } from "./shell/ui";

type PayoutRow = {
  id: string;
  earner_id: string;
  earner_name?: string | null;
  earner_email?: string | null;
  amount: number;
  status: string;
  created_at?: string;
  stripe_connect_account_id?: string | null;
};

export function AdminPayoutsDashboard({ embedded = false }: { embedded?: boolean }) {
  const [tab, setTab] = useState<"pending" | "history">("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows =
        tab === "pending" ? await fetchAdminPendingPayouts() : await fetchAdminPayoutHistory();
      setPayouts(rows);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load payouts");
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (id: string, status: string, force_transfer?: boolean) => {
    try {
      await adminUpdatePayout(id, status, { force_transfer });
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Update failed");
    }
  };

  const body = (
    <>
      <PageHeader
        title="Payouts"
        description="Mark paid, reject, or force a Stripe Connect transfer."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("pending")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === "pending"
                  ? "bg-[var(--hidi-slate)] text-white"
                  : "border border-[var(--hidi-border)]"
              }`}
            >
              Pending
            </button>
            <button
              type="button"
              onClick={() => setTab("history")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === "history"
                  ? "bg-[var(--hidi-slate)] text-white"
                  : "border border-[var(--hidi-border)]"
              }`}
            >
              History
            </button>
          </div>
        }
      />
      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={payouts.length === 0}
        empty={<EmptyState title={tab === "pending" ? "No pending payouts" : "No payout history"} />}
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
                {p.stripe_connect_account_id ? (
                  <p className="text-[10px] text-gray-400 mt-1">Connect: {p.stripe_connect_account_id}</p>
                ) : (
                  <p className="text-[10px] text-amber-600 mt-1">No Stripe Connect account</p>
                )}
              </div>
              {tab === "pending" ? (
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
              ) : null}
            </li>
          ))}
        </ul>
      </DataState>
    </>
  );

  if (embedded) return body;
  return <div className="max-w-4xl mx-auto px-4 py-8">{body}</div>;
}
