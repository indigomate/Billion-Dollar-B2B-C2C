import React, { useCallback, useEffect, useState } from 'react';
import { fetchAdminSales, AdminSaleRow } from '../../../lib/db-service';
import { DataState, EmptyState, PageHeader } from '../shell/ui';

export function AdminRevenueDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sales, setSales] = useState<AdminSaleRow[]>([]);
  const [filter, setFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSales(await fetchAdminSales(filter || undefined));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load sales');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = () => {
    if (!sales.length) return;
    const headers = ['Date', 'Amount', 'Product', 'Seeker', 'Provider'];
    const rows = sales.map((s) => [
      s.created_at || '',
      s.amount.toFixed(2),
      s.blueprint_title || s.blueprint_id,
      s.seeker_email || s.seeker_id,
      s.provider,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hidi_sales_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const breakdown = sales.reduce(
    (acc, s) => {
      const key = s.blueprint_id.includes('wallet')
        ? 'wallet'
        : s.blueprint_id.includes('insider')
          ? 'session'
          : s.blueprint_id.includes('pathway') || s.blueprint_id.includes('hidi_plus')
            ? 'subscription'
            : 'blueprint';
      acc[key] = (acc[key] || 0) + s.amount;
      return acc;
    },
    {} as Record<string, number>
  );

  return (
    <div>
      <PageHeader
        title="Revenue"
        description="Sales, entitlements, and product breakdown."
        actions={
          <div className="flex gap-2">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="text-xs border border-[var(--hidi-border)] rounded-lg px-3 py-2 bg-white cursor-pointer"
            >
              <option value="">All products</option>
              <option value="insider">Insider sessions</option>
              <option value="pathway">Subscriptions</option>
              <option value="wallet">Wallet top-ups</option>
            </select>
            <button
              type="button"
              onClick={exportCsv}
              disabled={!sales.length}
              className="px-3 py-2 rounded-lg bg-[var(--hidi-teal)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              Export CSV
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {(['blueprint', 'session', 'subscription', 'wallet'] as const).map((k) => (
          <div key={k} className="rounded-xl border border-[var(--hidi-border)] bg-white p-4">
            <p className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">{k}</p>
            <p className="text-xl font-black mt-1">${(breakdown[k] || 0).toFixed(2)}</p>
          </div>
        ))}
      </div>

      <DataState loading={loading} error={error} onRetry={load} isEmpty={sales.length === 0} empty={<EmptyState title="No sales" />}>
        <ul className="space-y-2">
          {sales.map((s) => (
            <li key={s.id} className="bg-white border border-[var(--hidi-border)] rounded-xl p-4 flex flex-wrap justify-between gap-2 text-sm">
              <div>
                <p className="font-semibold">{s.blueprint_title || s.blueprint_id}</p>
                <p className="text-xs text-gray-500">{s.seeker_name || s.seeker_email || s.seeker_id}</p>
              </div>
              <div className="text-right">
                <p className="font-bold">${s.amount.toFixed(2)}</p>
                <p className="text-[10px] text-gray-400">{s.provider} · {s.created_at ? new Date(s.created_at).toLocaleString() : ''}</p>
              </div>
            </li>
          ))}
        </ul>
      </DataState>
    </div>
  );
}
