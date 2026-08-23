import React, { useEffect } from 'react';
import { ArrowRight, FileText, Scale, Sparkles, Target, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PIPELINE_STAGE_LABELS } from '../../../../lib/blueprint-workspace-utils';
import { computeNextAction } from '../../../../lib/workspace-next-action';
import { legalChecklistProgress } from '../../../../lib/legal-pathways';
import { ActionCard } from './shared';
import { openDocumentUrl } from '../../../../lib/utils';
import type { WorkspaceHook } from './useWorkspace';

export function OverviewTab({ ws }: { ws: WorkspaceHook }) {
  const { workspace, blueprint, ctx } = ws;
  if (!workspace || !blueprint || !ctx) return null;

  const docUrl = blueprint.document_url || blueprint.blueprint_document_url;
  const readIds = new Set(workspace.extras.guidance_read_ids || []);
  const nextAction = computeNextAction(workspace);
  const legalProgress = legalChecklistProgress(workspace.extras.legal_checklist || []);

  useEffect(() => {
    const unread = workspace.extras.earner_guidance.filter((g) => !readIds.has(g.id)).map((g) => g.id);
    if (unread.length) ws.markGuidanceRead(unread);
  }, [workspace.extras.earner_guidance.length]);

  return (
    <div className="space-y-4">
      {nextAction ? (
        <button
          type="button"
          onClick={() => ws.setTab(nextAction.tab)}
          className="w-full rounded-2xl border-2 border-[var(--hidi-teal)] bg-teal-50/60 p-4 text-left cursor-pointer hover:bg-teal-50 transition-colors"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--hidi-teal)] mb-1">
            Next best action
          </p>
          <p className="text-sm font-semibold text-gray-900 flex items-center justify-between gap-2">
            {nextAction.label}
            <ArrowRight className="w-4 h-4 shrink-0 text-[var(--hidi-teal)]" />
          </p>
        </button>
      ) : null}
      {!workspace.extras.coach_marks_dismissed ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-amber-900">
            <p className="font-semibold mb-1">Start here</p>
            <p>Read blueprint → Legal checklist → Generate AI summary → Message your earner</p>
          </div>
          <button
            type="button"
            onClick={() => ws.dismissCoachMarks()}
            className="text-xs font-semibold text-amber-800 cursor-pointer"
          >
            Got it
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <ActionCard
          icon={<FileText className="w-5 h-5" />}
          title="Source document"
          desc="Earner blueprint PDF"
          onClick={() => docUrl && openDocumentUrl(docUrl)}
          disabled={!docUrl}
        />
        <ActionCard
          icon={<Sparkles className="w-5 h-5" />}
          title="AI summary"
          desc="Generate playbook overview"
          onClick={() => void ws.runAi('summary')}
          disabled={ws.aiLoading}
        />
        <ActionCard
          icon={<Target className="w-5 h-5" />}
          title="Application tracker"
          desc="Status, deadlines, contacts"
          onClick={() => ws.setTab('tracker')}
        />
        <ActionCard
          icon={<Scale className="w-5 h-5" />}
          title="Legal pathway"
          desc={`${legalProgress}% checklist complete`}
          onClick={() => ws.setTab('legal')}
        />
      </div>

      {ctx.match.score !== null && ctx.match.reasons.length > 0 ? (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4">
          <p className="text-sm font-semibold text-teal-900">Profile match: {ctx.match.score}%</p>
          <ul className="mt-2 space-y-1">
            {ctx.match.reasons.slice(0, 4).map((r) => (
              <li key={r} className="text-xs text-teal-800">
                • {r}
              </li>
            ))}
          </ul>
          <Link to="/dashboard/settings" className="inline-block mt-2 text-xs font-semibold text-teal-700 hover:underline">
            Improve match in profile →
          </Link>
        </div>
      ) : null}

      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5">
        <h3 className="text-sm font-semibold text-indigo-950 flex items-center gap-2 mb-3">
          <User className="w-4 h-4" />
          Guidance from your earner
        </h3>
        {workspace.extras.earner_guidance?.length ? (
          <ul className="space-y-3 max-h-64 overflow-y-auto">
            {[...workspace.extras.earner_guidance].reverse().slice(0, 6).map((g) => (
              <li key={g.id} className="rounded-xl bg-white border border-indigo-100 p-3">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  {g.pipeline_stage ? (
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                      {PIPELINE_STAGE_LABELS[g.pipeline_stage] || g.pipeline_stage.replace(/_/g, ' ')}
                    </span>
                  ) : null}
                  <span className="text-[10px] text-gray-400">{new Date(g.at).toLocaleString()}</span>
                </div>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{g.message}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-indigo-800/80">
            Your earner will post step-by-step instructions here. Use Message earner if you have questions.
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
        <h3 className="text-sm font-semibold mb-3">Recent activity</h3>
        {workspace.extras.activity.length === 0 ? (
          <p className="text-xs text-gray-500">Actions you take in this workspace appear here.</p>
        ) : (
          <ul className="space-y-2 max-h-40 overflow-y-auto">
            {[...workspace.extras.activity].reverse().slice(0, 8).map((a, i) => (
              <li key={`${a.at}-${i}`} className="text-xs text-gray-600">
                <span className="text-gray-400">{new Date(a.at).toLocaleString()} — </span>
                {a.message}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
