import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, ExternalLink, Sparkles } from 'lucide-react';
import { htmlToPlainText } from '../../../../lib/plain-text';
import type { PlaybookSection } from '../../../../lib/workspace-types';
import { openDocumentUrl } from '../../../../lib/utils';
import { EmptyAiPrompt, renderMarkdownLite } from './shared';
import type { WorkspaceHook } from './useWorkspace';

export function PlaybookTab({ ws }: { ws: WorkspaceHook }) {
  const { workspace, blueprint } = ws;
  const [expanded, setExpanded] = useState<string | null>(null);
  if (!workspace || !blueprint) return null;

  const sections: PlaybookSection[] = blueprint.playbook_sections || [];
  const docUrl = blueprint.document_url || blueprint.blueprint_document_url;
  const doneIds = new Set(workspace.extras.playbook_sections_done || []);

  const toggleSectionDone = (sectionId: string) => {
    const next = new Set(doneIds);
    if (next.has(sectionId)) next.delete(sectionId);
    else next.add(sectionId);
    void ws.persistExtras({ playbook_sections_done: Array.from(next) });
  };

  const completedCount = sections.filter((s) => doneIds.has(s.id)).length;
  const autoExtracted = useRef(false);

  useEffect(() => {
    if (autoExtracted.current || sections.length > 0 || !docUrl || ws.aiLoading) return;
    autoExtracted.current = true;
    void ws.runAi('playbook_extract');
  }, [sections.length, docUrl, ws.aiLoading]);

  return (
    <div className="space-y-4">
      {workspace.ai_summary ? (
        <div className="rounded-2xl border border-violet-200 bg-violet-50/50 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-violet-600" />
            <h3 className="text-sm font-semibold text-violet-900">AI playbook summary</h3>
          </div>
          <div className="space-y-1">{renderMarkdownLite(workspace.ai_summary)}</div>
          <button
            type="button"
            onClick={() => void ws.runAi('summary')}
            disabled={ws.aiLoading}
            className="mt-4 text-xs font-semibold text-violet-700 cursor-pointer disabled:opacity-50"
          >
            {ws.aiLoading ? 'Regenerating…' : 'Regenerate'}
          </button>
        </div>
      ) : (
        <EmptyAiPrompt label="Generate your AI playbook summary" onRun={() => void ws.runAi('summary')} loading={ws.aiLoading} />
      )}

      {docUrl ? (
        <div className="flex items-center justify-between rounded-xl border border-[var(--hidi-border)] bg-white px-4 py-2">
          <span className="text-xs font-semibold text-gray-600">Source: Earner blueprint</span>
          <button
            type="button"
            onClick={() => openDocumentUrl(docUrl)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
          >
            Open full document
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      ) : null}

      {sections.length === 0 ? (
        <EmptyAiPrompt
          label="Extract playbook sections from your blueprint document"
          onRun={() => void ws.runAi('playbook_extract')}
          loading={ws.aiLoading}
        />
      ) : (
        <>
          {sections.length > 0 ? (
            <p className="text-xs text-gray-500">
              {completedCount} / {sections.length} sections marked complete
            </p>
          ) : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {sections.map((section) => (
            <div key={section.id} className={`rounded-2xl border bg-white p-4 ${doneIds.has(section.id) ? 'border-teal-200 bg-teal-50/30' : 'border-[var(--hidi-border)]'}`}>
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setExpanded(expanded === section.id ? null : section.id)}
                  className="flex-1 flex items-center justify-between text-left cursor-pointer"
                >
                  <h4 className="text-sm font-semibold text-[var(--hidi-slate)]">{htmlToPlainText(section.title)}</h4>
                  {expanded === section.id ? (
                    <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSectionDone(section.id)}
                  className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                    doneIds.has(section.id)
                      ? 'bg-[var(--hidi-teal)] border-[var(--hidi-teal)] text-white'
                      : 'border-gray-300'
                  }`}
                  title="Mark section complete"
                >
                  {doneIds.has(section.id) ? <Check className="w-3 h-3" /> : null}
                </button>
              </div>
              <ul className="space-y-1.5 mt-2">
                {section.items.slice(0, expanded === section.id ? undefined : 4).map((item) => (
                  <li key={item} className="text-xs text-gray-600 flex gap-2">
                    <span className="text-[var(--hidi-teal)] shrink-0">•</span>
                    {htmlToPlainText(item)}
                  </li>
                ))}
              </ul>
              {section.title.toLowerCase().includes('legal') ? (
                <button
                  type="button"
                  onClick={() => ws.setTab('legal')}
                  className="mt-2 text-[10px] font-semibold text-indigo-700 cursor-pointer"
                >
                  Open Legal tab →
                </button>
              ) : null}
              {section.title.toLowerCase().includes('cv') ? (
                <button
                  type="button"
                  onClick={() => ws.setTab('ai')}
                  className="mt-2 text-[10px] font-semibold text-violet-700 cursor-pointer"
                >
                  Tailor CV in AI tools →
                </button>
              ) : null}
            </div>
          ))}
        </div>
        </>
      )}
    </div>
  );
}
