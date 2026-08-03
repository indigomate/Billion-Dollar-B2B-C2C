import React from "react";
import { isoForCountry } from "../../data/countries";

type CountryFlagProps = {
  /** ISO 3166-1 alpha-2 (e.g. "ng") or full country name */
  isoOrName: string;
  title?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
};

const SIZE_PX = { xs: 14, sm: 18, md: 22, lg: 28 } as const;

/** Renders a real flag image (works on Windows where emoji flags often fail). */
export function CountryFlag({
  isoOrName,
  title,
  size = "sm",
  className = "",
}: CountryFlagProps) {
  const raw = isoOrName.trim();
  const iso =
    raw.length === 2
      ? raw.toLowerCase()
      : isoForCountry(raw)?.toLowerCase() ?? null;

  if (!iso) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-sm bg-gray-200 text-[10px] font-bold text-gray-500 ${className}`}
        style={{ width: SIZE_PX[size], height: Math.round(SIZE_PX[size] * 0.75) }}
        aria-hidden
      >
        ?
      </span>
    );
  }

  const w = SIZE_PX[size];
  const h = Math.round(w * 0.75);
  const label = title || raw;

  return (
    <img
      src={`https://flagcdn.com/w40/${iso}.png`}
      srcSet={`https://flagcdn.com/w80/${iso}.png 2x`}
      width={w}
      height={h}
      alt=""
      title={label}
      loading="lazy"
      decoding="async"
      className={`inline-block shrink-0 rounded-[2px] object-cover shadow-[0_0_0_1px_rgba(0,0,0,0.08)] ${className}`}
      style={{ width: w, height: h }}
    />
  );
}

type CountrySelectProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { name: string; iso: string }[];
  tone?: "light" | "dark";
  id?: string;
};

/** Native select with a live flag preview beside it (options cannot host images). */
export function CountrySelect({
  label,
  value,
  onChange,
  options,
  tone = "light",
  id,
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
        <CountryFlag isoOrName={value} size="md" title={value} />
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
