import React, { useCallback, useEffect, useState } from "react";
import { Archive } from "lucide-react";
import { fetchCareerJourney, type CareerJourneyPayload } from "../../../lib/db-service";
import { isVaultKind, vaultKindLabel } from "../../../lib/career-journey";
import { DataState, PageHeader } from "../shell/ui";

/** Memory of corridor artifacts — not a second operating system. */
export function SeekerVault() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<CareerJourneyPayload | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPayload(await fetchCareerJourney());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load vault");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const vault = payload?.vault ?? [];

  return (
    <div>
      <PageHeader
        title="Career Vault"
        description="Reports, CVs, applies, and check-ins stay here so Home, your earner, and counsel share one memory — not a second product."
      />

      <DataState loading={loading} error={error} onRetry={load}>
        {vault.length === 0 ? (
          <p className="text-sm text-gray-500 rounded-2xl border border-dashed border-[var(--hidi-border)] p-5">
            Job tools and workspace artifacts land here. The 8-stage pipeline on Home is still the live tracker.
          </p>
        ) : (
          <ul className="space-y-3">
            {vault.map((item) => (
              <li key={item.id} className="rounded-2xl border border-[var(--hidi-border)] bg-white p-4">
                <button
                  type="button"
                  onClick={() => setOpenId((prev) => (prev === item.id ? null : item.id))}
                  className="w-full text-left"
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--hidi-teal)] inline-flex items-center gap-1.5">
                    <Archive className="w-3 h-3" />
                    {isVaultKind(item.kind) ? vaultKindLabel(item.kind) : item.kind}
                  </p>
                  <p className="text-sm font-semibold mt-0.5">{item.title}</p>
                  {item.createdAt ? (
                    <p className="text-[11px] text-gray-400 mt-1">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </p>
                  ) : null}
                </button>
                {openId === item.id ? (
                  <pre className="mt-3 text-xs text-gray-700 whitespace-pre-wrap font-sans leading-relaxed">
                    {item.body}
                  </pre>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </DataState>
    </div>
  );
}
