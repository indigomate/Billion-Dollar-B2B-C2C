import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, Circle, Clock, ExternalLink, Loader2 } from "lucide-react";
import {
  ConnectStatus,
  fetchConnectStatus,
  fetchPayoutSummary,
  fetchPayouts,
  requestPayout,
  startConnectOnboarding,
} from "../../../lib/db-service";
import { connectStep, describeConnectRequirements } from "../../../lib/connect-requirements";
import { useAuth } from "../../../hooks/useAuth";
import { EARNER_PAYOUT } from "../../../config/pricing";
import { DataState, EmptyState, PageHeader, StatCard } from "../shell/ui";

type StepState = "done" | "waiting" | "todo";

function Step({ state, title, detail, action }: { state: StepState; title: string; detail: React.ReactNode; action?: React.ReactNode }) {
  const Icon = state === "done" ? CheckCircle2 : state === "waiting" ? Clock : Circle;
  const color = state === "done" ? "text-emerald-600" : state === "waiting" ? "text-amber-600" : "text-gray-300";
  return (
    <li className="flex gap-3 py-3">
      <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${color}`} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[var(--hidi-slate)]">{title}</p>
        <div className="text-xs text-gray-600 mt-0.5 leading-relaxed">{detail}</div>
      </div>
      {action ? <div className="self-center shrink-0">{action}</div> : null}
    </li>
  );
}

const NOT_LINKED: ConnectStatus = { linked: false, payouts_enabled: false, details_submitted: false, requirements: [] };

export function EarnerPayouts() {
  const { refreshProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    available_cents: 0,
    held_cents: 0,
    paid_out_cents: 0,
    pending_payout_cents: 0,
    available: 0,
    gross_cents: 0,
    sales_count: 0,
  });
  const [connect, setConnect] = useState<ConnectStatus>(NOT_LINKED);
  const [payouts, setPayouts] = useState<{ id: string; amount: number; status: string; created_at?: string }[]>([]);
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, list, status] = await Promise.all([
        fetchPayoutSummary(),
        fetchPayouts(),
        fetchConnectStatus().catch(() => NOT_LINKED),
      ]);
      setSummary((prev) => ({ ...prev, ...s }));
      setPayouts(list);
      setConnect(status);
    } catch (e: any) {
      setError(e?.message || "Failed to load payouts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Stripe sends the earner back here after (or mid-way through) onboarding.
  useEffect(() => {
    const flag = searchParams.get("connect");
    if (!flag) return;
    if (flag === "return") {
      setNote("Welcome back from Stripe. Checking what's left to do…");
      void (async () => {
        await refreshProfile();
        await load();
        setNote(null);
      })();
    } else if (flag === "refresh") {
      setNote("Your Stripe session expired before finishing. Click Connect Stripe to pick up where you left off.");
    }
    const next = new URLSearchParams(searchParams);
    next.delete("connect");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, refreshProfile, load]);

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

  const openConnect = async () => {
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

  const step = connectStep(connect);
  const requirements = describeConnectRequirements(connect.requirements);
  const hasEarnings = summary.gross_cents > 0 || summary.sales_count > 0;
  const connectLabel = connecting
    ? "Opening Stripe…"
    : step === "ready"
      ? "Manage Stripe account"
      : step === "incomplete"
        ? "Finish Stripe setup"
        : "Connect Stripe";

  return (
    <div>
      <PageHeader
        title="Payouts"
        description={`You keep ${EARNER_PAYOUT.tier1Bps / 100}–${EARNER_PAYOUT.tier3Bps / 100}% of every sale. Money releases from escrow after the hold-back and pays out to your Stripe account.`}
        actions={
          <button
            type="button"
            onClick={openConnect}
            disabled={connecting}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 cursor-pointer ${
              step === "ready"
                ? "border border-[var(--hidi-border)] bg-white"
                : "bg-[var(--hidi-teal)] text-white"
            }`}
          >
            {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
            {connectLabel}
          </button>
        }
      />

      {note ? (
        <div className="mb-4 p-3 rounded-xl bg-teal-50 border border-teal-100 text-sm text-teal-900 font-medium">{note}</div>
      ) : null}

      <DataState loading={loading} error={error} onRetry={load}>
        {step !== "ready" ? (
          <section className="mb-8 bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
            <h2 className="text-lg font-display text-[var(--hidi-slate)]">Get paid in three steps</h2>
            <p className="text-sm text-gray-600 mt-1 leading-relaxed max-w-xl">
              HIDI pays earners through Stripe Express. It takes about five minutes and you only do it once.
            </p>
            <ul className="mt-2 divide-y divide-gray-100">
              <Step
                state={connect.linked ? "done" : "todo"}
                title="Create your Stripe Express account"
                detail="Stripe handles identity checks and bank details so HIDI never stores them."
                action={
                  !connect.linked ? (
                    <button
                      type="button"
                      onClick={openConnect}
                      disabled={connecting}
                      className="text-xs font-semibold px-3 py-2 rounded-lg bg-[var(--hidi-slate)] text-white disabled:opacity-50 cursor-pointer"
                    >
                      Start
                    </button>
                  ) : null
                }
              />
              <Step
                state={connect.linked ? "waiting" : "todo"}
                title="Add ID and a bank account"
                detail={
                  connect.linked && requirements.length > 0 ? (
                    <>
                      <span>Stripe still needs:</span>
                      <ul className="mt-1 list-disc pl-4 space-y-0.5">
                        {requirements.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    </>
                  ) : connect.linked && connect.stripe_configured === false ? (
                    "Stripe isn't configured on this environment yet; the HIDI team will process payouts manually."
                  ) : connect.linked ? (
                    "Stripe is reviewing your details. This usually clears within a day."
                  ) : (
                    "Government ID plus the account you want paid. Stripe asks for these during setup."
                  )
                }
                action={
                  connect.linked && requirements.length > 0 ? (
                    <button
                      type="button"
                      onClick={openConnect}
                      disabled={connecting}
                      className="text-xs font-semibold px-3 py-2 rounded-lg bg-[var(--hidi-slate)] text-white disabled:opacity-50 cursor-pointer"
                    >
                      Finish
                    </button>
                  ) : null
                }
              />
              <Step
                state={hasEarnings ? "done" : "todo"}
                title="Make your first sale"
                detail={
                  hasEarnings
                    ? `${summary.sales_count} sale${summary.sales_count === 1 ? "" : "s"} so far. Earnings sit in escrow through the hold-back, then transfer automatically.`
                    : "Once a seeker unlocks a blueprint or books a session, the earnings appear here and transfer automatically after the hold-back."
                }
              />
            </ul>
          </section>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <StatCard label="Available" value={`$${(summary.available_cents / 100).toFixed(2)}`} hint="Ready to transfer" />
          <StatCard label="Held in escrow" value={`$${(summary.held_cents / 100).toFixed(2)}`} hint="Releases after hold-back" />
          <StatCard label="Paid out" value={`$${(summary.paid_out_cents / 100).toFixed(2)}`} />
        </div>

        {step === "ready" ? (
          <p className="mb-6 text-sm text-[var(--hidi-teal)] bg-[var(--hidi-teal)]/5 border border-[var(--hidi-teal)]/20 rounded-xl px-4 py-3">
            Stripe Connect linked and payouts enabled. Eligible balances transfer automatically; you can also request one below.
          </p>
        ) : step === "incomplete" ? (
          <p className="mb-6 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            Your Stripe account is linked but not yet enabled for payouts. Requests stay pending until Stripe clears it.
          </p>
        ) : (
          <p className="mb-6 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            No Stripe account linked. You can still request a payout; the HIDI team will process it manually.
          </p>
        )}

        <form onSubmit={submit} className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 mb-8 flex flex-col sm:flex-row gap-3">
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
          <EmptyState title="No payout requests" description="Available balance unlocks after escrow release." />
        ) : (
          <ul className="bg-white border border-[var(--hidi-border)] rounded-2xl divide-y divide-gray-100">
            {payouts.map((p) => (
              <li key={p.id} className="px-5 py-4 flex justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">${p.amount.toFixed(2)}</p>
                  <p className="text-xs text-gray-500">{p.created_at ? new Date(p.created_at).toLocaleString() : ""}</p>
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider self-center">{p.status}</span>
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </div>
  );
}
