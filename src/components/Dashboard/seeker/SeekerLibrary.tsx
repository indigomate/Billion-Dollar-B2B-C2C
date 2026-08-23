import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import {
  IntakeBlueprint,
  fetchAllActiveBlueprints,
  fetchEntitlements,
  fetchSavedBlueprints,
} from "../../../lib/db-service";
import { openDocumentUrl } from "../../../lib/utils";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

export function SeekerLibrary() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState<IntakeBlueprint[]>([]);
  const [archivedUnlocked, setArchivedUnlocked] = useState<string[]>([]);
  const [saved, setSaved] = useState<IntakeBlueprint[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [all, ents, savedRows] = await Promise.all([
        fetchAllActiveBlueprints(),
        fetchEntitlements(),
        fetchSavedBlueprints(),
      ]);
      const byId = new Map(all.map((b) => [b.blueprint_id, b]));
      const unlockedIds = Array.from(
        new Set([...(profile?.unlocked_blueprints || []), ...ents.map((e) => e.blueprint_id)])
      );
      const found: IntakeBlueprint[] = [];
      const missing: string[] = [];
      unlockedIds.forEach((id) => {
        const bp = byId.get(id);
        if (bp) found.push(bp);
        else missing.push(id);
      });
      setUnlocked(found);
      setArchivedUnlocked(missing);
      setSaved(
        savedRows
          .map((s) => byId.get(s.blueprint_id))
          .filter(Boolean) as IntakeBlueprint[]
      );
    } catch (e: any) {
      setError(e?.message || "Failed to load library");
    } finally {
      setLoading(false);
    }
  }, [profile?.unlocked_blueprints]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Library"
        description="Unlocked purchases and saved blueprints in one place."
      />

      <DataState loading={loading} error={error} onRetry={load}>
        <section className="mb-10">
          <h2 className="text-xl font-display mb-4">Unlocked</h2>
          {unlocked.length === 0 && archivedUnlocked.length === 0 ? (
            <EmptyState
              title="Nothing unlocked yet"
              description="Purchase a blueprint from the marketplace to add it here."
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
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {unlocked.map((b) => (
                <li
                  key={b.blueprint_id}
                  className="bg-white border border-[var(--hidi-border)] rounded-2xl p-4"
                >
                  <p className="text-sm font-semibold">{b.title || b.role_title}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {b.guide_name || b.company_name} · {b.destination_country}
                  </p>
                  {b.blueprint_document_url ? (
                    <button
                      type="button"
                      onClick={() => openDocumentUrl(b.blueprint_document_url!)}
                      className="text-xs font-semibold text-[var(--hidi-teal)] mt-2 inline-block cursor-pointer hover:underline"
                    >
                      Open document
                    </button>
                  ) : null}
                </li>
              ))}
              {archivedUnlocked.map((id) => (
                <li
                  key={id}
                  className="bg-gray-50 border border-dashed border-[var(--hidi-border)] rounded-2xl p-4"
                >
                  <p className="text-sm font-semibold text-gray-700">Blueprint unavailable</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Still unlocked in your wallet, but the listing was archived or removed.
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="text-xl font-display mb-4">Saved</h2>
          {saved.length === 0 ? (
            <EmptyState title="No saved blueprints" description="Bookmark items from the marketplace." />
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {saved.map((b) => (
                <li
                  key={b.blueprint_id}
                  className="bg-white border border-[var(--hidi-border)] rounded-2xl p-4"
                >
                  <p className="text-sm font-semibold">{b.title || b.role_title}</p>
                  <p className="text-xs text-gray-500 mt-1">{b.destination_country}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </DataState>
    </div>
  );
}
