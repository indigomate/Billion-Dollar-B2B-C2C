import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, FileText, PencilLine } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import {
  IntakeBlueprint,
  archiveMyBlueprint,
  fetchEarnerPerformance,
  fetchMyBlueprints,
  type EarnerBlueprintPerformance,
} from "../../../lib/db-service";
import { earnerProfileRoute, trackLabel } from "../../../lib/route";
import { isEditableBlueprintStatus } from "../../../lib/blueprint-submission";
import { openDocumentUrl } from "../../../lib/utils";
import { DataState, EmptyState, PageHeader } from "../shell/ui";
import { BlueprintStatusBadge } from "../shared/BlueprintStatusBadge";
import { BlueprintSubmissionForm } from "./BlueprintSubmissionForm";

type Mode = { kind: "list" } | { kind: "new" } | { kind: "edit"; blueprint: IntakeBlueprint };

function ReviewNotice({ items }: { items: IntakeBlueprint[] }) {
  const pending = items.filter((b) => b.blueprint_status === "pending").length;
  const rejected = items.filter((b) => b.blueprint_status === "rejected").length;
  const live = items.filter((b) => b.blueprint_status === "active").length;
  if (!pending && !rejected) return null;
  return (
    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 flex gap-3">
      <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
      <div className="text-sm text-amber-900 leading-relaxed">
        {pending ? (
          <p>
            <strong>{pending}</strong> blueprint{pending === 1 ? " is" : "s are"} with our review team. Nothing is
            visible to seekers until we confirm it.
          </p>
        ) : null}
        {rejected ? (
          <p>
            <strong>{rejected}</strong> need{rejected === 1 ? "s" : ""} changes — open the reviewer notes below, fix
            the listing, and resubmit.
          </p>
        ) : null}
        {live ? <p className="text-amber-800/80 mt-1">{live} live in the marketplace.</p> : null}
      </div>
    </div>
  );
}

