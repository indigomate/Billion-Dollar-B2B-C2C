import React, { useState } from "react";
import { isoForCountry } from "../../data/countries";

type FlagSize = "xs" | "sm" | "md" | "lg";
type FlagTone = "light" | "dark";

type CountryFlagProps = {
  /** ISO 3166-1 alpha-2 (e.g. "ng") or full country name */
  isoOrName: string;
  title?: string;
  size?: FlagSize;
  /** dark = white ring so the flag stays readable on teal/slate chrome */
  tone?: FlagTone;
  className?: string;
  /** Load immediately — use in headers / above-the-fold chrome */
  priority?: boolean;
};

const SIZE_PX: Record<FlagSize, number> = {
  xs: 18,
  sm: 22,
  md: 28,
  lg: 36,
};

function flagFrameClass(tone: FlagTone): string {
  if (tone === "dark") {
    return "ring-1 ring-white/85 shadow-[0_1px_2px_rgba(0,0,0,0.45)] bg-white";
  }
  return "ring-1 ring-black/15 shadow-[0_1px_2px_rgba(0,0,0,0.12)] bg-white";
}

function FlagFallback({
  iso,
  w,
  h,
  tone,
  className,
}: {
  iso: string | null;
  w: number;
  h: number;
  tone: FlagTone;
  className: string;
}) {
  const dark = tone === "dark";
  return (
    <span
      className={`inline-flex items-center justify-center rounded-[3px] text-[9px] font-bold uppercase tracking-wide ${
        dark ? "bg-white/15 text-white ring-1 ring-white/40" : "bg-gray-200 text-gray-600"
      } ${className}`}
      style={{ width: w, height: h }}
      aria-hidden
    >
      {iso || "?"}
    </span>
  );
}

/** Renders a crisp SVG flag (Windows does not show emoji flags reliably). */
export function CountryFlag({
  isoOrName,
  title,
  size = "sm",
  tone = "light",
  className = "",
  priority = false,
}: CountryFlagProps) {
  const [failed, setFailed] = useState(false);
  const raw = isoOrName.trim();
  const iso =
    raw.length === 2
      ? raw.toLowerCase()
      : isoForCountry(raw)?.toLowerCase() ?? null;

  const w = SIZE_PX[size];
  const h = Math.round(w * 0.75);
  const label = title || raw;

  if (!iso || failed) {
    return <FlagFallback iso={iso} w={w} h={h} tone={tone} className={className} />;
  }

  return (
    <img
      src={`https://flagcdn.com/${iso}.svg`}
      width={w}
      height={h}
      alt=""
      title={label}
      loading={priority ? "eager" : "lazy"}
      decoding={priority ? "sync" : "async"}
      fetchPriority={priority ? "high" : "auto"}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`inline-block shrink-0 rounded-[3px] object-cover ${flagFrameClass(tone)} ${className}`}
      style={{ width: w, height: h }}
    />
  );
}

type CountrySelectProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { name: string; iso: string }[];
  tone?: FlagTone;
  id?: string;
  /** Shown as a disabled first option when `value` is empty, so nothing is silently pre-selected. */
  placeholder?: string;
};

/** Native select with a live flag preview beside it (options cannot host images). */
export function CountrySelect({
  label,
  value,
  onChange,
  options,
  tone = "light",
  id,
  placeholder,
}: CountrySelectProps) {
  const isDark = tone === "dark";
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className={`text-[10px] sm:text-xs font-bold uppercase tracking-wider block ${
          isDark ? "text-gray-400" : "text-gray-700"
        }`}
      >
        {label}
      </label>
      <div className="relative flex items-center gap-2">
        <CountryFlag isoOrName={value} size="md" title={value} tone={tone} />
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`flex-1 min-w-0 rounded-xl px-3.5 py-2.5 text-xs font-semibold outline-none cursor-pointer appearance-none pr-8 ${
            isDark
              ? "bg-[#0F2934] border border-white/10 focus:border-[#107A65] text-white"
              : "bg-gray-50 border border-gray-200 focus:border-[#107A65] focus:ring-2 focus:ring-[#107A65]/15 text-gray-900"
          }`}
        >
          {placeholder && !value ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((o) => (
            <option key={o.name} value={o.name}>
              {o.name}
            </option>
          ))}
        </select>
        <span
          className={`pointer-events-none absolute right-3 text-[10px] ${
            isDark ? "text-gray-400" : "text-gray-500"
          }`}
          aria-hidden
        >
          ▾
        </span>
      </div>
    </div>
  );
}
