import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText, Loader2, RefreshCw } from "lucide-react";
import { useAuth } from "../../../../hooks/useAuth";
import {
  downloadCvExport,
  fetchCvVersions,
  fetchMasterCv,
  pasteMasterCv,
  saveMasterCvDocument,
} from "../../../../lib/cv/api";
import type { CvExportFormat, CvVersion, MasterCv } from "../../../../lib/cv/types";
import type { TailoredCvDocument } from "../../../../lib/placement/types";
import { readCorridorFromOnboarding } from "../../../../lib/corridor-profile";
import { relativeTime } from "../../../../lib/notification-routes";
import { applicationStatusLabel, normalizeApplicationStatus } from "../../../../lib/placement/application-status";
import { DataState, EmptyState, PageHeader } from "../../shell/ui";
import { CvDropZone } from "./CvDropZone";
import { CvEditor } from "./CvEditor";
import { CvHealthPanel } from "./CvHealthPanel";

function ExportButtons({
  cvId,
  onError,
  size = "md",
}: {
  cvId?: string;
  onError: (message: string) => void;
  size?: "sm" | "md";
}) {
  const [busy, setBusy] = useState<CvExportFormat | null>(null);
  const run = async (format: CvExportFormat) => {
    setBusy(format);
    try {
      await downloadCvExport(format, cvId);
    } catch (e: unknown) {
      onError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(null);
    }
  };
  const cls =
    size === "sm"
      ? "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 text-[11px] font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
      : "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50";
  return (
    <div className="flex flex-wrap gap-2">
      {(["pdf", "docx", "md"] as CvExportFormat[]).map((format) => (
        <button key={format} type="button" disabled={Boolean(busy)} onClick={() => void run(format)} className={cls}>
          {busy === format ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          {format === "pdf" ? "PDF" : format === "docx" ? "Word" : "Markdown"}
        </button>
      ))}
    </div>
  );
}

function PasteBox({ onSaved, onError }: { onSaved: (master: MasterCv) => void; onError: (m: string) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      onSaved(await pasteMasterCv(text));
      setText("");
    } catch (e: unknown) {
      onError(e instanceof Error ? e.message : "Could not read that text");
    } finally {
      setBusy(false);
    }
  };
  return (
    <details className="rounded-2xl border border-gray-200 bg-white">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-gray-700 select-none">Or paste the text instead</summary>
      <div className="px-4 pb-4 space-y-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste your whole CV here…"
          className="w-full min-h-[160px] rounded-xl border border-gray-200 px-3 py-2 text-sm"
        />
        <button
          type="button"
          disabled={busy || text.trim().length < 120}
          onClick={() => void submit()}
          className="px-4 py-2 rounded-xl bg-[var(--hidi-slate)] text-white text-xs font-semibold disabled:opacity-50"
        >
          {busy ? "Reading…" : "Use this text"}
        </button>
      </div>
    </details>
  );
}

