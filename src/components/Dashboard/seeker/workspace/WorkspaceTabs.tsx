import React from 'react';
import {
  BookOpen,
  ClipboardList,
  FileText,
  FolderOpen,
  Scale,
  Sparkles,
  Target,
} from 'lucide-react';
import type { WorkspaceTabId } from '../../../../lib/workspace-types';
import type { WorkspaceHook } from './useWorkspace';

const TABS: { id: WorkspaceTabId; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <BookOpen className="w-4 h-4" /> },
  { id: 'tracker', label: 'Application tracker', icon: <Target className="w-4 h-4" /> },
  { id: 'playbook', label: 'Playbook', icon: <FileText className="w-4 h-4" /> },
  { id: 'legal', label: 'Legal', icon: <Scale className="w-4 h-4" /> },
  { id: 'notes', label: 'Notes & tasks', icon: <FolderOpen className="w-4 h-4" /> },
  { id: 'documents', label: 'Documents', icon: <ClipboardList className="w-4 h-4" /> },
  { id: 'ai', label: 'AI tools', icon: <Sparkles className="w-4 h-4" /> },
];

export function WorkspaceTabs({ ws }: { ws: WorkspaceHook }) {
  return (
    <div className="flex flex-wrap gap-2 border-b border-[var(--hidi-border)] pb-3">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => ws.setTab(t.id)}
          className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
            ws.tab === t.id ? 'bg-[var(--hidi-slate)] text-white' : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}
