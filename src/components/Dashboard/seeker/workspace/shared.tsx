import React from 'react';
import { Sparkles } from 'lucide-react';
import { htmlToPlainText } from '../../../../lib/plain-text';
import type { ProgressBreakdown } from '../../../../lib/workspace-types';

export function ProgressRing({
  percent,
  breakdown,
}: {
  percent: number;
  breakdown?: ProgressBreakdown;
}) {
  const r = 36;
  const c = 2 * Math.PI * r;
  const offset = c - (percent / 100) * c;
  return (
    <div className="relative w-24 h-24 shrink-0 group">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88">
        <circle cx="44" cy="44" r={r} fill="none" stroke="#e5e7eb" strokeWidth="6" />
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke="var(--hidi-teal)"
          strokeWidth="6"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-[var(--hidi-slate)]">
        {percent}%
      </span>
      {breakdown ? (
        <div className="pointer-events-none absolute left-full ml-3 top-1/2 -translate-y-1/2 z-10 hidden group-hover:block w-44 rounded-xl border border-gray-200 bg-white p-3 shadow-lg text-[10px] text-gray-600">
          <p className="font-semibold text-gray-800 mb-1">Progress breakdown</p>
          <p>Checklist: {breakdown.checklist}%</p>
          <p>Application: {breakdown.application_status}%</p>
          <p>Deadlines: {breakdown.deadlines}%</p>
          <p>Guidance: {breakdown.guidance}%</p>
          <p>AI summary: {breakdown.ai_summary}%</p>
          <p>CV draft: {breakdown.cv_draft}%</p>
          <p>Legal: {breakdown.legal}%</p>
        </div>
      ) : null}
    </div>
  );
}

export function renderMarkdownLite(text: string) {
  return htmlToPlainText(text).split('\n').map((line, i) => {
    if (line.startsWith('**') && line.endsWith('**')) {
      return (
        <p key={i} className="font-semibold text-[var(--hidi-slate)] mt-3 first:mt-0">
          {line.slice(2, -2)}
        </p>
      );
    }
    if (line.startsWith('- ')) {
      return (
        <li key={i} className="ml-4 text-sm text-gray-600 list-disc">
          {line.slice(2)}
        </li>
      );
    }
    if (/^\d+\.\s/.test(line)) {
      return (
        <li key={i} className="ml-4 text-sm text-gray-600 list-decimal">
          {line.replace(/^\d+\.\s/, '')}
        </li>
      );
    }
    if (!line.trim()) return <br key={i} />;
    return (
      <p key={i} className="text-sm text-gray-600 leading-relaxed">
        {line}
      </p>
    );
  });
}

export function ActionCard({
  icon,
  title,
  desc,
  onClick,
  disabled,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-3 p-4 rounded-2xl border border-[var(--hidi-border)] bg-white hover:border-[var(--hidi-teal)] text-left cursor-pointer disabled:opacity-50"
    >
      <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center text-[var(--hidi-teal)]">
        {icon}
      </div>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-gray-500">{desc}</p>
      </div>
    </button>
  );
}

export function EmptyAiPrompt({
  label,
  onRun,
  loading,
}: {
  label: string;
  onRun: () => void;
  loading: boolean;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--hidi-border)] p-8 text-center">
      <Sparkles className="w-8 h-8 text-violet-400 mx-auto mb-2" />
      <p className="text-sm font-medium text-gray-700">{label}</p>
      <button
        type="button"
        onClick={onRun}
        disabled={loading}
        className="mt-3 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
      >
        {loading ? 'Generating…' : 'Generate'}
      </button>
    </div>
  );
}

export function SaveIndicator({ state }: { state: 'idle' | 'saving' | 'saved' | 'error' }) {
  if (state === 'idle') return null;
  const label =
    state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : 'Save failed — retrying';
  const color =
    state === 'error' ? 'text-red-400' : state === 'saved' ? 'text-emerald-300' : 'text-white/60';
  return <p className={`text-xs ${color}`}>{label}</p>;
}

export function WorkspaceSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-40 rounded-2xl bg-gray-200" />
      <div className="h-10 rounded-xl bg-gray-100 w-2/3" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="h-24 rounded-2xl bg-gray-100" />
        <div className="h-24 rounded-2xl bg-gray-100" />
        <div className="h-24 rounded-2xl bg-gray-100" />
      </div>
      <div className="h-48 rounded-2xl bg-gray-100" />
    </div>
  );
}
