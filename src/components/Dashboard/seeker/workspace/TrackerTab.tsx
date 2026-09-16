import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Check, Trash2, Users } from 'lucide-react';
import {
  APPLICATION_STATUS_LABELS,
  EARNER_STAGE_PLAYBOOK,
  PIPELINE_STAGE_LABELS,
  applicationStatusToPipelineStage,
  canSeekerAdvancePipeline,
} from '../../../../lib/blueprint-workspace-utils';
import { advanceEngagementPipeline } from '../../../../lib/db-service';
import { legalChecklistProgress } from '../../../../lib/legal-pathways';
import type { ApplicationStatus } from '../../../../lib/db-service';
import { STATUS_OPTIONS, type WorkspaceHook } from './useWorkspace';

const TRACK_LABELS = {
  application: 'Application',
  legal: 'Legal',
  interview: 'Interview',
} as const;

export function TrackerTab({ ws }: { ws: WorkspaceHook }) {
  const { workspace, pipelineStage, ctx } = ws;
  const [pipelineMsg, setPipelineMsg] = React.useState<string | null>(null);
  const [updatingPipeline, setUpdatingPipeline] = React.useState(false);
  if (!workspace) return null;

  const stagePlaybook = EARNER_STAGE_PLAYBOOK[pipelineStage];
  const legalProgress = legalChecklistProgress(workspace.extras.legal_checklist || []);
  const engagementId = ctx?.engagement?.engagement_id;
  const mappedStage = applicationStatusToPipelineStage(workspace.extras.application_status);
  const canUpdatePipeline =
    engagementId &&
    mappedStage &&
    canSeekerAdvancePipeline(pipelineStage, mappedStage);

  const syncPipeline = async () => {
    if (!engagementId || !mappedStage) return;
    setUpdatingPipeline(true);
    setPipelineMsg(null);
    try {
      await advanceEngagementPipeline(engagementId, mappedStage);
      setPipelineMsg(`Pipeline updated to ${PIPELINE_STAGE_LABELS[mappedStage]}.`);
      await ws.load();
    } catch (e: unknown) {
      setPipelineMsg(e instanceof Error ? e.message : 'Could not update pipeline');
    } finally {
      setUpdatingPipeline(false);
    }
  };
  const appDeadlines = workspace.extras.deadlines.filter((d) => !d.track || d.track === 'application');
  const legalDeadlines = workspace.extras.deadlines.filter((d) => d.track === 'legal');
  const interviewDeadlines = workspace.extras.deadlines.filter((d) => d.track === 'interview');

  const renderDeadlines = (
    items: typeof workspace.extras.deadlines,
    track: 'application' | 'legal' | 'interview'
  ) => (
    <ul className="space-y-2">
      {items.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              ws.updateDeadlines(
                workspace.extras.deadlines.map((x) =>
                  x.id === d.id ? { ...x, done: !x.done } : x
                )
              )
            }
            className={`w-5 h-5 rounded-md border flex items-center justify-center cursor-pointer ${
              d.done ? 'bg-[var(--hidi-teal)] border-[var(--hidi-teal)] text-white' : 'border-gray-300'
            }`}
          >
            {d.done ? <Check className="w-3 h-3" /> : null}
          </button>
          <input
            value={d.title}
            onChange={(e) =>
              ws.updateDeadlines(
                workspace.extras.deadlines.map((x) =>
                  x.id === d.id ? { ...x, title: e.target.value } : x
                ),
                { typing: true }
              )
            }
            className="flex-1 min-w-[120px] text-sm px-2 py-1 rounded-lg border border-[var(--hidi-border)]"
          />
          <input
            type="date"
            value={d.due_date}
            onChange={(e) =>
              ws.updateDeadlines(
                workspace.extras.deadlines.map((x) =>
                  x.id === d.id ? { ...x, due_date: e.target.value } : x
                ),
                { typing: true }
              )
            }
            className="text-sm px-2 py-1 rounded-lg border border-[var(--hidi-border)]"
          />
          <button
            type="button"
            onClick={() => ws.updateDeadlines(workspace.extras.deadlines.filter((x) => x.id !== d.id))}
            className="p-1 text-gray-400 hover:text-red-500 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </li>
      ))}
      {items.length === 0 ? (
        <p className="text-xs text-gray-500">No {TRACK_LABELS[track].toLowerCase()} deadlines yet.</p>
      ) : null}
    </ul>
  );

  return (
    <div className="space-y-4">
      {stagePlaybook ? (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/40 p-4">
          <p className="text-xs font-semibold text-teal-900 uppercase tracking-wider">
            Pipeline: {PIPELINE_STAGE_LABELS[pipelineStage]}
          </p>
          <p className="text-sm font-medium text-teal-950 mt-1">{stagePlaybook.title}</p>
          <ul className="mt-2 space-y-1">
            {stagePlaybook.actions.slice(0, 3).map((a) => (
              <li key={a} className="text-xs text-teal-800">
                • {a}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Career track</h3>
          <span className="text-[10px] font-semibold text-gray-400 uppercase">Application</span>
        </div>
        <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          Application status
        </label>
        <select
          value={workspace.extras.application_status}
          onChange={(e) => ws.setApplicationStatus(e.target.value as ApplicationStatus)}
          className="mt-2 w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {APPLICATION_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        {canUpdatePipeline ? (
          <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50 p-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-teal-900">
              Your status maps to <strong>{PIPELINE_STAGE_LABELS[mappedStage!]}</strong> on the global pipeline.
            </p>
            <button
              type="button"
              onClick={() => void syncPipeline()}
              disabled={updatingPipeline}
              className="px-3 py-1.5 rounded-lg bg-[var(--hidi-teal)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {updatingPipeline ? 'Updating…' : 'Update pipeline'}
            </button>
          </div>
        ) : null}
        {pipelineMsg ? <p className="mt-2 text-xs text-teal-800">{pipelineMsg}</p> : null}
        <div className="mt-4 flex items-center justify-between">
          <h4 className="text-xs font-semibold text-gray-600 flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5" />
            Deadlines
          </h4>
          <button
            type="button"
            onClick={() => ws.addDeadline('application')}
            className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
          >
            + Add
          </button>
        </div>
        <div className="mt-2">{renderDeadlines(appDeadlines, 'application')}</div>
      </div>

      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/30 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Legal track</h3>
          <button
            type="button"
            onClick={() => ws.setTab('legal')}
            className="text-xs font-semibold text-indigo-700 cursor-pointer"
          >
            Open Legal tab ({legalProgress}%)
          </button>
        </div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-semibold text-gray-600 flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5" />
            Legal deadlines
          </h4>
          <button
            type="button"
            onClick={() => ws.addDeadline('legal')}
            className="text-xs font-semibold text-indigo-700 cursor-pointer"
          >
            + Add
          </button>
        </div>
        {renderDeadlines(legalDeadlines, 'legal')}
        <div className="mt-4 flex items-center justify-between">
          <h4 className="text-xs font-semibold text-gray-600">Interview deadlines</h4>
          <button
            type="button"
            onClick={() => ws.addDeadline('interview')}
            className="text-xs font-semibold text-indigo-700 cursor-pointer"
          >
            + Add
          </button>
        </div>
        <div className="mt-2">{renderDeadlines(interviewDeadlines, 'interview')}</div>
      </div>

      <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Users className="w-4 h-4" />
            Contacts
          </h3>
          <button type="button" onClick={() => ws.addContact()} className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer">
            + Add
          </button>
        </div>
        <ul className="space-y-3">
          {workspace.extras.contacts.map((c) => (
            <li key={c.id} className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-gray-50">
              <input
                placeholder="Name"
                value={c.name}
                onChange={(e) =>
                  ws.updateContacts(
                    workspace.extras.contacts.map((x) =>
                      x.id === c.id ? { ...x, name: e.target.value } : x
                    ),
                    { typing: true }
                  )
                }
                className="text-sm px-2 py-1.5 rounded-lg border border-[var(--hidi-border)]"
              />
              <input
                placeholder="Role"
                value={c.role}
                onChange={(e) =>
                  ws.updateContacts(
                    workspace.extras.contacts.map((x) =>
                      x.id === c.id ? { ...x, role: e.target.value } : x
                    ),
                    { typing: true }
                  )
                }
                className="text-sm px-2 py-1.5 rounded-lg border border-[var(--hidi-border)]"
              />
              <input
                placeholder="Email"
                value={c.email}
                onChange={(e) =>
                  ws.updateContacts(
                    workspace.extras.contacts.map((x) =>
                      x.id === c.id ? { ...x, email: e.target.value } : x
                    ),
                    { typing: true }
                  )
                }
                className="text-sm px-2 py-1.5 rounded-lg border border-[var(--hidi-border)] sm:col-span-2"
              />
            </li>
          ))}
        </ul>
      </div>

      <Link to="/dashboard/pipeline" className="block text-center text-xs font-semibold text-[var(--hidi-teal)] hover:underline">
        View full 8-stage pipeline →
      </Link>
    </div>
  );
}
