import React, { useRef } from 'react';
import { FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { openDocumentUrl } from '../../../../lib/utils';
import { uploadSeekerDocument } from '../../../../lib/db-service';
import type { WorkspaceDocLink } from '../../../../lib/db-service';
import type { WorkspaceHook } from './useWorkspace';

const DOC_CATEGORIES = [
  { id: 'cv', label: 'CV' },
  { id: 'cover_letter', label: 'Cover letter' },
  { id: 'legal', label: 'Legal' },
  { id: 'offer', label: 'Offer' },
  { id: 'other', label: 'Other' },
] as const;

export function DocumentsTab({ ws }: { ws: WorkspaceHook }) {
  const { workspace, blueprint, blueprintId } = ws;
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);

  if (!workspace || !blueprint) return null;

  const docUrl = blueprint.document_url || blueprint.blueprint_document_url;

  const handleUpload = async (file: File) => {
    if (!blueprintId) return;
    setUploading(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      const dataBase64 = btoa(binary);
      const result = await uploadSeekerDocument({
        blueprintId,
        filename: file.name,
        contentType: file.type || 'application/octet-stream',
        dataBase64,
        purpose: 'document_vault',
      });
      ws.addDocLink({
        id: crypto.randomUUID(),
        label: file.name,
        url: result.url,
        category: file.name.toLowerCase().includes('cv') ? 'cv' : 'other',
      });
    } catch (e: unknown) {
      ws.setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => docUrl && openDocumentUrl(docUrl)}
        disabled={!docUrl}
        className="w-full flex items-center gap-3 p-4 rounded-2xl border-2 border-[var(--hidi-teal)] bg-teal-50 text-left cursor-pointer disabled:opacity-50"
      >
        <FileText className="w-6 h-6 text-[var(--hidi-teal)]" />
        <div>
          <p className="text-sm font-semibold">Earner blueprint document</p>
          <p className="text-xs text-gray-600">Primary source material from your unlock</p>
        </div>
      </button>

      <div
        className={`rounded-2xl border border-[var(--hidi-border)] bg-white p-5 transition-colors ${
          dragOver ? 'border-[var(--hidi-teal)] bg-teal-50/30' : ''
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void handleUpload(f);
        }}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Your document vault</h3>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer disabled:opacity-50"
            >
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              Upload
            </button>
            <button type="button" onClick={() => ws.addDocLink()} className="text-xs font-semibold text-gray-600 cursor-pointer">
              + Link
            </button>
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          accept=".pdf,.doc,.docx,.txt,.md,image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleUpload(f);
            e.target.value = '';
          }}
        />
        <p className="text-xs text-gray-500 mb-3">
          Upload CV, cover letter, legal documents, or offer letters — categorized for your vault.
        </p>
        <ul className="space-y-2">
          {workspace.extras.document_links.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2">
              <select
                value={d.category || 'other'}
                onChange={(e) =>
                  ws.updateDocLinks(
                    workspace.extras.document_links.map((x) =>
                      x.id === d.id
                        ? { ...x, category: e.target.value as WorkspaceDocLink['category'] }
                        : x
                    )
                  )
                }
                className="text-xs px-2 py-1.5 rounded-lg border border-[var(--hidi-border)]"
              >
                {DOC_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                value={d.label}
                onChange={(e) =>
                  ws.updateDocLinks(
                    workspace.extras.document_links.map((x) =>
                      x.id === d.id ? { ...x, label: e.target.value } : x
                    ),
                    { typing: true }
                  )
                }
                placeholder="Label"
                className="w-32 text-sm px-2 py-1.5 rounded-lg border border-[var(--hidi-border)]"
              />
              <input
                value={d.url}
                onChange={(e) =>
                  ws.updateDocLinks(
                    workspace.extras.document_links.map((x) =>
                      x.id === d.id ? { ...x, url: e.target.value } : x
                    ),
                    { typing: true }
                  )
                }
                placeholder="https://…"
                className="flex-1 min-w-[160px] text-sm px-2 py-1.5 rounded-lg border border-[var(--hidi-border)]"
              />
              {d.url ? (
                <button
                  type="button"
                  onClick={() => openDocumentUrl(d.url)}
                  className="text-xs font-semibold text-[var(--hidi-teal)] cursor-pointer"
                >
                  Open
                </button>
              ) : null}
              {d.label.toLowerCase().includes('cv') && d.url ? (
                <button
                  type="button"
                  onClick={() => ws.setTab('ai')}
                  className="text-xs font-semibold text-violet-700 cursor-pointer"
                >
                  Review in AI
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => ws.updateDocLinks(workspace.extras.document_links.filter((x) => x.id !== d.id))}
                className="p-1 text-gray-400 hover:text-red-500 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
