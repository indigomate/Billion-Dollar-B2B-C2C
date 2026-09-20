import React, { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { CvExperience, TailoredCvDocument } from "../../../../lib/placement/types";

const input = "w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--hidi-teal)]/30";
const label = "block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1";

function Field({
  id,
  title,
  value,
  onChange,
  placeholder,
  multiline = false,
  hint,
}: {
  id: string;
  title: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  multiline?: boolean;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={label}>
        {title}
      </label>
      {multiline ? (
        <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${input} min-h-[110px]`} />
      ) : (
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={input} />
      )}
      {hint ? <p className="mt-1 text-[11px] text-gray-500">{hint}</p> : null}
    </div>
  );
}

function ListField({
  id,
  title,
  items,
  onChange,
  placeholder,
  hint,
}: {
  id: string;
  title: string;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={label}>
        {title}
      </label>
      <textarea
        id={id}
        value={items.join("\n")}
        onChange={(e) => onChange(e.target.value.split("\n"))}
        onBlur={() => onChange(items.map((s) => s.trim()).filter(Boolean))}
        placeholder={placeholder}
        className={`${input} min-h-[90px]`}
      />
      {hint ? <p className="mt-1 text-[11px] text-gray-500">{hint}</p> : null}
    </div>
  );
}

function SkillsField({ skills, onChange }: { skills: string[]; onChange: (next: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const parts = draft
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const seen = new Set(skills.map((s) => s.toLowerCase()));
    onChange([...skills, ...parts.filter((p) => !seen.has(p.toLowerCase()))].slice(0, 40));
    setDraft("");
  };
  return (
    <div>
      <label htmlFor="cv-skills" className={label}>
        Skills ({skills.length})
      </label>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {skills.map((skill) => (
          <span key={skill} className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-800">
            {skill}
            <button
              type="button"
              aria-label={`Remove ${skill}`}
              onClick={() => onChange(skills.filter((s) => s !== skill))}
              className="text-gray-400 hover:text-rose-600"
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          id="cv-skills"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Add a skill and press Enter (comma-separate to add several)"
          className={input}
        />
        <button type="button" onClick={add} className="px-3 rounded-xl border border-gray-200 text-xs font-semibold">
          Add
        </button>
      </div>
      <p className="mt-1 text-[11px] text-gray-500">Aim for 8–20. Tools, certifications and methods — the words employers put in listings.</p>
    </div>
  );
}

function RoleCard({
  role,
  index,
  total,
  onChange,
  onMove,
  onRemove,
}: {
  role: CvExperience;
  index: number;
  total: number;
  onChange: (next: CvExperience) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 p-4 space-y-3 bg-white">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Role {index + 1}</p>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30">
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button type="button" aria-label="Move down" disabled={index === total - 1} onClick={() => onMove(1)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30">
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button type="button" aria-label="Remove role" onClick={onRemove} className="p-1.5 rounded-lg text-gray-500 hover:bg-rose-50 hover:text-rose-600">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input value={role.title} onChange={(e) => onChange({ ...role, title: e.target.value })} placeholder="Job title" className={input} />
        <input value={role.company} onChange={(e) => onChange({ ...role, company: e.target.value })} placeholder="Employer" className={input} />
        <input value={role.dates} onChange={(e) => onChange({ ...role, dates: e.target.value })} placeholder="Mar 2021 — Present" className={input} />
      </div>
      <textarea
        value={role.bullets.join("\n")}
        onChange={(e) => onChange({ ...role, bullets: e.target.value.split("\n") })}
        onBlur={() => onChange({ ...role, bullets: role.bullets.map((b) => b.trim()).filter(Boolean) })}
        placeholder={"One achievement per line. Start with a verb, end with a number:\nCut onboarding time 30% by automating document checks for 400 hires a year."}
        className={`${input} min-h-[100px]`}
      />
    </div>
  );
}

export function CvEditor({ document, onChange }: { document: TailoredCvDocument; onChange: (next: TailoredCvDocument) => void }) {
  const set = <K extends keyof TailoredCvDocument>(key: K, value: TailoredCvDocument[K]) => onChange({ ...document, [key]: value });
  const moveRole = (index: number, dir: -1 | 1) => {
    const next = [...document.experience];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    set("experience", next);
  };

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-[var(--hidi-slate)]">Header</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field id="cv-name" title="Full name" value={document.fullName} onChange={(v) => set("fullName", v)} placeholder="As it appears on your passport" />
          <Field id="cv-headline" title="Headline" value={document.headline} onChange={(v) => set("headline", v)} placeholder="Registered Nurse · NMC-registered · 6 yrs acute care" />
          <Field id="cv-contact" title="Contact" value={document.contact} onChange={(v) => set("contact", v)} placeholder="you@email.com · +44 … · linkedin.com/in/you" />
          <Field id="cv-location" title="Location" value={document.location} onChange={(v) => set("location", v)} placeholder="Harare, Zimbabwe · open to relocate to the UK" />
        </div>
        <Field
          id="cv-summary"
          title="Summary"
          value={document.summary}
          onChange={(v) => set("summary", v)}
          multiline
          placeholder="Who you are, the outcome you deliver, and the move you are making. 40–90 words."
        />
      </section>

      <section>
        <SkillsField skills={document.skills} onChange={(v) => set("skills", v)} />
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--hidi-slate)]">Experience ({document.experience.length})</h3>
          <button
            type="button"
            onClick={() => set("experience", [...document.experience, { title: "", company: "", dates: "", bullets: [] }])}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--hidi-teal)]"
          >
            <Plus className="w-3.5 h-3.5" /> Add role
          </button>
        </div>
        {document.experience.length === 0 ? (
          <p className="text-xs text-gray-500 rounded-xl border border-dashed border-gray-200 px-3 py-4 text-center">
            No roles yet. Add every relevant role, including contracts and internships.
          </p>
        ) : null}
        {document.experience.map((role, index) => (
          <RoleCard
            key={index}
            role={role}
            index={index}
            total={document.experience.length}
            onChange={(next) => set("experience", document.experience.map((r, i) => (i === index ? next : r)))}
            onMove={(dir) => moveRole(index, dir)}
            onRemove={() => set("experience", document.experience.filter((_, i) => i !== index))}
          />
        ))}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ListField
          id="cv-education"
          title="Education & certifications"
          items={document.education}
          onChange={(v) => set("education", v)}
          placeholder={"BSc Nursing, University of Zimbabwe, 2016\nNMC registration (UK), 2024"}
          hint="One per line: award, institution, year. Licences and registrations go here."
        />
        <ListField
          id="cv-extras"
          title="Additional"
          items={document.extras}
          onChange={(v) => set("extras", v)}
          placeholder={"Languages: English (fluent), Shona (native)\nRight to work: Skilled Worker visa sponsorship required"}
          hint="Languages, visa status, publications, volunteering."
        />
      </section>
    </div>
  );
}
