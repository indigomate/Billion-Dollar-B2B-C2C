import React, { useMemo, useRef, useState } from "react";
import { Lock, UploadCloud } from "lucide-react";
import { CountrySelect } from "../../ui/CountryFlag";
import { DESTINATION_COUNTRIES, ORIGIN_COUNTRIES } from "../../../data/countries";
import { EARNER_PAYOUT } from "../../../config/pricing";
import {
  BLUEPRINT_MAX_PRICE_USD,
  BLUEPRINT_MIN_PRICE_USD,
  EXPERIENCE_LEVELS,
  INDUSTRY_TRACKS,
  MIN_DESCRIPTION_CHARS,
  MIN_WHATS_INSIDE,
  WORK_MODES,
  hasBlueprintErrors,
  validateBlueprintSubmission,
  type BlueprintFieldErrors,
  type BlueprintSubmissionInput,
} from "../../../lib/blueprint-submission";
import {
  BlueprintSubmissionError,
  resubmitBlueprint,
  submitBlueprint,
  type IntakeBlueprint,
} from "../../../lib/db-service";
import { getApiUrl, hidiFetch } from "../../../lib/api-config";
import { requireBearerHeaders } from "../../../lib/auth-token";
import { openDocumentUrl } from "../../../lib/utils";

type FormState = {
  role_title: string;
  company_name: string;
  destination_country: string;
  origin_country: string;
  industry_track: string;
  experience_level: string;
  work_mode: string;
  year_placed: string;
  visa_route: string;
  sponsorship_required: boolean;
  salary_band: string;
  timeline_weeks: string;
  description_text: string;
  whats_inside: string;
  blueprint_document_url: string;
  proof_url: string;
  proof_note: string;
  token_price: string;
};

type OnboardingHints = {
  currentCountry?: string;
  roleTitle?: string;
  visaRouteUsed?: string;
  originCountry?: string;
  industryTrack?: string;
};

function splitRoleAndCompany(raw: string | undefined): { role: string; company: string } {
  const text = (raw || "").trim();
  const at = text.split(/\s+@\s+|\s+at\s+/i);
  if (at.length >= 2) return { role: at[0].trim(), company: at.slice(1).join(" ").trim() };
  return { role: "", company: "" };
}

function initialState(existing: IntakeBlueprint | null, hints: OnboardingHints): FormState {
  if (existing) {
    const s = existing.submission || {};
    return {
      role_title: existing.role_title || existing.title || "",
      company_name: existing.company_name || "",
      destination_country: existing.destination_country || DESTINATION_COUNTRIES[0].name,
      origin_country: s.origin_country || ORIGIN_COUNTRIES[0].name,
      industry_track: existing.industry_track || "",
      experience_level: s.experience_level || "",
      work_mode: s.work_mode || "",
      year_placed: s.year_placed ? String(s.year_placed) : "",
      visa_route: s.visa_route || "",
      sponsorship_required: Boolean(s.sponsorship_required),
      salary_band: s.salary_band || "",
      timeline_weeks: s.timeline_weeks ? String(s.timeline_weeks) : "",
      description_text: existing.description_text || "",
      whats_inside: (s.whats_inside || []).join("\n"),
      blueprint_document_url: existing.blueprint_document_url || "",
      proof_url: s.proof_url || "",
      proof_note: s.proof_note || "",
      token_price: existing.token_price ? String(Number(existing.token_price)) : "49",
    };
  }
  const { role, company } = splitRoleAndCompany(hints.roleTitle);
  return {
    role_title: role,
    company_name: company,
    destination_country: hints.currentCountry || DESTINATION_COUNTRIES[0].name,
    origin_country: hints.originCountry || ORIGIN_COUNTRIES[0].name,
    industry_track: hints.industryTrack || "",
    experience_level: "",
    work_mode: "",
    year_placed: "",
    visa_route: hints.visaRouteUsed || "",
    sponsorship_required: false,
    salary_band: "",
    timeline_weeks: "",
    description_text: "",
    whats_inside: "",
    blueprint_document_url: "",
    proof_url: "",
    proof_note: "",
    token_price: "49",
  };
}

