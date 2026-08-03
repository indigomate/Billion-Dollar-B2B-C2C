import React, { useCallback, useEffect, useState } from "react";
import {
  fetchPayoutSummary,
  fetchPayouts,
  requestPayout,
  startConnectOnboarding,
} from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader, StatCard } from "../shell/ui";

export function EarnerPayouts() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    available_cents: 0,
    held_cents: 0,
    paid_out_cents: 0,
    pending_payout_cents: 0,
    available: 0,
    connect_ready: false,
  });
  const [payouts, setPayouts] = useState<
    { id: string; amount: number; status: string; created_at?: string }[]
  >([]);
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, list] = await Promise.all([fetchPayoutSummary(), fetchPayouts()]);
      setSummary({
        ...s,
        connect_ready: Boolean((s as any).connect_ready),
      });
      setPayouts(list);
    } catch (e: any) {
      setError(e?.message || "Failed to load payouts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const dollars = Number(amount);
    if (!dollars || dollars <= 0) return;
    setSubmitting(true);
    setError(null);
    try {
      await requestPayout(Math.round(dollars * 100));
      setAmount("");
      await load();
    } catch (err: any) {
      setError(err?.message || "Payout request failed");
    } finally {
      setSubmitting(false);
    }
  };

  const connect = async () => {
    setConnecting(true);
    setError(null);
    try {
      const { url } = await startConnectOnboarding();
      window.location.href = url;
    } catch (err: any) {
      setError(err?.message || "Could not start Stripe Connect");
      setConnecting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Payouts"
        description="Connect Stripe Express for automatic transfers, or request payouts for admin processing."
        actions={
          <button
            type="button"
            onClick={connect}
            disabled={connecting}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] bg-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {connecting
              ? "Opening Stripe…"
              : summary.connect_ready
                ? "Manage Connect account"
                : "Connect Stripe"}
          </button>
        }
      />

      <DataState loading={loading} error={error} onRetry={load}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <StatCard label="Available" value={`$${(summary.available_cents / 100).toFixed(2)}`} />
          <StatCard label="Held in escrow" value={`$${(summary.held_cents / 100).toFixed(2)}`} />
          <StatCard label="Paid out" value={`$${(summary.paid_out_cents / 100).toFixed(2)}`} />
        </div>

        {!summary.connect_ready ? (
          <p className="mb-6 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            Link a Stripe Connect account to enable automatic payouts. Until then, requests stay
            pending for admin approval.
          </p>
        ) : (
          <p className="mb-6 text-sm text-[var(--hidi-teal)] bg-[var(--hidi-teal)]/5 border border-[var(--hidi-teal)]/20 rounded-xl px-4 py-3">
            Stripe Connect linked — eligible requests transfer automatically when balance allows.
          </p>
        )}

        <form
          onSubmit={submit}
          className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 mb-8 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="number"
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount (USD)"
            className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
          <button
            type="submit"
            disabled={submitting || summary.available_cents <= 0}
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Submitting…" : "Request payout"}
          </button>
        </form>

        <h2 className="text-xl font-display mb-4">History</h2>
        {payouts.length === 0 ? (
          <EmptyState
            title="No payout requests"
            description="Available balance unlocks after escrow release."
          />
        ) : (
          <ul className="bg-white border border-[var(--hidi-border)] rounded-2xl divide-y divide-gray-100">
            {payouts.map((p) => (
              <li key={p.id} className="px-5 py-4 flex justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">${p.amount.toFixed(2)}</p>
                  <p className="text-xs text-gray-500">
                    {p.created_at ? new Date(p.created_at).toLocaleString() : ""}
                  </p>
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider self-center">
                  {p.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </div>
  );
}
