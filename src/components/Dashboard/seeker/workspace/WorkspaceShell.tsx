import React from 'react';
import { BadgeCheck, Calendar, Loader2, MessageCircle, Scale, Sparkles, User } from 'lucide-react';
import {
  APPLICATION_STATUS_LABELS,
  PIPELINE_STAGE_LABELS,
} from '../../../../lib/blueprint-workspace-utils';
import { legalChecklistProgress } from '../../../../lib/legal-pathways';
import { ProgressRing, SaveIndicator } from './shared';
import type { WorkspaceHook } from './useWorkspace';

export function WorkspaceShell({ ws, children }: { ws: WorkspaceHook; children: React.ReactNode }) {
  const { workspace, blueprint, ctx, upcoming, pipelineStage, saveState } = ws;
  if (!workspace || !blueprint || !ctx) return null;

  const title = blueprint.title || blueprint.role_title;
  const legalPct = legalChecklistProgress(workspace.extras.legal_checklist || []);

  return (
    <>
      <div className="rounded-2xl border border-[var(--hidi-border)] bg-gradient-to-br from-[var(--hidi-slate)] via-[#1a2744] to-[var(--hidi-teal)] p-6 sm:p-8 text-white overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
        <div className="relative flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              Premium workspace
            </span>
            <h1 className="text-2xl sm:text-3xl font-display tracking-tight">{title}</h1>
            <p className="text-sm text-white/80">
              {blueprint.company_name || 'Verified employer'} · {blueprint.destination_country} ·{' '}
              {blueprint.industry_track || 'general'}
            </p>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="px-2 py-1 rounded-full bg-white/10">
                {APPLICATION_STATUS_LABELS[workspace.extras.application_status]}
              </span>
              <span className="px-2 py-1 rounded-full bg-white/10">
                Pipeline: {PIPELINE_STAGE_LABELS[pipelineStage] || pipelineStage}
              </span>
              {ctx.match.score !== null ? (
                <span className="px-2 py-1 rounded-full bg-white/10">Match {ctx.match.score}%</span>
              ) : null}
              {ws.unreadGuidance > 0 ? (
                <span className="px-2 py-1 rounded-full bg-amber-400/20 text-amber-100">
                  {ws.unreadGuidance} new from earner
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <ProgressRing percent={workspace.progress_percent} breakdown={workspace.progress_breakdown} />
            <div className="text-xs text-white/80 space-y-1">
              <p className="font-semibold text-white">Task progress</p>
              <p>
                {workspace.checklist.filter((c) => c.done).length} / {workspace.checklist.length} done
              </p>
              {upcoming ? (
                <p className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Next: {upcoming.title} ({upcoming.due_date})
                </p>
              ) : null}
              <SaveIndicator state={saveState} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
        <div className="space-y-4 min-w-0">{children}</div>
        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start lg:z-10">
          <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-3">
              Your corridor earner
            </p>
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
                <User className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold flex items-center gap-1.5">
                  {blueprint.earner.full_name}
                  {blueprint.earner.verified ? (
                    <BadgeCheck className="w-4 h-4 text-[var(--hidi-teal)]" />
                  ) : null}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {blueprint.earner.company || blueprint.company_name || 'Verified earner'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void ws.messageEarner()}
              disabled={ws.messaging}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {ws.messaging ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MessageCircle className="w-4 h-4" />
              )}
              Message earner
            </button>
          </div>
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-400 mb-2">
              Legal pathway
            </p>
            <p className="text-sm font-semibold text-indigo-950">{legalPct}% checklist done</p>
            <p className="text-xs text-indigo-800/80 mt-1">
              Milestone: {(workspace.extras.legal_milestone || 'not_started').replace(/_/g, ' ')}
            </p>
            <button
              type="button"
              onClick={() => ws.setTab('legal')}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-indigo-200 bg-white text-indigo-900 text-xs font-semibold cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              Open Legal tab
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
