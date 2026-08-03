import React from "react";
import { Loader2, AlertCircle, Inbox } from "lucide-react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
      <div>
        <h1 className="text-3xl sm:text-4xl text-[var(--hidi-slate)] font-normal tracking-tight">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 text-sm text-gray-600 max-w-xl leading-relaxed">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2 shrink-0">{actions}</div> : null}
    </div>
  );
}

export function DataState({
  loading,
  error,
  onRetry,
  children,
  empty,
  isEmpty,
}: {
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  children: React.ReactNode;
  empty?: React.ReactNode;
  isEmpty?: boolean;
}) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-500">
        <Loader2 className="w-7 h-7 animate-spin text-[var(--hidi-teal)]" />
        <p className="text-sm font-medium">Loading…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-center px-4">
        <AlertCircle className="w-8 h-8 text-red-500" />
        <p className="text-sm font-medium text-gray-800">{error}</p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[var(--hidi-slate)] text-white hover:opacity-90 cursor-pointer"
          >
            Try again
          </button>
        ) : null}
      </div>
    );
  }

  if (isEmpty && empty) return <>{empty}</>;
  return <>{children}</>;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center border border-dashed border-[var(--hidi-border)] rounded-2xl bg-white">
      <div className="w-12 h-12 rounded-full bg-[var(--hidi-teal)]/10 flex items-center justify-center mb-4">
        <Inbox className="w-5 h-5 text-[var(--hidi-teal)]" />
      </div>
      <h3 className="text-lg text-[var(--hidi-slate)] font-display">{title}</h3>
      {description ? (
        <p className="mt-2 text-sm text-gray-600 max-w-sm leading-relaxed">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-[var(--hidi-slate)] tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs text-gray-500">{hint}</p> : null}
    </div>
  );
}
