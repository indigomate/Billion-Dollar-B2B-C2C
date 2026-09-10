import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchSpendingSummary, fetchWallet, fetchWalletLedger } from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader, StatCard } from "../shell/ui";
import { TopUpPackId, WalletTopUpModal } from "./WalletTopUpModal";
import pricingTokens from "../../../pricing_tokens.json";
import { formatUsdFromCents } from "../../../config/pricing";

const PACKS: { id: TopUpPackId; label: string; amount: string; tokens: number }[] = (
  Object.entries(pricingTokens.token_packs) as [
    TopUpPackId,
    (typeof pricingTokens.token_packs)[TopUpPackId],
  ][]
).map(([id, pack]) => ({
  id,
  label: pack.name.replace(/ Pack$/, ""),
  amount: formatUsdFromCents(pack.priceCents),
  tokens: pack.tokens,
}));

type LedgerRow = {
  id: string;
  entry_type: string;
  amount: number;
  description?: string;
  created_at?: string;
  reference_type?: string;
};

function ledgerGroupLabel(referenceType?: string, description?: string): string {
  if (referenceType === "topup") return "Top-ups";
  if (referenceType === "consultation_hold") return "Consultation holds";
  if (referenceType === "sale" || description?.toLowerCase().includes("unlock")) {
    return "Blueprint unlocks";
  }
  return "Other";
}

function EscrowBadge({ referenceType }: { referenceType?: string }) {
  if (referenceType !== "consultation_hold") return null;
  return (
    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">
      Held in escrow
    </span>
  );
}

export function SeekerWallet() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [balance, setBalance] = useState(0);
  const [unlocked, setUnlocked] = useState(0);
  const [totalSpent, setTotalSpent] = useState(0);
  const [inEscrow, setInEscrow] = useState(0);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [checkoutPack, setCheckoutPack] = useState<TopUpPackId | null>(null);
  const [topupMsg, setTopupMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [wallet, entries, spending] = await Promise.all([
        fetchWallet(),
        fetchWalletLedger(),
        fetchSpendingSummary(),
      ]);
      setBalance(wallet.balance);
      setUnlocked(wallet.unlocked_blueprints?.length || 0);
      setTotalSpent(spending.total_spent_cents / 100);
      setInEscrow(spending.in_escrow_cents / 100);
      setLedger(entries);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load wallet");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("purchase") !== "success") return;
    setTopupMsg("Payment received — confirming wallet credit…");
    const t = window.setTimeout(() => {
      load().then(() => setTopupMsg("Top-up complete. Credits are in your ledger."));
    }, 1200);
    return () => window.clearTimeout(t);
  }, [load]);

  const groupedLedger = useMemo(() => {
    const groups = new Map<string, LedgerRow[]>();
    for (const row of ledger) {
      const key = ledgerGroupLabel(row.reference_type, row.description);
      const list = groups.get(key) || [];
      list.push(row);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [ledger]);

  return (
    <div>
      <PageHeader
        title="Plan & credits"
        description="Your HIDI plan, wallet credits, and token packs for job reports and CV tools. Blueprint unlocks use your plan allotment or checkout at the member price."
      />

      <DataState loading={loading} error={error} onRetry={load}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            label="Token balance"
            value={balance.toLocaleString()}
            hint="HIDI tokens"
          />
          <StatCard label="Total spent" value={`$${totalSpent.toFixed(2)}`} hint="Blueprint unlocks" />
          <StatCard label="In escrow" value={`$${inEscrow.toFixed(2)}`} hint="Consultation holds" />
          <StatCard label="Unlocked blueprints" value={String(unlocked)} />
        </div>

        <section className="mb-8 bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
          <h2 className="text-xl font-display mb-2">Top up</h2>
          <p className="text-xs text-gray-500 mb-4">
            Choose a pack to open checkout. You will complete payment before credits are added.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {PACKS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setTopupMsg(null);
                  setCheckoutPack(p.id);
                }}
                className="px-4 py-3 rounded-xl border border-[var(--hidi-border)] hover:border-[var(--hidi-teal)] text-left cursor-pointer"
              >
                <p className="text-sm font-semibold">{p.label}</p>
                <p className="text-lg font-bold text-[var(--hidi-teal)] mt-1">{p.amount}</p>
                <p className="text-xs text-gray-500 mt-1">{p.tokens.toLocaleString()} tokens</p>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 mt-2">
                  Open checkout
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
            description="Complete a top-up checkout or unlock a blueprint from the marketplace."
          />
        ) : (
          <div className="space-y-6">
            {groupedLedger.map(([group, rows]) => (
              <div key={group}>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                  {group}
                </h3>
                <ul className="bg-white border border-[var(--hidi-border)] rounded-2xl divide-y divide-gray-100">
                  {rows.map((row) => (
                    <li key={row.id} className="px-5 py-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold">{row.description || row.entry_type}</p>
                          <EscrowBadge referenceType={row.reference_type} />
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {row.created_at ? new Date(row.created_at).toLocaleString() : ""}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          row.entry_type === "credit" ? "text-[var(--hidi-teal)]" : "text-gray-800"
                        }`}
                      >
                        {row.entry_type === "credit" ? "+" : "-"}
                        {Math.abs(row.amount).toLocaleString()} tokens
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </DataState>

      <WalletTopUpModal
        isOpen={!!checkoutPack}
        packId={checkoutPack}
        onClose={() => setCheckoutPack(null)}
        onSuccess={(nextBalance) => {
          setBalance(nextBalance);
          setTopupMsg(`Checkout complete. Balance $${nextBalance.toFixed(2)}.`);
          load();
        }}
      />
    </div>
  );
}