function toInput(f: FormState): BlueprintSubmissionInput {
  return {
    role_title: f.role_title,
    company_name: f.company_name,
    destination_country: f.destination_country,
    industry_track: f.industry_track,
    description_text: f.description_text,
    token_price: f.token_price,
    blueprint_document_url: f.blueprint_document_url,
    submission: {
      origin_country: f.origin_country,
      visa_route: f.visa_route,
      year_placed: Number(f.year_placed),
      experience_level: f.experience_level,
      work_mode: f.work_mode,
      salary_band: f.salary_band,
      timeline_weeks: Number(f.timeline_weeks),
      whats_inside: f.whats_inside.split("\n"),
      proof_url: f.proof_url,
      proof_note: f.proof_note,
      sponsorship_required: f.sponsorship_required,
    },
  };
}

const inputCls =
  "w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] bg-white text-sm focus:border-[var(--hidi-teal)] outline-none";
const labelCls = "text-xs font-bold text-gray-700 uppercase tracking-wider block";

function Field({
  label,
  hint,
  error,
  children,
  span2,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  span2?: boolean;
}) {
  return (
    <div className={`space-y-1.5 ${span2 ? "sm:col-span-2" : ""}`}>
      <label className={labelCls}>{label}</label>
      {children}
      {error ? (
        <p className="text-xs text-red-600 font-medium">{error}</p>
      ) : hint ? (
        <p className="text-xs text-gray-500">{hint}</p>
      ) : null}
    </div>
  );
}

function Section({ step, title, intro, children }: { step: number; title: string; intro: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 sm:p-6">
      <div className="mb-5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--hidi-teal)]">Step {step}</p>
        <h2 className="text-lg font-display text-[var(--hidi-slate)] mt-1">{title}</h2>
        <p className="text-sm text-gray-600 mt-1 leading-relaxed">{intro}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div>
    </section>
  );
}

