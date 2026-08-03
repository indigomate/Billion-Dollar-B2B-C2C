import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchInquiries } from "../../../lib/db-service";
import { DataState, PageHeader, StatCard } from "../shell/ui";
import { useAuth } from "../../../hooks/useAuth";

export function LawyerOverview() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openCount, setOpenCount] = useState(0);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchInquiries();
      setOpenCount(data.open_count || 0);
      setTotal(data.inquiries?.length || 0);
    } catch (e: any) {
      setError(e?.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const od = profile?.onboardingData || {};

  return (
    <div>
      <PageHeader
        title="Partner overview"
        description="Inbound seeker inquiries and corridor coverage for your firm."
        actions={
          <Link
            to="/dashboard/inquiries"
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold"
          >
            View inquiries
          </Link>
        }
      />

      <DataState loading={loading} error={error} onRetry={load}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Open inquiries" value={String(openCount)} />
          <StatCard label="Total inquiries" value={String(total)} />
          <StatCard
            label="Firm"
            value={od.firmName || od.firm_name || profile?.fullName || "—"}
            hint={od.jurisdiction || "Jurisdiction TBD"}
          />
        </div>
      </DataState>
    </div>
  );
}