export function EarnerBlueprints() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<IntakeBlueprint[]>([]);
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [flash, setFlash] = useState<string | null>(null);
  const [stats, setStats] = useState<Record<string, EarnerBlueprintPerformance>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rows, perf] = await Promise.all([
        fetchMyBlueprints(),
        fetchEarnerPerformance().catch(() => null),
      ]);
      setItems(rows);
      if (perf) setStats(Object.fromEntries(perf.blueprints.map((p) => [p.blueprint_id, p])));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load blueprints");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const archive = async (id: string) => {
    try {
      await archiveMyBlueprint(id);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to archive");
    }
  };

  const onSubmitted = async (row: IntakeBlueprint) => {
    setMode({ kind: "list" });
    setFlash(
      `"${row.title || row.role_title}" is with our review team. We check every listing manually before it goes live.`
    );
    await load();
  };

  // Pre-fill the blueprint's route from the earner's own relocation so both stay aligned.
  const profileRoute = earnerProfileRoute(profile?.onboardingData);
  const hints = {
    currentCountry: profileRoute.destination || profile?.onboardingData?.currentCountry,
    roleTitle: profile?.onboardingData?.roleTitle,
    visaRouteUsed: profile?.onboardingData?.visaRouteUsed,
    originCountry: profileRoute.origin || profile?.onboardingData?.originCountry,
    industryTrack: trackLabel(profileRoute.track),
  };

  if (mode.kind !== "list") {
    return (
      <div>
        <PageHeader
          title={mode.kind === "edit" ? "Update your blueprint" : "Submit a blueprint"}
          description="A blueprint is a paid placement guide. Tell us exactly how you got hired abroad so a seeker from home can copy the path."
        />
        <BlueprintSubmissionForm
          key={mode.kind === "edit" ? mode.blueprint.blueprint_id : "new"}
          existing={mode.kind === "edit" ? mode.blueprint : null}
          hints={hints}
          onSubmitted={onSubmitted}
          onCancel={() => setMode({ kind: "list" })}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="My blueprints"
        description="Placement guides seekers unlock from the marketplace. Every submission is manually confirmed by HIDI before it is listed."
        actions={
          <button
            type="button"
            onClick={() => {
              setFlash(null);
              setMode({ kind: "new" });
            }}
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold cursor-pointer"
          >
            New blueprint
          </button>
        }
      />

      {flash ? (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          <p className="text-sm text-emerald-900 leading-relaxed">{flash}</p>
        </div>
      ) : null}

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={items.length === 0}
        empty={
          <EmptyState
            title="No blueprints yet"
            description="Document the placement you achieved abroad. Once our team confirms it, seekers can unlock it and you earn on every sale."
            action={
              <button
                type="button"
                onClick={() => setMode({ kind: "new" })}
                className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold cursor-pointer"
              >
                Submit your first blueprint
              </button>
            }
          />
        }
      >
        <ReviewNotice items={items} />
        <ul className="space-y-3">
          {items.map((b) => {
            const s = b.submission || {};
            const editable = isEditableBlueprintStatus(b.blueprint_status);
            return (
              <li key={b.blueprint_id} className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{b.title || b.role_title}</p>
                      <BlueprintStatusBadge status={b.blueprint_status} />
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {b.company_name || "—"} · {b.destination_country}
                      {s.visa_route ? ` · ${s.visa_route}` : ""}
                      {s.year_placed ? ` · ${s.year_placed}` : ""} · ${Number(b.token_price || 0).toFixed(0)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {b.blueprint_document_url ? (
                      <button
                        type="button"
                        onClick={() => openDocumentUrl(b.blueprint_document_url || "")}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-[var(--hidi-border)] hover:bg-gray-50 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" /> Document
                      </button>
                    ) : null}
                    {editable ? (
                      <button
                        type="button"
                        onClick={() => {
                          setFlash(null);
                          setMode({ kind: "edit", blueprint: b });
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-[var(--hidi-slate)] text-white cursor-pointer"
                      >
                        <PencilLine className="w-3.5 h-3.5" />
                        {b.blueprint_status === "rejected" ? "Fix & resubmit" : "Edit"}
                      </button>
                    ) : null}
                    {b.blueprint_status !== "archived" ? (
                      <button
                        type="button"
                        onClick={() => archive(b.blueprint_id)}
                        className="text-xs font-semibold px-3 py-2 rounded-lg border border-[var(--hidi-border)] hover:bg-gray-50 cursor-pointer"
                      >
                        Archive
                      </button>
                    ) : null}
                  </div>
                </div>

                {b.blueprint_status === "rejected" && b.reviewer_notes ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-red-700">Reviewer notes</p>
                    <p className="text-sm text-red-800 mt-1 leading-relaxed whitespace-pre-line">{b.reviewer_notes}</p>
                  </div>
                ) : null}
                {b.blueprint_status === "pending" ? (
                  <p className="text-xs text-gray-500">
                    Submitted {b.submitted_at ? new Date(b.submitted_at).toLocaleDateString() : "recently"}. We'll
                    notify you here once it's confirmed.
                  </p>
                ) : null}
                {b.blueprint_status === "active" && stats[b.blueprint_id] ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600 pt-1 border-t border-gray-100">
                    <span><strong className="text-[var(--hidi-slate)]">{stats[b.blueprint_id].views.toLocaleString()}</strong> views</span>
                    <span><strong className="text-[var(--hidi-slate)]">{stats[b.blueprint_id].saves}</strong> saves</span>
                    <span><strong className="text-[var(--hidi-slate)]">{stats[b.blueprint_id].sales}</strong> unlocks</span>
                    <span>
                      <strong className="text-[var(--hidi-slate)]">${(stats[b.blueprint_id].gross_cents / 100).toFixed(0)}</strong> gross
                    </span>
                    {stats[b.blueprint_id].conversion_pct !== null ? (
                      <span>{stats[b.blueprint_id].conversion_pct}% view→unlock</span>
                    ) : null}
                    {stats[b.blueprint_id].last_sale_at ? (
                      <span className="text-gray-400">
                        Last sale {new Date(stats[b.blueprint_id].last_sale_at as string).toLocaleDateString()}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </DataState>
    </div>
  );
}
