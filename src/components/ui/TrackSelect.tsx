import { CheckCircle2 } from "lucide-react";
import { TRACKS, type TrackId } from "../../lib/route";

/**
 * Industry track picker shared by onboarding and settings. The track is the
 * third leg of a route (origin → destination · track) and is what narrows
 * "Zimbabwe → UK" down to "Zimbabwe → UK · Software & IT".
 */
export function TrackSelect({
  value,
  onChange,
  label = "Industry track",
  hint,
  compact = false,
}: {
  value: string;
  onChange: (next: TrackId) => void;
  label?: string;
  hint?: string;
  compact?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-gray-700 uppercase tracking-wider block">{label}</label>
      {hint ? <p className="text-[11px] text-gray-500">{hint}</p> : null}
      <div className={`grid gap-2 ${compact ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-3"}`}>
        {TRACKS.map((t) => {
          const active = value === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange(t.id)}
              aria-pressed={active}
              className={`text-left px-3 py-2.5 rounded-xl border-2 transition-all flex items-center justify-between gap-2 text-xs font-bold min-h-11 ${
                active
                  ? "border-[#107A65] bg-[#107A65]/5 text-[#107A65]"
                  : "border-gray-100 hover:border-gray-200 text-gray-700 bg-white"
              }`}
            >
              <span className="truncate">{t.label}</span>
              {active ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
