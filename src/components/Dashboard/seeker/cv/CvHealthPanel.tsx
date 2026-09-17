import React from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { healthBandLabel } from "../../../../lib/cv/health";
import type { CvHealth, CvHealthBand } from "../../../../lib/cv/types";

function bandTone(band: CvHealthBand): { ring: string; text: string; bg: string } {
  switch (band) {
    case "strong":
      return { ring: "#059669", text: "text-emerald-700", bg: "bg-emerald-50 border-emerald-100" };
    case "solid":
      return { ring: "#0D9488", text: "text-teal-700", bg: "bg-teal-50 border-teal-100" };
    case "needs-work":
      return { ring: "#D97706", text: "text-amber-700", bg: "bg-amber-50 border-amber-100" };
    case "thin":
      return { ring: "#DC2626", text: "text-rose-700", bg: "bg-rose-50 border-rose-100" };
    default: {
      const exhaustive: never = band;
      return exhaustive;
    }
  }
}

export function CvScoreRing({ score, band, size = 72 }: { score: number; band: CvHealthBand; size?: number }) {
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
  const tone = bandTone(band);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`CV health ${score} out of 100`}>
      <circle cx={size / 2} cy={size / 2} r={radius} stroke="#E5E7EB" strokeWidth={stroke} fill="none" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={tone.ring}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="fill-[var(--hidi-slate)]" fontSize={size * 0.3} fontWeight={700}>
        {score}
      </text>
    </svg>
  );
}

export function CvHealthPanel({ health, destination }: { health: CvHealth; destination?: string | null }) {
  const tone = bandTone(health.band);
  const top = health.priorities.slice(0, 3);
  return (
    <section className={`rounded-2xl border p-5 ${tone.bg}`}>
      <div className="flex items-start gap-4">
        <CvScoreRing score={health.score} band={health.band} />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">CV health</p>
          <h2 className={`text-xl font-display ${tone.text}`}>{healthBandLabel(health.band)}</h2>
          <p className="mt-1 text-xs text-gray-600 leading-relaxed">
            {health.wordCount} words · {health.checks.filter((c) => c.ok).length}/{health.checks.length} checks passed
            {destination ? ` · scored for ${destination} recruiters` : ""}. Free to recompute every time you save.
          </p>
        </div>
      </div>

      {top.length ? (
        <div className="mt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2">Fix these first</p>
          <ol className="space-y-2">
            {top.map((check, index) => (
              <li key={check.id} className="rounded-xl bg-white/80 border border-white px-3 py-2.5">
                <p className="text-sm font-semibold text-[var(--hidi-slate)]">
                  {index + 1}. {check.label}
                </p>
                <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">{check.hint}</p>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="mt-4 text-sm text-emerald-800 font-medium">Every check passes. Tailor it per job from the Jobs tab.</p>
      )}

      <details className="mt-4 group">
        <summary className="cursor-pointer text-xs font-semibold text-gray-600 select-none">
          All {health.checks.length} checks
        </summary>
        <ul className="mt-2 space-y-1.5">
          {health.checks.map((check) => (
            <li key={check.id} className="flex items-start gap-2 text-xs">
              {check.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-emerald-600 shrink-0" />
              ) : (
                <Circle className="w-3.5 h-3.5 mt-0.5 text-gray-300 shrink-0" />
              )}
              <span className={check.ok ? "text-gray-600" : "text-gray-800 font-medium"}>{check.label}</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
