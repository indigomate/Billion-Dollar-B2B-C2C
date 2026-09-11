import React from "react";
import { Check } from "lucide-react";
import { JOURNEY_PHASES, phaseMeta, type JourneyPhase } from "../../../lib/career-journey";

export function JourneyPhaseStrip({ current }: { current: JourneyPhase }) {
  const currentIdx = JOURNEY_PHASES.indexOf(current);
  return (
    <ol className="grid grid-cols-3 gap-2 mb-6">
      {JOURNEY_PHASES.map((phase, idx) => {
        const meta = phaseMeta(phase);
        const done = idx < currentIdx;
        const active = phase === current;
        return (
          <li
            key={phase}
            className={`rounded-2xl border px-3 py-3 ${
              active
                ? "bg-[var(--hidi-slate)] text-white border-[var(--hidi-slate)]"
                : done
                  ? "bg-emerald-50 border-emerald-100 text-emerald-900"
                  : "bg-white border-[var(--hidi-border)] text-gray-500"
            }`}
          >
            <p className="text-[10px] font-mono font-bold opacity-70">
              {done ? <Check className="w-3 h-3 inline" /> : `0${idx + 1}`}
            </p>
            <p className="text-xs font-semibold mt-1 leading-snug">{meta.label}</p>
          </li>
        );
      })}
    </ol>
  );
}
