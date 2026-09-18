import React, { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import type { WorkspaceHook } from './useWorkspace';
import { htmlToPlainText } from '../../../../lib/plain-text';

export function AiToolsTab({ ws }: { ws: WorkspaceHook }) {
  const { workspace } = ws;
  const [chatInput, setChatInput] = useState('');
  const cvFromVault = workspace?.extras.document_links.find((d) =>
    d.label.toLowerCase().includes('cv')
  )?.url;

  if (!workspace) return null;

  return (
    <div className="space-y-4">
      {ws.aiOffline ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          AI is running in offline mode. Responses may be limited — use earner guidance and messaging for live help.
        </div>
      ) : null}
      <div className="rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
        <h3 className="text-sm font-semibold mb-2">CV draft review</h3>
        {cvFromVault && !workspace.extras.cv_draft.trim() ? (
          <button
            type="button"
            onClick={() => ws.onCvDraftChange(`[Review document from vault: ${cvFromVault}]`)}
            className="mb-2 text-xs font-semibold text-violet-700 cursor-pointer"
          >
            Pre-fill from vault CV link →
          </button>
        ) : null}
        <textarea
          value={workspace.extras.cv_draft}
          onChange={(e) => ws.onCvDraftChange(e.target.value)}
          placeholder="Paste your CV draft here for AI feedback tailored to this blueprint…"
          className="w-full min-h-[120px] px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
        />
        <button
          type="button"
          onClick={() => void ws.runAi('cv_review')}
          disabled={ws.aiLoading || !workspace.extras.cv_draft.trim()}
          className="mt-2 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
        >
          Review my CV
        </button>
      </div>

      <button
        type="button"
        onClick={() => void ws.runAi('interview_prep')}
        disabled={ws.aiLoading}
        className="w-full px-4 py-3 rounded-xl border border-violet-200 bg-violet-50 text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50 cursor-pointer"
      >
        Generate interview prep pack
      </button>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void ws.runAi('legal_prep')}
          disabled={ws.aiLoading}
          className="px-4 py-3 rounded-xl border border-indigo-200 bg-indigo-50 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
        >
          Lawyer prep questions
        </button>
        <button
          type="button"
          onClick={() => void ws.runAi('offer_review')}
          disabled={ws.aiLoading}
          className="px-4 py-3 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
        >
          Offer / contract comparison
        </button>
      </div>

      <div className="rounded-2xl border border-[var(--hidi-border)] bg-white flex flex-col min-h-[320px]">
        <div className="p-4 border-b border-[var(--hidi-border)]">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-600" />
            Ask your AI guide
          </h3>
          {ws.aiOffline ? (
            <p className="text-[10px] text-amber-700 mt-1">
              AI is in offline mode — check earner guidance or message your earner for live help.
            </p>
          ) : null}
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[280px]">
          {workspace.ai_chat.map((msg, i) => (
            <div
              key={`${msg.at}-${i}`}
              className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'ml-auto bg-[var(--hidi-slate)] text-white'
                  : 'bg-gray-50 text-gray-800 border border-gray-100'
              }`}
            >
              {htmlToPlainText(msg.content)}
            </div>
          ))}
          {ws.aiLoading ? (
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Thinking…
            </div>
          ) : null}
        </div>
        <div className="p-4 border-t border-[var(--hidi-border)] flex gap-2">
          <input
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (chatInput.trim()) {
                  void ws.runAi('chat', chatInput.trim());
                  setChatInput('');
                }
              }
            }}
            placeholder="Ask about this blueprint…"
            className="flex-1 px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
          <button
            type="button"
            onClick={() => {
              if (chatInput.trim()) {
                void ws.runAi('chat', chatInput.trim());
                setChatInput('');
              }
            }}
            disabled={ws.aiLoading || !chatInput.trim()}
            className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
