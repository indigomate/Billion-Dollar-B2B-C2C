import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, Loader2 } from 'lucide-react';
import { useWorkspace } from './workspace/useWorkspace';
import { WorkspaceShell } from './workspace/WorkspaceShell';
import { WorkspaceTabs } from './workspace/WorkspaceTabs';
import { OverviewTab } from './workspace/OverviewTab';
import { TrackerTab } from './workspace/TrackerTab';
import { PlaybookTab } from './workspace/PlaybookTab';
import { NotesTasksTab } from './workspace/NotesTasksTab';
import { DocumentsTab } from './workspace/DocumentsTab';
import { AiToolsTab } from './workspace/AiToolsTab';
import { LegalTab } from './workspace/LegalTab';
import { WorkspaceSkeleton } from './workspace/shared';

export function BlueprintWorkspace() {
  const ws = useWorkspace();

  if (ws.loading) {
    return (
      <div className="space-y-6 pb-12">
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--hidi-teal)]" />
          Opening your blueprint workspace…
        </div>
        <WorkspaceSkeleton />
      </div>
    );
  }

  if (ws.error && !ws.blueprint) {
    return (
      <div className="max-w-lg mx-auto text-center py-20 px-4">
        <p className="text-sm font-medium text-gray-800">{ws.error}</p>
        <button
          type="button"
          onClick={() => void ws.load()}
          className="inline-block mt-3 text-sm font-semibold text-[var(--hidi-teal)] cursor-pointer"
        >
          Retry
        </button>
        <Link to="/dashboard/library" className="block mt-4 text-sm font-semibold text-gray-500">
          Back to library
        </Link>
      </div>
    );
  }

  if (!ws.blueprint || !ws.workspace || !ws.ctx) return null;

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard/library"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[var(--hidi-teal)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to library
        </Link>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void ws.exportWorkspace('md')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Markdown
          </button>
          <button
            type="button"
            onClick={() => void ws.exportWorkspace('json')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            Export JSON
          </button>
        </div>
      </div>

      {ws.error ? (
        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-2">{ws.error}</p>
      ) : null}

      <WorkspaceShell ws={ws}>
        <WorkspaceTabs ws={ws} />
        {ws.tab === 'overview' && <OverviewTab ws={ws} />}
        {ws.tab === 'tracker' && <TrackerTab ws={ws} />}
        {ws.tab === 'playbook' && <PlaybookTab ws={ws} />}
        {ws.tab === 'legal' && <LegalTab ws={ws} />}
        {ws.tab === 'notes' && <NotesTasksTab ws={ws} />}
        {ws.tab === 'documents' && <DocumentsTab ws={ws} />}
        {ws.tab === 'ai' && <AiToolsTab ws={ws} />}
      </WorkspaceShell>
    </div>
  );
}