function VersionsList({ versions, onError }: { versions: CvVersion[]; onError: (m: string) => void }) {
  if (!versions.length) {
    return (
      <EmptyState
        title="No tailored versions yet"
        description="Open a job and tap Industry CV. HIDI runs the deep report first, then rewrites your uploaded CV for that listing. Word and PDF land here."
        action={
          <Link to="/dashboard/opportunities" className="px-4 py-2 rounded-lg bg-[var(--hidi-slate)] text-white text-sm font-semibold">
            Browse jobs
          </Link>
        }
      />
    );
  }
  return (
    <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white">
      {versions.map((v) => (
        <li key={v.id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[var(--hidi-slate)] truncate">
              {v.jobTitle}
              {v.company ? <span className="text-gray-500 font-normal"> · {v.company}</span> : null}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              {relativeTime(v.updatedAt)}
              {v.applicationStatus ? ` · ${applicationStatusLabel(normalizeApplicationStatus(v.applicationStatus))}` : " · not tracked yet"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link to={`/dashboard/opportunities?job=${v.jobId}`} className="text-xs font-semibold text-[var(--hidi-teal)]">
              Open job
            </Link>
            <ExportButtons cvId={v.id} onError={onError} size="sm" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CvStudio() {
  const { profile } = useAuth();
  const corridor = readCorridorFromOnboarding(profile?.onboardingData, "seeker");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [master, setMaster] = useState<MasterCv | null>(null);
  const [draft, setDraft] = useState<TailoredCvDocument | null>(null);
  const [versions, setVersions] = useState<CvVersion[]>([]);
  const [saving, setSaving] = useState(false);
  const dirtyRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [{ master: m }, list] = await Promise.all([fetchMasterCv(), fetchCvVersions()]);
      setMaster(m);
      setDraft(m?.document ?? null);
      setVersions(list);
      dirtyRef.current = false;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load your CV");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = useMemo(() => Boolean(master && draft && JSON.stringify(master.document) !== JSON.stringify(draft)), [master, draft]);

  useEffect(() => {
    dirtyRef.current = dirty;
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const onIngested = (m: MasterCv) => {
    setMaster(m);
    setDraft(m.document);
    setNotice(
      `Read ${m.fileName || "your CV"}: ${m.document.experience.length} roles, ${m.document.skills.length} skills. Check the sections below — HIDI never guesses, so fix anything the parser missed.`
    );
    setError(null);
  };

  const onSave = async () => {
    if (!draft) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await saveMasterCvDocument(draft);
      setMaster(saved);
      setDraft(saved.document);
      setNotice(`Saved as v${saved.version}. Health rescored: ${saved.health?.score ?? "—"}/100.`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Your CV"
        description={
          corridor.hasCorridor
            ? `One master CV, scored for ${corridor.destination} recruiters, tailored per job from the Jobs tab. Uploading, editing, scoring and exporting are free.`
            : "One master CV that every job match, report and tailored version builds on. Uploading, editing, scoring and exporting are free."
        }
        actions={
          master ? (
            <button
              type="button"
              disabled={saving || !dirty}
              onClick={() => void onSave()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              {saving ? "Saving…" : dirty ? "Save & rescore" : `Saved · v${master.version}`}
            </button>
          ) : null
        }
      />

      <DataState loading={loading} error={error && !master ? error : null} onRetry={load}>
        {!master ? (
          <div className="max-w-2xl space-y-4">
            <div className="rounded-2xl bg-white border border-[var(--hidi-border)] p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-[var(--hidi-teal)]/10 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-[var(--hidi-teal)]" />
                </div>
                <div>
                  <h2 className="text-lg font-display text-[var(--hidi-slate)]">Start with the CV you have</h2>
                  <p className="text-xs text-gray-500">HIDI reads it, scores it, and uses it for every job match from now on.</p>
                </div>
              </div>
              <CvDropZone onUploaded={onIngested} onError={setError} />
              {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}
            </div>
            <PasteBox onSaved={onIngested} onError={setError} />
            <button
              type="button"
              onClick={() => {
                const blank: TailoredCvDocument = {
                  fullName: profile?.fullName || "",
                  headline: "",
                  summary: "",
                  location: corridor.origin || "",
                  contact: profile?.email || "",
                  skills: [],
                  experience: [],
                  education: [],
                  extras: [],
                  truthfulnessNote: "HIDI rewrites wording and keyword emphasis. It must not invent employers, dates, degrees, or metrics.",
                  generatedBy: "rules",
                };
                setMaster({
                  document: blank,
                  parsed: null,
                  sourceText: "",
                  fileName: null,
                  fileType: null,
                  fileSize: null,
                  version: 0,
                  health: null,
                  updatedAt: new Date().toISOString(),
                });
                setDraft(blank);
              }}
              className="text-xs font-semibold text-gray-600 underline underline-offset-2"
            >
              No CV yet? Start from a blank one
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6">
            <div className="space-y-5 min-w-0">
              {notice ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3 text-sm text-emerald-900 flex items-start justify-between gap-3">
                  <span>{notice}</span>
                  <button type="button" onClick={() => setNotice(null)} className="text-emerald-700 text-xs font-semibold">
                    Dismiss
                  </button>
                </div>
              ) : null}
              {error ? <p className="text-sm text-red-600">{error}</p> : null}

              <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
                {draft ? <CvEditor document={draft} onChange={setDraft} /> : null}
                <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[11px] text-gray-400 max-w-sm">{draft?.truthfulnessNote}</p>
                  <button
                    type="button"
                    disabled={saving || !dirty}
                    onClick={() => void onSave()}
                    className="px-4 py-2 rounded-xl bg-[var(--hidi-slate)] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {saving ? "Saving…" : dirty ? "Save & rescore" : "Saved"}
                  </button>
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-display text-[var(--hidi-slate)]">Tailored versions ({versions.length})</h2>
                  <Link to="/dashboard/opportunities" className="text-xs font-semibold text-[var(--hidi-teal)]">
                    Tailor for a job
                  </Link>
                </div>
                <VersionsList versions={versions} onError={setError} />
              </section>
            </div>

            <aside className="space-y-4 order-first lg:order-none lg:sticky lg:top-24 self-start">
              {master.health ? (
                <CvHealthPanel health={master.health} destination={corridor.destination || null} />
              ) : (
                <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-5 text-sm text-gray-600">
                  Save once to get your first health score.
                </div>
              )}

              <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Export master CV</p>
                <ExportButtons onError={setError} />
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  Single-column, real text, standard fonts — the layout applicant-tracking systems parse cleanly. Word is editable.
                </p>
              </section>

              <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Replace source file</p>
                <CvDropZone
                  compact
                  current={{ fileName: master.fileName, version: master.version, updatedAt: master.updatedAt }}
                  onUploaded={onIngested}
                  onError={setError}
                />
                <p className="text-[11px] text-gray-500">
                  Replacing re-parses from scratch and overwrites your edits. Updated {relativeTime(master.updatedAt)}.
                </p>
              </section>
            </aside>
          </div>
        )}
      </DataState>
    </div>
  );
}
