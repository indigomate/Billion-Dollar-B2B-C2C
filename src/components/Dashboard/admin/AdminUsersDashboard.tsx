import React, { useCallback, useEffect, useState } from 'react';
import {
  adminSetCoreEarner,
  adminUpdateSubscription,
  fetchAdminUsers,
  AdminUserRow,
} from '../../../lib/db-service';
import { EARNER_PAYOUT, formatUsdFromCents } from '../../../config/pricing';
import { DataState, EmptyState, PageHeader, StatCard } from '../shell/ui';
import { trackLabel, type TrackId } from '../../../lib/route';

const ROLE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'seeker', label: 'Seekers' },
  { id: 'earner', label: 'Earners' },
  { id: 'legal_partner', label: 'Legal' },
] as const;

function formatJoined(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function corridorLine(u: AdminUserRow): string {
  if (!u.origin_country && !u.destination_country) return 'Corridor not set';
  const track = u.industry_track ? trackLabel(u.industry_track as TrackId) || u.industry_track : '';
  return [u.origin_country, u.destination_country].filter(Boolean).join(' → ') + (track ? ` · ${track}` : '');
}

export function AdminUsersDashboard() {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [onboarded, setOnboarded] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ all: 0, seeker: 0, earner: 0, legal_partner: 0 });
  const [recent, setRecent] = useState({ today: 0, d7: 0, d30: 0 });
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminUsers({ q: query, role, from, to, onboarded });
      setUsers(data.users);
      setTotal(data.total);
      setCounts(data.counts);
      setRecent(data.recent);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to search users');
    } finally {
      setLoading(false);
    }
  }, [query, role, from, to, onboarded]);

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
      <PageHeader
        title="Users"
        description="Grouped by role. Filter by the day they joined so you can see how onboarding is going."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard label="All accounts" value={String(counts.all)} hint={`${recent.today} today`} />
        <StatCard label="Seekers" value={String(counts.seeker)} hint="Public signup" />
        <StatCard label="Earners" value={String(counts.earner)} hint="Existing accounts only" />
        <StatCard label="Legal partners" value={String(counts.legal_partner)} hint="Existing accounts only" />
      </div>
      <p className="text-xs text-gray-500 mb-6">
        Joined last 7 days: <strong>{recent.d7}</strong> · last 30 days: <strong>{recent.d30}</strong>
        {from || to || role !== 'all' || onboarded !== 'all' || query ? ` · showing ${total} in this filter` : ''}
      </p>

      <div className="flex flex-wrap gap-2 mb-4">
        {ROLE_FILTERS.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setRole(r.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              role === r.id
                ? 'bg-[var(--hidi-slate)] text-white'
                : 'bg-white border border-[var(--hidi-border)] text-gray-600'
            }`}
          >
            {r.label}
            <span className="ml-1 opacity-70">
              {r.id === 'all' ? counts.all : r.id === 'legal_partner' ? counts.legal_partner : counts[r.id]}
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search email or name…"
          className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
        />
        <label className="text-xs text-gray-500 flex flex-col gap-1">
          Joined from
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
        </label>
        <label className="text-xs text-gray-500 flex flex-col gap-1">
          Joined to
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
        </label>
        <label className="text-xs text-gray-500 flex flex-col gap-1">
          Onboarding
          <select
            value={onboarded}
            onChange={(e) => setOnboarded(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
          >
            <option value="all">All</option>
            <option value="yes">Finished setup</option>
            <option value="no">Still in setup</option>
          </select>
        </label>
      </div>

      <DataState loading={loading} error={error} onRetry={load} isEmpty={users.length === 0} empty={<EmptyState title="No users found" />}>
        <ul className="space-y-2">
          {users.map((u) => (
            <li key={u.id} className="bg-white border border-[var(--hidi-border)] rounded-xl p-4 flex flex-wrap justify-between gap-3 text-sm">
              <div>
                <p className="font-semibold">{u.full_name || u.email}</p>
                <p className="text-xs text-gray-500">{u.email} · {u.account_type}</p>
                <p className="text-[11px] text-gray-600 mt-1">{corridorLine(u)}</p>
                <p className="text-[10px] text-gray-400 mt-1">
                  Joined {formatJoined(u.created_at)}
                  {u.is_first_time_onboarding ? ' · setup incomplete' : ' · setup complete'} ·{' '}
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
