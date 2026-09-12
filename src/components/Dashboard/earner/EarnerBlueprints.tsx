import React, { useCallback, useEffect, useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import {
  IntakeBlueprint,
  archiveMyBlueprint,
  fetchMyBlueprints,
  uploadBlueprint,
} from "../../../lib/db-service";
import { getApiUrl, hidiFetch } from "../../../lib/api-config";
import { requireBearerHeaders } from "../../../lib/auth-token";
import { openDocumentUrl } from "../../../lib/utils";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

export function EarnerBlueprints() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<IntakeBlueprint[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [attachedFileName, setAttachedFileName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    role_title: "",
    company_name: "",
    destination_country: "",
    description_text: "",
    token_price: "49",
    blueprint_document_url: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchMyBlueprints());
    } catch (e: any) {
      setError(e?.message || "Failed to load blueprints");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const clearAttachment = () => {
    setAttachedFileName("");
    setForm((f) => ({ ...f, blueprint_document_url: "" }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const onFile = async (file: File | null) => {
    if (!file) return;
    setAttachedFileName(file.name);
    setUploading(true);
    setError(null);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = "";
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      const dataBase64 = btoa(binary);
      const res = await hidiFetch(getApiUrl("/api/uploads"), {
        method: "POST",
        headers: await requireBearerHeaders(),
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type || "application/octet-stream",
          dataBase64,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Upload failed");
      setForm((f) => ({ ...f, blueprint_document_url: data.url }));
    } catch (e: any) {
      setError(e?.message || "Upload failed");
      setAttachedFileName("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } finally {
      setUploading(false);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await uploadBlueprint({
        guide_id: "",
        role_title: form.role_title,
        company_name: form.company_name,
        destination_country: form.destination_country || "global",
        blueprint_document_url: form.blueprint_document_url,
        blueprint_status: "active",
        title: form.role_title,
        description_text: form.description_text,
        token_price: form.token_price,
      } as any);
      setShowForm(false);
      setForm({
        role_title: "",
        company_name: "",
        destination_country: "",
        description_text: "",
        token_price: "49",
        blueprint_document_url: "",
      });
      setAttachedFileName("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      await load();
    } catch (err: any) {
      setError(err?.message || "Failed to create blueprint");
    } finally {
      setSaving(false);
    }
  };

  const archive = async (id: string) => {
    try {
      await archiveMyBlueprint(id);
      await load();
    } catch (e: any) {
      setError(e?.message || "Failed to archive");
    }
  };

  return (
    <div>
      <PageHeader
        title="My blueprints"
        description="Publish placement guides seekers can unlock from the marketplace."
        actions={
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold cursor-pointer"
          >
            {showForm ? "Cancel" : "New blueprint"}
          </button>
        }
      />

      {showForm ? (
        <form
          onSubmit={create}
          className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 mb-8 grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <input
            required
            placeholder="Role title"
            value={form.role_title}
            onChange={(e) => setForm({ ...form, role_title: e.target.value })}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
          <input
            placeholder="Company"
            value={form.company_name}
            onChange={(e) => setForm({ ...form, company_name: e.target.value })}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
          <input
            placeholder="Destination country"
            value={form.destination_country}
            onChange={(e) => setForm({ ...form, destination_country: e.target.value })}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
          <input
            placeholder="Price (USD)"
            value={form.token_price}
            onChange={(e) => setForm({ ...form, token_price: e.target.value })}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
          {!attachedFileName ? (
            <input
              placeholder="Document URL (or upload below)"
              value={form.blueprint_document_url}
              onChange={(e) => setForm({ ...form, blueprint_document_url: e.target.value })}
              className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm sm:col-span-2"
            />
          ) : null}
          <div className="sm:col-span-2 space-y-2">
            <p className="text-xs font-medium text-gray-600">
              Upload blueprint file (PDF / DOC / image, max 8MB)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
              onChange={(e) => onFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-[var(--hidi-teal)] bg-teal-50 text-[var(--hidi-teal)] text-sm font-semibold hover:bg-teal-100 disabled:opacity-50 cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              {attachedFileName ? "Change file" : "Choose file"}
            </button>
            {uploading ? <p className="text-xs text-[var(--hidi-teal)]">Uploading…</p> : null}
            {attachedFileName && form.blueprint_document_url && !uploading ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--hidi-border)] bg-gray-50 px-3 py-2">
                <span className="text-xs font-medium text-gray-700 truncate max-w-[200px] sm:max-w-xs">
                  {attachedFileName}
                </span>
                <button
                  type="button"
                  onClick={() => openDocumentUrl(form.blueprint_document_url)}
                  className="text-xs font-semibold text-[var(--hidi-teal)] hover:underline cursor-pointer"
                >
                  Open document
                </button>
                <button
                  type="button"
                  onClick={clearAttachment}
                  className="text-xs font-semibold text-gray-500 hover:text-gray-700 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ) : null}
          </div>
          <textarea
            placeholder="Description"
            value={form.description_text}
            onChange={(e) => setForm({ ...form, description_text: e.target.value })}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm sm:col-span-2 min-h-[80px]"
          />
          <button
            type="submit"
            disabled={saving}
            className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Publishing…" : "Publish blueprint"}
          </button>
        </form>
      ) : null}

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={items.length === 0}
        empty={
          <EmptyState
            title="No blueprints yet"
            description="Create your first corridor blueprint to start earning."
          />
        }
      >
        <ul className="space-y-3">
          {items.map((b) => (
            <li
              key={b.blueprint_id}
              className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-semibold">{b.title || b.role_title}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {b.company_name || "—"} · {b.destination_country} · $
                  {Number(b.token_price || 0).toFixed(2)} · {b.blueprint_status}
                </p>
              </div>
              {b.blueprint_status !== "archived" ? (
                <button
                  type="button"
                  onClick={() => archive(b.blueprint_id)}
                  className="text-xs font-semibold px-3 py-2 rounded-lg border border-[var(--hidi-border)] hover:bg-gray-50 cursor-pointer"
                >
                  Archive
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </DataState>
    </div>
  );
}
