import React, { useCallback, useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { fetchVerification, submitVerification } from "../../../lib/db-service";
import { DataState, PageHeader } from "../shell/ui";

export function EarnerVerification() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [form, setForm] = useState({
    linkedin_url: "",
    cv_document_url: "",
    calendly_url: "",
    bio: "",
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchVerification();
      setVerified(Boolean(data.profile_verified || data.badge_visible));
      if (data.submission) {
        setStatus(data.submission.status);
        setForm({
          linkedin_url: data.submission.linkedin_url || "",
          cv_document_url: data.submission.cv_document_url || "",
          calendly_url: data.submission.calendly_url || "",
          bio: data.submission.bio || "",
        });
      } else {
        setStatus(null);
      }
    } catch (e: any) {
      setError(e?.message || "Failed to load verification");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await submitVerification(form);
      setMessage("Verification submitted for review.");
      await load();
    } catch (err: any) {
      setError(err?.message || "Submit failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Verification"
        description="Submit credentials to request the HIDI Vetted badge (PRD §5)."
      />

      <div className="mb-6 p-4 rounded-2xl border border-amber-200 bg-amber-50 flex gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <p className="text-sm text-amber-900 leading-relaxed">
          Legal boundary: HIDI earners share experiential placement guidance only. You are not
          providing regulated immigration legal advice unless you are a licensed partner.
        </p>
      </div>

      <DataState loading={loading} error={error} onRetry={load}>
        <div className="mb-4 text-sm">
          Status:{" "}
          <strong className="text-[var(--hidi-teal)]">
            {verified ? "Vetted" : status || "Not submitted"}
          </strong>
        </div>

        <form
          onSubmit={onSubmit}
          className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 grid grid-cols-1 gap-3 max-w-xl"
        >
          <input
            placeholder="LinkedIn URL"
            value={form.linkedin_url}
            onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
          <input
            placeholder="CV / document URL"
            value={form.cv_document_url}
            onChange={(e) => setForm({ ...form, cv_document_url: e.target.value })}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
          <input
            placeholder="Calendly URL"
            value={form.calendly_url}
            onChange={(e) => setForm({ ...form, calendly_url: e.target.value })}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
          <textarea
            placeholder="Short bio / corridor experience"
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm min-h-[100px]"
          />
          {message ? <p className="text-sm text-[var(--hidi-teal)] font-medium">{message}</p> : null}
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Submitting…" : "Submit for review"}
          </button>
        </form>
      </DataState>
    </div>
  );
}
