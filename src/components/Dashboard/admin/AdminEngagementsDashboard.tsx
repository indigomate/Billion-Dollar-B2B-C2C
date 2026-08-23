import React, { useCallback, useEffect, useState } from 'react';
import { fetchAdminEngagements, AdminEngagementRow } from '../../../lib/db-service';
import { DataState, EmptyState, PageHeader } from '../shell/ui';

export function AdminEngagementsDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<AdminEngagementRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await fetchAdminEngagements());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load engagements');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader title="Engagements" description="Consultations, insider sessions, and pipeline stages." />
      <DataState loading={loading} error={error} onRetry={load} isEmpty={rows.length === 0} empty={<EmptyState title="No engagements" />}>
        <ul className="space-y-3">
          {rows.map((e) => (
            <li key={e.id} className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 text-sm">
              <div className="flex flex-wrap justify-between gap-2 mb-2">
                <p className="font-semibold">{e.booking_type || 'Engagement'}</p>
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                    e.paid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {e.paid ? 'Paid' : e.status === 'pending_payment' ? 'Awaiting payment' : 'Unpaid'}
                </span>
              </div>
              <p className="text-xs text-gray-600">
                Seeker: {e.seeker_name || e.seeker_email || e.seeker_id} · Earner:{' '}
                {e.earner_name || e.earner_email || e.earner_id}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Stage: {e.pipeline_stage} · Status: {e.status}
                {e.gross_booking ? ` · $${e.gross_booking.toFixed(2)}` : ''}
              </p>
              {e.scheduling_url ? (
                <a href={e.scheduling_url} target="_blank" rel="noreferrer" className="text-xs text-[var(--hidi-teal)] font-semibold mt-2 inline-block">
                  Scheduling link
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </DataState>
    </div>
  );
}
