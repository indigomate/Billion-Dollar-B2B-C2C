import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchWallet, fetchWalletLedger } from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader, StatCard } from "../shell/ui";

export function SeekerWallet() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [balance, setBalance] = useState(0);
  const [unlocked, setUnlocked] = useState(0);
  const [ledger, setLedger] = useState<
    { id: string; entry_type: string; amount: number; description?: string; created_at?: string }[]
  >([]);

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

  return (
    <div>
      <PageHeader
        title="Wallet"
        description="Purchase history and ledger balance from blueprint unlocks."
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

        <h2 className="text-xl font-display mb-4">Ledger</h2>
        {ledger.length === 0 ? (
          <EmptyState
            title="No transactions yet"
            description="When you unlock a blueprint, the spend appears here."
            action={
              <Link
                to="/dashboard/marketplace"
                className="px-4 py-2 rounded-lg bg-[var(--hidi-teal)] text-white text-sm font-semibold"
              >
                Browse marketplace
              </Link>
            }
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
