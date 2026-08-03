import React, { useCallback, useEffect, useState } from "react";
import {
  IntakeBlueprint,
  archiveMyBlueprint,
  fetchMyBlueprints,
  uploadBlueprint,
} from "../../../lib/db-service";
import { getApiUrl } from "../../../lib/api-config";
import { auth } from "../../../lib/supabaseClient";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

export function EarnerBlueprints() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<IntakeBlueprint[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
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

  const onFile = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = "";
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      const dataBase64 = btoa(binary);
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch(getApiUrl("/api/uploads"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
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
          <input
            placeholder="Document URL (or upload below)"
            value={form.blueprint_document_url}
            onChange={(e) => setForm({ ...form, blueprint_document_url: e.target.value })}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm sm:col-span-2"
          />
          <label className="sm:col-span-2 text-xs font-medium text-gray-600 flex flex-col gap-1.5">
            Upload blueprint file (PDF / DOC / image, max 8MB)
            <input
              type="file"
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
              onChange={(e) => onFile(e.target.files?.[0] || null)}
              className="text-sm"
            />
            {uploading ? <span className="text-[var(--hidi-teal)]">Uploading…</span> : null}
            {form.blueprint_document_url && !uploading ? (
              <span className="text-[10px] text-gray-400 truncate">Attached: {form.blueprint_document_url.slice(0, 80)}…</span>
            ) : null}
          </label>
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
