import React, { useCallback, useEffect, useState } from 'react';
import {
  adminUpdateSubscription,
  fetchAdminSubscriptions,
  AdminSubscriptionRow,
} from '../../../lib/db-service';
import { DataState, EmptyState, PageHeader } from '../shell/ui';

export function AdminSubscriptionsDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<AdminSubscriptionRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await fetchAdminSubscriptions());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load subscriptions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const revoke = async (userId: string) => {
    setBusyId(userId);
    try {
      await adminUpdateSubscription(userId, 'free');
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Update failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader title="Subscriptions" description="Pathway subscribers and manual comp grants." />
      <DataState loading={loading} error={error} onRetry={load} isEmpty={rows.length === 0} empty={<EmptyState title="No active subscribers" />}>
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.user_id} className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 flex flex-wrap justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{r.full_name || r.email}</p>
                <p className="text-xs text-gray-500">{r.email}</p>
                <p className="text-[10px] text-gray-400 mt-1">
                  {r.entitlements_count} entitlements ·{' '}
                  {r.subscription_period_end
                    ? `Renews/ends ${new Date(r.subscription_period_end).toLocaleDateString()}`
                    : 'No period end on file'}
                </p>
                {r.stripe_subscription_id ? (
                  <p className="text-[10px] font-mono text-gray-400 mt-1">{r.stripe_subscription_id}</p>
                ) : null}
              </div>
              <div className="flex gap-2 items-start">
                <button
                  type="button"
                  disabled={busyId === r.user_id}
                  onClick={() => revoke(r.user_id)}
                  className="px-3 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Revoke
                </button>
              </div>
            </li>
          ))}
        </ul>
      </DataState>
      <div className="mt-6 p-4 rounded-xl border border-dashed border-[var(--hidi-border)] text-xs text-gray-500">
        To grant comp access, search the user in{' '}
        <a href="/admin/users" className="text-[var(--hidi-teal)] font-semibold">
          Users
        </a>{' '}
        and use Grant Plus there, or revoke above.
      </div>
    </div>
  );
}
