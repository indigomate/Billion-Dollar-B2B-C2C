import React, { useCallback, useEffect, useState } from "react";
import { ExternalLink, Lock, ShieldCheck } from "lucide-react";
import { AdminBlueprintReview, fetchAdminBlueprints, reviewAdminBlueprint } from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader } from "../shell/ui";
import { BlueprintStatusBadge } from "../shared/BlueprintStatusBadge";

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{label}</p>
      <p className="text-sm text-gray-800 mt-0.5">{value}</p>
    </div>
  );
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--hidi-teal)] hover:underline">
      {children} <ExternalLink className="w-3 h-3" />
    </a>
  );
}

function ReviewCard({ row, busy, onDecide }: { row: AdminBlueprintReview; busy: boolean; onDecide: (decision: "approved" | "rejected", notes: string) => void }) {
  const [notes, setNotes] = useState("");
  const s = row.submission || {};
  const pending = row.status === "pending";
  const docThin = row.document_text_chars < 1500;

  return (
    <li className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-[var(--hidi-slate)]">{row.title}</h3>
            <BlueprintStatusBadge status={row.status} />
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {row.company_name || "—"} · {row.destination_country} · {row.industry_track} · ${Number(row.token_price || 0).toFixed(0)}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Submitted {row.submitted_at ? new Date(row.submitted_at).toLocaleString() : "—"}
            {row.reviewed_at ? ` · Reviewed ${new Date(row.reviewed_at).toLocaleString()}` : ""}
          </p>
        </div>
        <div className="text-right text-xs">
          <p className="font-semibold text-gray-800 inline-flex items-center gap-1">
            {row.earner.verified ? <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> : null}
            {row.earner.full_name || "Earner"}
          </p>
          <p className="text-gray-500">{row.earner.email}</p>
          {row.earner.role_title ? <p className="text-gray-500 mt-1">Onboarding: {row.earner.role_title}</p> : null}
          {row.earner.visa_route ? <p className="text-gray-500">{row.earner.visa_route}</p> : null}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-gray-50 p-4">
        <Fact label="Applied from" value={s.origin_country} />
        <Fact label="Visa route" value={s.visa_route} />
        <Fact label="Year placed" value={s.year_placed} />
        <Fact label="Level" value={s.experience_level} />
        <Fact label="Work mode" value={s.work_mode} />
        <Fact label="Salary band" value={s.salary_band} />
        <Fact label="Weeks to offer" value={s.timeline_weeks} />
        <Fact label="Sponsored" value={s.sponsorship_required ? "Yes" : "No"} />
      </div>

      {row.description_text ? <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{row.description_text}</p> : null}

      {Array.isArray(s.whats_inside) && s.whats_inside.length ? (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">What's inside</p>
          <ul className="list-disc pl-5 text-sm text-gray-700 space-y-0.5">
            {s.whats_inside.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        {row.blueprint_document_url ? <ExtLink href={row.blueprint_document_url}>Document</ExtLink> : <span className="text-xs text-red-600 font-semibold">No document</span>}
        <span className={`text-xs ${docThin ? "text-amber-700 font-semibold" : "text-gray-500"}`}>
          {row.document_text_chars.toLocaleString()} chars parsed · {row.playbook_section_count} sections
          {docThin ? " · thin — open and check" : ""}
        </span>
        {s.proof_url ? (
          <ExtLink href={s.proof_url}>
            <Lock className="w-3 h-3" /> Proof of placement
          </ExtLink>
        ) : (
          <span className="text-xs text-red-600 font-semibold">No proof link</span>
        )}
      </div>
      {s.proof_note ? <p className="text-xs text-gray-600 italic">Reviewer note from earner: {s.proof_note}</p> : null}

      {pending ? (
        <div className="border-t border-gray-100 pt-4 space-y-3">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes to the earner. Required when rejecting — say exactly what to change."
            className="w-full text-sm border border-[var(--hidi-border)] rounded-xl px-4 py-2.5 min-h-[70px]"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => onDecide("approved", notes)}
              className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              Approve & publish
            </button>
            <button
              type="button"
              disabled={busy || notes.trim().length < 10}
              onClick={() => onDecide("rejected", notes)}
              className="px-4 py-2.5 rounded-xl border border-red-200 text-red-600 text-sm font-semibold disabled:opacity-50 cursor-pointer"
              title={notes.trim().length < 10 ? "Write at least 10 characters of feedback first" : undefined}
            >
              Send back for changes
            </button>
          </div>
        </div>
      ) : row.reviewer_notes ? (
        <p className="text-xs text-gray-600 border-t border-gray-100 pt-3">Reviewer notes: {row.reviewer_notes}</p>
      ) : null}
    </li>
  );
}

export function AdminBlueprintReviewDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<AdminBlueprintReview[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"pending" | "all">("pending");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await fetchAdminBlueprints(filter));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (id: string, decision: "approved" | "rejected", notes: string) => {
    setBusyId(id);
    setError(null);
    try {
      await reviewAdminBlueprint(id, decision, notes);
      await load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Review failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Blueprint review queue"
        description="Every earner blueprint waits here until you confirm it. Approving publishes it and marks the earner as confirmed."
        actions={
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as "pending" | "all")}
            className="text-xs font-semibold border border-[var(--hidi-border)] rounded-lg px-3 py-2 bg-white cursor-pointer"
          >
            <option value="pending">Pending only</option>
            <option value="all">All blueprints</option>
          </select>
        }
      />
      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={rows.length === 0}
        empty={<EmptyState title="Queue is clear" description="New earner submissions will appear here for manual confirmation." />}
      >
        <ul className="space-y-4">
          {rows.map((r) => (
            <ReviewCard key={r.blueprint_id} row={r} busy={busyId === r.blueprint_id} onDecide={(d, n) => decide(r.blueprint_id, d, n)} />
          ))}
        </ul>
      </DataState>
    </div>
  );
}
