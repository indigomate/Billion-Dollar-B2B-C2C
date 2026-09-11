import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Loader2, Scale, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../../hooks/useAuth';
import {
  createInquiry,
  fetchLegalPartners,
  fetchInquiries,
} from '../../../../lib/db-service';
import {
  LEGAL_DISCLAIMER,
  LEGAL_MILESTONE_LABELS,
  WORK_AUTH_LABELS,
  legalChecklistProgress,
  type LegalMilestone,
  type WorkAuthStatus,
} from '../../../../lib/legal-pathways';
import { PIPELINE_STAGE_LABELS } from '../../../../lib/blueprint-workspace-utils';
import { corridorLoopLabel, isLegalHandoffStage } from '../../../../lib/corridor-loop';
import type { WorkspaceHook } from './useWorkspace';

export function LegalTab({ ws }: { ws: WorkspaceHook }) {
  const { workspace, blueprint, blueprintId, pipelineStage } = ws;
  const { profile } = useAuth();
  const [lawyers, setLawyers] = useState<
    Awaited<ReturnType<typeof fetchLegalPartners>>
  >([]);
  const [loadingLawyers, setLoadingLawyers] = useState(false);
  const [selectedLawyerId, setSelectedLawyerId] = useState('');
  const [counselMsg, setCounselMsg] = useState('');
  const [counselSaving, setCounselSaving] = useState(false);
  const [counselOk, setCounselOk] = useState<string | null>(null);
  const [inquiryStatus, setInquiryStatus] = useState<string | null>(null);

  const corridor = blueprint?.destination_country || '';
  const legal = workspace?.extras.legal_checklist || [];
  const progress = legalChecklistProgress(legal);
  const hasPlus = profile?.subscription_status === 'plus_subscriber';
  const disclaimerAcked = Boolean(workspace?.extras.legal_disclaimer_ack_at);

  const loadLawyers = useCallback(async () => {
    setLoadingLawyers(true);
    try {
      const rows = await fetchLegalPartners(corridor);
      setLawyers(rows);
      if (rows[0] && !selectedLawyerId) setSelectedLawyerId(rows[0].id);
    } catch {
      setLawyers([]);
    } finally {
      setLoadingLawyers(false);
    }
  }, [corridor, selectedLawyerId]);

  useEffect(() => {
    void loadLawyers();
  }, [loadLawyers]);

  useEffect(() => {
    const id = workspace?.extras.counsel_inquiry_id;
    if (!id) return;
    void fetchInquiries()
      .then((data) => {
        const found = data.inquiries.find((i) => i.id === id);
        if (found) setInquiryStatus(found.status);
      })
      .catch(() => undefined);
  }, [workspace?.extras.counsel_inquiry_id]);

  if (!workspace || !blueprint) return null;

  const toggleLegalItem = (id: string) => {
    const updated = legal.map((i) => (i.id === id ? { ...i, done: !i.done } : i));
    void ws.persistExtras({ legal_checklist: updated });
  };

  const setWorkAuth = (status: WorkAuthStatus) => {
    void ws.persistExtras({ work_auth_status: status });
  };

  const setLegalMilestone = (milestone: LegalMilestone) => {
    void ws.persistExtras({
      legal_milestone: milestone,
      activity: [
        ...workspace.extras.activity,
        {
          at: new Date().toISOString(),
          type: 'legal',
          message: `Legal milestone: ${LEGAL_MILESTONE_LABELS[milestone]}`,
        },
      ].slice(-50),
    });
  };

  const ackDisclaimer = () => {
    void ws.persistExtras({
      legal_disclaimer_ack_at: new Date().toISOString(),
    });
  };

  const requestCounsel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disclaimerAcked) return;
    if (!counselMsg.trim()) return;
    setCounselSaving(true);
    setCounselOk(null);
    try {
      const checklistSummary = legal
        .filter((i) => i.done)
        .map((i) => i.label)
        .join('; ');
      const result = await createInquiry({
        message: `${counselMsg.trim()}\n\nWork auth: ${WORK_AUTH_LABELS[workspace.extras.work_auth_status || 'unknown']}\nChecklist progress: ${progress}%\nCompleted: ${checklistSummary || 'none yet'}`,
        corridor,
        subject: `Counsel request — ${blueprint.title || blueprint.role_title} · ${PIPELINE_STAGE_LABELS[pipelineStage] || pipelineStage}`,
        lawyer_id: hasPlus && selectedLawyerId ? selectedLawyerId : undefined,
        blueprint_id: blueprintId,
      });
      void ws.persistExtras({ counsel_inquiry_id: result.id });
      setCounselMsg('');
      setCounselOk('Inquiry sent to the legal partner network.');
      setInquiryStatus('open');
    } catch (err: unknown) {
      ws.setError(err instanceof Error ? err.message : 'Failed to send inquiry');
    } finally {
      setCounselSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 flex gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-900 leading-relaxed">
          <p className="font-semibold mb-1">Important</p>
          <p>{LEGAL_DISCLAIMER}</p>
          {!disclaimerAcked ? (
            <button
              type="button"
              onClick={ackDisclaimer}
              className="mt-3 px-3 py-1.5 rounded-lg bg-amber-800 text-white text-[11px] font-semibold cursor-pointer"
            >
              I understand — continue
            </button>
          ) : (
            <p className="mt-2 flex items-center gap-1 text-amber-800 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" /> Acknowledged
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Work authorization status
          </label>
          <select
            value={workspace.extras.work_auth_status || 'unknown'}
            onChange={(e) => setWorkAuth(e.target.value as WorkAuthStatus)}
            className="mt-2 w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
          >
            {(Object.keys(WORK_AUTH_LABELS) as WorkAuthStatus[]).map((k) => (
              <option key={k} value={k}>
                {WORK_AUTH_LABELS[k]}
              </option>
            ))}
          </select>
        </div>
        <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
          <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Legal milestone
          </label>
          <select
            value={workspace.extras.legal_milestone || 'not_started'}
            onChange={(e) => setLegalMilestone(e.target.value as LegalMilestone)}
            className="mt-2 w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
          >
            {(Object.keys(LEGAL_MILESTONE_LABELS) as LegalMilestone[]).map((k) => (
              <option key={k} value={k}>
                {LEGAL_MILESTONE_LABELS[k]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Scale className="w-4 h-4 text-[var(--hidi-teal)]" />
            Legal checklist — {corridor}
          </h3>
          <span className="text-xs font-semibold text-gray-500">{progress}% complete</span>
        </div>
        <div className="w-full h-1.5 bg-gray-100 rounded-full mb-4 overflow-hidden">
          <div
            className="h-full bg-[var(--hidi-teal)] transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
        <ul className="space-y-2">
          {legal.map((item) => (
            <li key={item.id} className="flex items-start gap-2">
              <button
                type="button"
                onClick={() => toggleLegalItem(item.id)}
                className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                  item.done
                    ? 'bg-[var(--hidi-teal)] border-[var(--hidi-teal)] text-white'
                    : 'border-gray-300'
                }`}
              >
                {item.done ? <Check className="w-3 h-3" /> : null}
              </button>
              <div className="flex-1 min-w-0">
                <p className={`text-sm ${item.done ? 'line-through text-gray-400' : 'text-gray-800'}`}>
                  {item.label}
                </p>
                {item.doc_type ? (
                  <button
                    type="button"
                    onClick={() => ws.setTab('documents')}
                    className="text-[10px] font-semibold text-[var(--hidi-teal)] cursor-pointer"
                  >
                    Upload in Documents →
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => void ws.runAi('legal_prep')}
          disabled={ws.aiLoading}
          className="mt-4 text-xs font-semibold text-violet-700 cursor-pointer disabled:opacity-50"
        >
          {ws.aiLoading ? 'Generating…' : 'Generate lawyer prep questions (AI) →'}
        </button>
      </div>

      {workspace.extras.counsel_inquiry_id ? (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 text-sm">
          <p className="font-semibold text-teal-900">Counsel inquiry submitted</p>
          <p className="text-xs text-teal-800 mt-1">
            Status: {inquiryStatus || 'open'} · ID {workspace.extras.counsel_inquiry_id.slice(0, 8)}…
          </p>
        </div>
      ) : null}

      <form
        onSubmit={requestCounsel}
        className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5 space-y-3"
      >
        <h3 className="text-sm font-semibold">Request licensed counsel</h3>
        <p className="text-xs text-gray-500">
          {isLegalHandoffStage(pipelineStage)
            ? `Pipeline is at ${PIPELINE_STAGE_LABELS[pipelineStage] || pipelineStage} (${corridorLoopLabel(pipelineStage)}). Earners stop here — you need a licensed partner.`
            : `Still ${PIPELINE_STAGE_LABELS[pipelineStage] || pipelineStage}. You can ask eligibility questions now; the visa file starts at offer.`}
        </p>
        {!hasPlus ? (
          <p className="text-xs text-gray-500">
            Pathway subscribers can pick a verified lawyer.{' '}
            <Link to="/dashboard/library" className="text-[var(--hidi-teal)] font-semibold">
              Upgrade to Pathway
            </Link>{' '}
            or broadcast to the network below.
          </p>
        ) : loadingLawyers ? (
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading partners…
          </div>
        ) : lawyers.length > 0 ? (
          <select
            value={selectedLawyerId}
            onChange={(e) => setSelectedLawyerId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
          >
            {lawyers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.full_name}
                {l.firm_name ? ` · ${l.firm_name}` : ''}
                {l.profile_verified ? ' ✓' : ''}
              </option>
            ))}
          </select>
        ) : (
          <p className="text-xs text-gray-500">No corridor-specific partners listed — inquiry will broadcast.</p>
        )}
        <textarea
          required
          value={counselMsg}
          onChange={(e) => setCounselMsg(e.target.value)}
          disabled={!disclaimerAcked}
          placeholder="Describe your situation, timeline, and what you need from licensed counsel…"
          className="w-full min-h-[90px] px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm disabled:opacity-50"
        />
        {counselOk ? <p className="text-sm text-[var(--hidi-teal)] font-medium">{counselOk}</p> : null}
        <button
          type="submit"
          disabled={counselSaving || !disclaimerAcked}
          className="px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
        >
          {counselSaving ? 'Sending…' : 'Send counsel request'}
        </button>
      </form>
    </div>
  );
}
