import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bookmark, FolderOpen, Sparkles } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import {
  IntakeBlueprint,
  fetchAllActiveBlueprints,
  fetchEntitlements,
  fetchSavedBlueprints,
} from "../../../lib/db-service";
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
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load library");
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
        description="Your unlocked blueprints open into a premium workspace with AI tools, notes, and direct earner access."
      />

      <DataState loading={loading} error={error} onRetry={load}>
        <section className="mb-10">
          <h2 className="text-xl font-display mb-4">Unlocked</h2>
          {unlocked.length === 0 && archivedUnlocked.length === 0 ? (
            <EmptyState
              title="Nothing unlocked yet"
              description="Purchase a blueprint from the marketplace to open your premium workspace."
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
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {unlocked.map((b) => (
                <li
                  key={b.blueprint_id}
                  className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 flex flex-col gap-3 hover:border-[var(--hidi-teal)]/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full">
                        <Sparkles className="w-3 h-3" />
                        Premium
                      </span>
                      <p className="text-sm font-semibold mt-2">{b.title || b.role_title}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {b.guide_name || b.company_name} · {b.destination_country}
                      </p>
                    </div>
                    <FolderOpen className="w-5 h-5 text-[var(--hidi-teal)] shrink-0" />
                  </div>
                  <p className="text-xs text-gray-500 leading-relaxed">
                    AI guide · private notes · checklist · message your earner
                  </p>
                  <Link
                    to={`/dashboard/library/${b.blueprint_id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[var(--hidi-slate)] px-4 py-2.5 rounded-xl hover:opacity-90 w-fit"
                  >
                    Open workspace
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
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
                  className="bg-white border border-[var(--hidi-border)] rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold">{b.title || b.role_title}</p>
                    <p className="text-xs text-gray-500 mt-1">{b.destination_country}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Bookmark className="w-4 h-4 text-[var(--hidi-teal)]" />
                    <Link
                      to="/dashboard/marketplace"
                      className="text-xs font-semibold text-[var(--hidi-teal)]"
                    >
                      Unlock
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </DataState>
    </div>
  );
}