export function BlueprintSubmissionForm({
  existing,
  hints,
  onSubmitted,
  onCancel,
}: {
  existing: IntakeBlueprint | null;
  hints: OnboardingHints;
  onSubmitted: (row: IntakeBlueprint) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<FormState>(() => initialState(existing, hints));
  const [errors, setErrors] = useState<BlueprintFieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [attachedFileName, setAttachedFileName] = useState("");
  const [topError, setTopError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key as keyof BlueprintFieldErrors]) {
      setErrors((e) => ({ ...e, [key]: undefined }));
    }
  };

  const visaSuggestions = useMemo(
    () => DESTINATION_COUNTRIES.find((c) => c.name === form.destination_country)?.visaRoutes ?? [],
    [form.destination_country]
  );

  const whatsInsideCount = form.whats_inside.split("\n").map((s) => s.trim()).filter(Boolean).length;
  const price = Number(form.token_price);
  const earnerTake = Number.isFinite(price) ? (price * EARNER_PAYOUT.tier1Bps) / 10000 : 0;

  const onFile = async (file: File | null) => {
    if (!file) return;
    setAttachedFileName(file.name);
    setUploading(true);
    setTopError(null);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = "";
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      const res = await hidiFetch(getApiUrl("/api/uploads"), {
        method: "POST",
        headers: await requireBearerHeaders(),
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type || "application/octet-stream",
          dataBase64: btoa(binary),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Upload failed");
      set("blueprint_document_url", data.url);
    } catch (e: unknown) {
      setTopError(e instanceof Error ? e.message : "Upload failed");
      setAttachedFileName("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } finally {
      setUploading(false);
    }
  };

  const clearAttachment = () => {
    setAttachedFileName("");
    set("blueprint_document_url", "");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTopError(null);
    const input = toInput(form);
    const { errors: local } = validateBlueprintSubmission(input);
    if (hasBlueprintErrors(local)) {
      setErrors(local);
      setTopError("A few fields still need attention. Reviewers can't approve an incomplete listing.");
      return;
    }
    setSaving(true);
    try {
      const row = existing ? await resubmitBlueprint(existing.blueprint_id, input) : await submitBlueprint(input);
      onSubmitted(row);
    } catch (err: unknown) {
      if (err instanceof BlueprintSubmissionError) {
        setErrors(err.fieldErrors);
        setTopError(err.message);
      } else {
        setTopError(err instanceof Error ? err.message : "Could not submit the blueprint.");
      }
    } finally {
      setSaving(false);
    }
  };

  const currentYear = new Date().getFullYear();

  return (
    <form onSubmit={submit} className="space-y-5 mb-10">
      <Section
        step={1}
        title="The placement you achieved"
        intro="Seekers pay for a real, recent placement. Be exact: the role, the employer, and the route you used."
      >
        <Field label="Role title *" error={errors.role_title}>
          <input className={inputCls} value={form.role_title} onChange={(e) => set("role_title", e.target.value)} placeholder="e.g. Junior Software Engineer" />
        </Field>
        <Field label="Employer *" error={errors.company_name}>
          <input className={inputCls} value={form.company_name} onChange={(e) => set("company_name", e.target.value)} placeholder="e.g. Allegro" />
        </Field>
        <div className="space-y-1.5">
          <CountrySelect id="bp-destination" label="Placed in *" value={form.destination_country} onChange={(v) => set("destination_country", v)} options={DESTINATION_COUNTRIES} />
          {errors.destination_country ? <p className="text-xs text-red-600 font-medium">{errors.destination_country}</p> : null}
        </div>
        <div className="space-y-1.5">
          <CountrySelect id="bp-origin" label="Applied from *" value={form.origin_country} onChange={(v) => set("origin_country", v)} options={ORIGIN_COUNTRIES} />
          {errors.origin_country ? <p className="text-xs text-red-600 font-medium">{errors.origin_country}</p> : null}
        </div>
        <Field label="Visa / work-authorisation route *" error={errors.visa_route} span2>
          <input className={inputCls} list="bp-visa-routes" value={form.visa_route} onChange={(e) => set("visa_route", e.target.value)} placeholder="e.g. UK Skilled Worker Visa" />
          <datalist id="bp-visa-routes">
            {visaSuggestions.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Field>
        <Field label="Industry track *" error={errors.industry_track}>
          <select className={inputCls} value={form.industry_track} onChange={(e) => set("industry_track", e.target.value)}>
            <option value="">Select…</option>
            {INDUSTRY_TRACKS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Year placed *" error={errors.year_placed}>
          <input className={inputCls} type="number" min={currentYear - 10} max={currentYear} value={form.year_placed} onChange={(e) => set("year_placed", e.target.value)} placeholder={String(currentYear - 1)} />
        </Field>
        <Field label="Your level at the time *" error={errors.experience_level}>
          <select className={inputCls} value={form.experience_level} onChange={(e) => set("experience_level", e.target.value)}>
            <option value="">Select…</option>
            {EXPERIENCE_LEVELS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Work mode *" error={errors.work_mode}>
          <select className={inputCls} value={form.work_mode} onChange={(e) => set("work_mode", e.target.value)}>
            <option value="">Select…</option>
            {WORK_MODES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Salary band *" hint="Gross, in local currency. Seekers use this to sanity-check offers." error={errors.salary_band}>
          <input className={inputCls} value={form.salary_band} onChange={(e) => set("salary_band", e.target.value)} placeholder="e.g. £38k–£45k" />
        </Field>
        <Field label="Weeks from first application to offer *" error={errors.timeline_weeks}>
          <input className={inputCls} type="number" min={1} max={104} value={form.timeline_weeks} onChange={(e) => set("timeline_weeks", e.target.value)} placeholder="e.g. 12" />
        </Field>
        <label className="sm:col-span-2 flex items-start gap-3 text-sm text-gray-700 cursor-pointer">
          <input type="checkbox" className="mt-1 accent-[var(--hidi-teal)]" checked={form.sponsorship_required} onChange={(e) => set("sponsorship_required", e.target.checked)} />
          <span>The employer sponsored my visa (seekers filter on this).</span>
        </label>
      </Section>

      <Section
        step={2}
        title="What a seeker gets"
        intro="This is the marketplace copy. Specific beats impressive: name the templates, scripts, and contacts inside."
      >
        <Field
          label="How you did it *"
          hint={`${form.description_text.trim().length}/${MIN_DESCRIPTION_CHARS} characters minimum. How you found the role, the process, what surprised you.`}
          error={errors.description_text}
          span2
        >
          <textarea className={`${inputCls} min-h-[140px]`} value={form.description_text} onChange={(e) => set("description_text", e.target.value)} />
        </Field>
        <Field
          label="What's inside (one per line) *"
          hint={`${whatsInsideCount}/${MIN_WHATS_INSIDE} minimum. e.g. "ATS-ready CV template", "Recruiter outreach script", "Interview loop breakdown".`}
          error={errors.whats_inside}
          span2
        >
          <textarea className={`${inputCls} min-h-[110px]`} value={form.whats_inside} onChange={(e) => set("whats_inside", e.target.value)} placeholder={"ATS-ready CV template\nRecruiter outreach script\nInterview loop breakdown"} />
        </Field>
      </Section>

      <Section
        step={3}
        title="Document and proof"
        intro="The document is what seekers unlock. The proof is for our reviewers only and is never shown to seekers."
      >
        <div className="sm:col-span-2 space-y-2">
          <label className={labelCls}>Blueprint document *</label>
          <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,.md,.txt" onChange={(e) => onFile(e.target.files?.[0] || null)} className="hidden" />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-[var(--hidi-teal)] bg-teal-50 text-[var(--hidi-teal)] text-sm font-semibold hover:bg-teal-100 disabled:opacity-50 cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              {uploading ? "Uploading…" : attachedFileName || form.blueprint_document_url ? "Change file" : "Upload PDF / DOC (max 8MB)"}
            </button>
            {form.blueprint_document_url && !uploading ? (
              <>
                <button type="button" onClick={() => openDocumentUrl(form.blueprint_document_url)} className="text-xs font-semibold text-[var(--hidi-teal)] hover:underline cursor-pointer">
                  Open document
                </button>
                <button type="button" onClick={clearAttachment} className="text-xs font-semibold text-gray-500 hover:text-gray-700 cursor-pointer">
                  Remove
                </button>
              </>
            ) : null}
          </div>
          {!form.blueprint_document_url ? (
            <input className={inputCls} value={form.blueprint_document_url} onChange={(e) => set("blueprint_document_url", e.target.value)} placeholder="…or paste a public https link to the document" />
          ) : null}
          {errors.blueprint_document_url ? <p className="text-xs text-red-600 font-medium">{errors.blueprint_document_url}</p> : null}
        </div>
        <Field label="Proof of placement *" hint="Offer letter, visa grant, or your LinkedIn role. Private to reviewers." error={errors.proof_url} span2>
          <div className="relative">
            <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input className={`${inputCls} pl-9`} value={form.proof_url} onChange={(e) => set("proof_url", e.target.value)} placeholder="https://" />
          </div>
        </Field>
        <Field label="Note for reviewers (optional)" span2>
          <textarea className={`${inputCls} min-h-[70px]`} value={form.proof_note} onChange={(e) => set("proof_note", e.target.value.slice(0, 500))} placeholder="Anything that helps us verify faster." />
        </Field>
      </Section>

      <Section
        step={4}
        title="Price"
        intro={`Between $${BLUEPRINT_MIN_PRICE_USD} and $${BLUEPRINT_MAX_PRICE_USD}. You keep ${EARNER_PAYOUT.tier1Bps / 100}% on your first sales each month, tiering to ${EARNER_PAYOUT.tier3Bps / 100}% at volume.`}
      >
        <Field label="Price (USD) *" error={errors.token_price} hint={Number.isFinite(price) && price > 0 ? `You earn about $${earnerTake.toFixed(2)} per unlock.` : undefined}>
          <input className={inputCls} type="number" min={BLUEPRINT_MIN_PRICE_USD} max={BLUEPRINT_MAX_PRICE_USD} step={1} value={form.token_price} onChange={(e) => set("token_price", e.target.value)} />
        </Field>
      </Section>

      {topError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 font-medium">{topError}</div>
      ) : null}

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <p className="text-xs text-gray-500 max-w-md leading-relaxed">
          Every blueprint is reviewed by the HIDI team before it goes live. You'll see the decision and any notes here.
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm font-semibold cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={saving || uploading} className="px-5 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer">
            {saving ? "Submitting…" : existing ? "Resubmit for review" : "Submit for review"}
          </button>
        </div>
      </div>
    </form>
  );
}
