import React, { useCallback, useEffect, useState } from 'react';
import {
  adminSetCoreEarner,
  adminUpdateSubscription,
  fetchAdminUsers,
  AdminUserRow,
} from '../../../lib/db-service';
import { EARNER_PAYOUT, formatUsdFromCents } from '../../../config/pricing';
import { DataState, EmptyState, PageHeader } from '../shell/ui';

export function AdminUsersDashboard() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUsers(await fetchAdminUsers(query));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to search users');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 300);
    return () => window.clearTimeout(t);
  }, [load]);

  const togglePlus = async (userId: string, grant: boolean) => {
    setBusyId(userId);
    try {
      await adminUpdateSubscription(userId, grant ? 'plus_subscriber' : 'free');
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Update failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader title="Users" description="Search seekers, earners, and legal partners." />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search email or name…"
        className="w-full max-w-md mb-6 px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
      />
      <DataState loading={loading} error={error} onRetry={load} isEmpty={users.length === 0} empty={<EmptyState title="No users found" />}>
        <ul className="space-y-2">
          {users.map((u) => (
            <li key={u.id} className="bg-white border border-[var(--hidi-border)] rounded-xl p-4 flex flex-wrap justify-between gap-3 text-sm">
              <div>
                <p className="font-semibold">{u.full_name || u.email}</p>
                <p className="text-xs text-gray-500">{u.email} · {u.account_type}</p>
                <p className="text-[10px] text-gray-400 mt-1">
                  {u.unlocked_count} blueprints · wallet ${(u.wallet_balance_cents / 100).toFixed(2)} ·{' '}
                  {u.subscription_plan || u.subscription_status}
                  {u.account_type === 'earner' && u.is_core_earner
                    ? ` · Core Earner ${formatUsdFromCents(u.monthly_guarantee_amount_cents || 0)}/mo guarantee`
                    : ''}
                </p>
              </div>
              {u.account_type === 'seeker' ? (
                <button
                  type="button"
                  disabled={busyId === u.id}
                  onClick={() => togglePlus(u.id, u.subscription_status !== 'plus_subscriber')}
                  className="px-3 py-2 rounded-lg border border-[var(--hidi-border)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {u.subscription_status === 'plus_subscriber' ? 'Revoke Pro' : 'Grant Pro'}
                </button>
              ) : null}
              {u.account_type === 'earner' ? (
                <button
                  type="button"
                  disabled={busyId === u.id}
                  onClick={async () => {
                    setBusyId(u.id);
                    try {
                      await adminSetCoreEarner(u.id, {
                        isCoreEarner: !u.is_core_earner,
                        monthlyGuaranteeAmountCents: u.is_core_earner
                          ? null
                          : EARNER_PAYOUT.coreGuaranteeMinCents,
                      });
                      await load();
                    } catch (e: unknown) {
                      setError(e instanceof Error ? e.message : 'Core earner update failed');
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="px-3 py-2 rounded-lg border border-[var(--hidi-border)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {u.is_core_earner ? 'Remove Core Earner' : `Mark Core (${formatUsdFromCents(EARNER_PAYOUT.coreGuaranteeMinCents)} guarantee)`}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </DataState>
    </div>
  );
}
