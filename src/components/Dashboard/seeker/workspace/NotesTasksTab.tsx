import React from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { ChecklistItem } from '../../../../lib/db-service';
import type { WorkspaceHook } from './useWorkspace';

function ChecklistPanel({
  checklist,
  onToggle,
  onAdd,
  onRemove,
  onTextChange,
}: {
  checklist: ChecklistItem[];
  onToggle: (id: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onTextChange: (id: string, text: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold">Action checklist</h3>
        <button type="button" onClick={onAdd} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer">
          <Plus className="w-3.5 h-3.5" />
          Add task
        </button>
      </div>
      <ul className="space-y-2">
        {checklist.map((item) => (
          <li key={item.id} className="flex items-start gap-2 group">
            <button
              type="button"
              onClick={() => onToggle(item.id)}
              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                item.done ? 'bg-[var(--hidi-teal)] border-[var(--hidi-teal)] text-white' : 'border-gray-300'
              }`}
            >
              {item.done ? <Check className="w-3 h-3" /> : null}
            </button>
            <input
              value={item.text}
              onChange={(e) => onTextChange(item.id, e.target.value)}
              className={`flex-1 text-sm bg-transparent border-none outline-none ${
                item.done ? 'line-through text-gray-400' : 'text-gray-800'
              }`}
            />
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function NotesTasksTab({ ws }: { ws: WorkspaceHook }) {
  const { workspace } = ws;
  if (!workspace) return null;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
        <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Folder label</label>
        <input
          value={workspace.folder_label || ''}
          onChange={(e) => ws.onFolderLabelChange(e.target.value)}
          placeholder="e.g. Poland 2026 applications"
          className="mt-2 w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
        />
      </div>
      <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
        <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Private notes</label>
        <div className="flex flex-wrap gap-2 mt-2 mb-2">
          {[
            { label: 'Earner questions', text: 'Questions for earner call:\n1. \n2. \n3. ' },
            { label: 'Lawyer questions', text: 'Questions for lawyer:\n1. Work authorization route\n2. Document checklist\n3. Timeline\n' },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => ws.onNotesChange(workspace.notes ? `${workspace.notes}\n\n${t.text}` : t.text)}
              className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 cursor-pointer"
            >
              + {t.label}
            </button>
          ))}
        </div>
        <textarea
          value={workspace.notes}
          onChange={(e) => ws.onNotesChange(e.target.value)}
          placeholder="Track deadlines, recruiter contacts, interview feedback…"
          className="mt-2 w-full min-h-[140px] px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm resize-y"
        />
      </div>
      <ChecklistPanel
        checklist={workspace.checklist}
        onToggle={ws.toggleChecklist}
        onAdd={ws.addChecklistItem}
        onRemove={ws.removeChecklistItem}
        onTextChange={ws.updateChecklistText}
      />
    </div>
  );
}
