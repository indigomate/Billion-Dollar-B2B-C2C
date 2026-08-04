import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchWallet, fetchWalletLedger, topUpWallet } from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader, StatCard } from "../shell/ui";

const PACKS: { id: "starter" | "standard" | "pro"; label: string; amount: string }[] = [
  { id: "starter", label: "Starter", amount: "$25" },
  { id: "standard", label: "Standard", amount: "$50" },
  { id: "pro", label: "Pro", amount: "$100" },
];

export function SeekerWallet() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [balance, setBalance] = useState(0);
  const [unlocked, setUnlocked] = useState(0);
  const [ledger, setLedger] = useState<
    { id: string; entry_type: string; amount: number; description?: string; created_at?: string }[]
  >([]);
  const [topping, setTopping] = useState<string | null>(null);
  const [topupMsg, setTopupMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [wallet, entries] = await Promise.all([fetchWallet(), fetchWalletLedger()]);
      setBalance(wallet.balance);
      setUnlocked(wallet.unlocked_blueprints?.length || 0);
      setLedger(entries);
    } catch (e: any) {
      setError(e?.message || "Failed to load wallet");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // After Stripe return (?purchase=success), shell confirms session — reload once credits land.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("purchase") !== "success") return;
    const t = window.setTimeout(() => {
      load();
    }, 1200);
    return () => window.clearTimeout(t);
  }, [load]);

  const doTopUp = async (pack: "starter" | "standard" | "pro") => {
    setTopping(pack);
    setTopupMsg(null);
    setError(null);
    try {
      const res = await topUpWallet(pack);
      if (res.checkoutUrl) {
        setTopupMsg("Redirecting to Stripe Checkout…");
        window.location.href = res.checkoutUrl;
        return;
      }
      setTopupMsg(
        `Added $${Number(res.credited || 0).toFixed(2)}. New balance $${Number(res.balance || 0).toFixed(2)}.`
      );
      await load();
    } catch (e: any) {
      setError(e?.message || "Top-up failed");
    } finally {
      setTopping(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Wallet"
        description="Top up credits, then unlock blueprints from the marketplace."
      />

      <DataState loading={loading} error={error} onRetry={load}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
          <StatCard
            label="Ledger balance"
            value={`$${balance.toFixed(2)}`}
            hint="Credits minus debits"
          />
          <StatCard label="Unlocked blueprints" value={String(unlocked)} />
        </div>

        <section className="mb-8 bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
          <h2 className="text-xl font-display mb-2">Top up</h2>
          <p className="text-xs text-gray-500 mb-4">
            Add credits to unlock blueprints. With Stripe configured this opens Checkout; otherwise
            sandbox credits are added instantly for testing.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PACKS.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={!!topping}
                onClick={() => doTopUp(p.id)}
                className="px-4 py-3 rounded-xl border border-[var(--hidi-border)] hover:border-[var(--hidi-teal)] text-left cursor-pointer disabled:opacity-50"
              >
                <p className="text-sm font-semibold">{p.label}</p>
                <p className="text-lg font-bold text-[var(--hidi-teal)] mt-1">{p.amount}</p>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 mt-2">
                  {topping === p.id ? "Working…" : "Add credits"}
                </p>
              </button>
            ))}
          </div>
          {topupMsg ? (
            <p className="mt-3 text-sm font-medium text-[var(--hidi-teal)]">{topupMsg}</p>
          ) : null}
          <Link
            to="/dashboard/marketplace"
            className="inline-block mt-4 text-xs font-semibold text-[var(--hidi-teal)]"
          >
            Go unlock a blueprint →
          </Link>
        </section>

        <h2 className="text-xl font-display mb-4">Ledger</h2>
        {ledger.length === 0 ? (
          <EmptyState
            title="No transactions yet"
            description="Top up above or unlock a blueprint from the marketplace."
          />
        ) : (
          <ul className="bg-white border border-[var(--hidi-border)] rounded-2xl divide-y divide-gray-100">
            {ledger.map((row) => (
              <li key={row.id} className="px-5 py-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{row.description || row.entry_type}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {row.created_at ? new Date(row.created_at).toLocaleString() : ""}
                  </p>
                </div>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    row.entry_type === "credit" ? "text-[var(--hidi-teal)]" : "text-gray-800"
                  }`}
                >
                  {row.entry_type === "credit" ? "+" : "-"}${Math.abs(row.amount).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </div>
  );
}
