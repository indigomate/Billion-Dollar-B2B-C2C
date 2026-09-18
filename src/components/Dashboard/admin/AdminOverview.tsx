import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorButton } from '../../ErrorButton';
import { fetchAdminOverview, AdminOverviewStats } from '../../../lib/db-service';
import { DataState, PageHeader, StatCard } from '../shell/ui';

export function AdminOverview() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStats(await fetchAdminOverview());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Admin overview"
        description="Platform KPIs, revenue, and queues needing attention."
      />
      <section className="mb-8 rounded-2xl border border-red-200 bg-red-50 p-5">
        <h2 className="text-lg font-display mb-2">Sentry</h2>
        <p className="text-sm text-gray-600 mb-3">
          Sends a test log, a test metric, then throws on purpose so Sentry can confirm client error tracking.
        </p>
        <ErrorButton />
      </section>
      <DataState loading={loading} error={error} onRetry={load}>
        {stats ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <StatCard label="Revenue (7d)" value={`$${stats.revenue_7d.toFixed(2)}`} hint="All sales" />
              <StatCard label="Revenue (30d)" value={`$${stats.revenue_30d.toFixed(2)}`} hint="All sales" />
              <StatCard label="Active subscribers" value={String(stats.active_subscribers)} hint="Pathway plan" />
              <StatCard label="Open engagements" value={String(stats.open_engagements)} hint="Pending, active or awaiting payment" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <Link to="/admin/users" className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 hover:border-[var(--hidi-teal)] transition-colors">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">All users</p>
                <p className="text-3xl font-black mt-2">{stats.users_total ?? 0}</p>
                <p className="text-xs text-gray-500 mt-1">{stats.users_today ?? 0} joined today · {stats.users_7d ?? 0} this week</p>
              </Link>
              <Link to="/admin/users" className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 hover:border-[var(--hidi-teal)] transition-colors">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Seekers</p>
                <p className="text-3xl font-black mt-2">{stats.users_seekers ?? 0}</p>
              </Link>
              <Link to="/admin/users" className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 hover:border-[var(--hidi-teal)] transition-colors">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Earners</p>
                <p className="text-3xl font-black mt-2">{stats.users_earners ?? 0}</p>
                <p className="text-xs text-gray-500 mt-1">Existing accounts — public signup is off</p>
              </Link>
              <Link to="/admin/users" className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 hover:border-[var(--hidi-teal)] transition-colors">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Legal partners</p>
                <p className="text-3xl font-black mt-2">{stats.users_legal ?? 0}</p>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <Link to="/admin/blueprints" className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 hover:border-[var(--hidi-teal)] transition-colors">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Blueprints to review</p>
                <p className="text-3xl font-black mt-2">{stats.pending_blueprints ?? 0}</p>
              </Link>
              <Link to="/admin/verification" className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 hover:border-[var(--hidi-teal)] transition-colors">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Pending verifications</p>
                <p className="text-3xl font-black mt-2">{stats.pending_verifications}</p>
              </Link>
              <Link to="/admin/payouts" className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 hover:border-[var(--hidi-teal)] transition-colors">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Pending payouts</p>
                <p className="text-3xl font-black mt-2">{stats.pending_payouts}</p>
              </Link>
              <Link to="/admin/engagements" className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 hover:border-[var(--hidi-teal)] transition-colors">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Open engagements</p>
                <p className="text-3xl font-black mt-2">{stats.open_engagements}</p>
              </Link>
            </div>

            <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
              <h2 className="text-lg font-display mb-4">Recent sales</h2>
              {stats.recent_sales.length === 0 ? (
                <p className="text-sm text-gray-500">No sales recorded yet.</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {stats.recent_sales.map((s) => (
                    <li key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div>
                        <p className="font-semibold">{s.blueprint_title || s.blueprint_id}</p>
                        <p className="text-xs text-gray-500">{s.seeker_email || s.seeker_id} · {s.provider}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">${s.amount.toFixed(2)}</p>
                        <p className="text-[10px] text-gray-400">{s.created_at ? new Date(s.created_at).toLocaleString() : ''}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </DataState>
    </div>
  );
}
