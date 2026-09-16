import { Link } from "react-router-dom";
import { Route as RouteIcon } from "lucide-react";
import { CountryFlag } from "../../ui/CountryFlag";
import { routeLabel, routeMatchLabel, trackLabel, type Route, type RouteMatchLevel } from "../../../lib/route";
import type { RouteScope } from "../../../lib/db-service";

/**
 * Header strip for any seeker list that is narrowed to their route. Shows the
 * route, lets them widen to "all routes", and explains the empty case.
 */
export function RouteScopeBar({
  seekerRoute,
  scope,
  onScopeChange,
  shownCount,
  totalAllRoutes,
  noun,
}: {
  seekerRoute: Route | null;
  scope: RouteScope;
  onScopeChange: (next: RouteScope) => void;
  shownCount: number;
  totalAllRoutes: number | null;
  noun: string;
}) {
  if (!seekerRoute) {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
        <p className="text-xs text-amber-900">
          <strong>No route selected.</strong> Pick origin → destination · track so we only show {noun} who made your exact move.
        </p>
        <Link
          to="/dashboard/settings"
          className="text-xs font-semibold text-amber-900 underline underline-offset-2"
        >
          Set my route
        </Link>
      </div>
    );
  }

  const hidden = totalAllRoutes != null && scope === "route" ? Math.max(0, totalAllRoutes - shownCount) : 0;

  return (
    <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[var(--hidi-border)] bg-white px-4 py-3">
      <div className="flex items-center gap-2 min-w-0">
        <RouteIcon className="w-4 h-4 text-[var(--hidi-teal)] shrink-0" />
        <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--hidi-slate)] min-w-0">
          <CountryFlag isoOrName={seekerRoute.origin} size="sm" />
          <span className="truncate">{seekerRoute.origin}</span>
          <span className="text-gray-400">→</span>
          <CountryFlag isoOrName={seekerRoute.destination} size="sm" />
          <span className="truncate">{seekerRoute.destination}</span>
          {trackLabel(seekerRoute.track) ? (
            <span className="hidden sm:inline text-gray-500 font-medium">· {trackLabel(seekerRoute.track)}</span>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-2 text-xs">
        {scope === "route" && hidden > 0 ? (
          <span className="text-gray-500">
            {hidden} more on other routes
          </span>
        ) : null}
        <div className="inline-flex rounded-lg border border-[var(--hidi-border)] p-0.5 bg-gray-50">
          <button
            type="button"
            onClick={() => onScopeChange("route")}
            aria-pressed={scope === "route"}
            className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
              scope === "route" ? "bg-white shadow-sm text-[var(--hidi-slate)]" : "text-gray-500"
            }`}
          >
            My route
          </button>
          <button
            type="button"
            onClick={() => onScopeChange("all")}
            aria-pressed={scope === "all"}
            className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
              scope === "all" ? "bg-white shadow-sm text-[var(--hidi-slate)]" : "text-gray-500"
            }`}
          >
            All routes
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * `labelOffRoute` is for the "All routes" view: a seeker who has a route should
 * see at a glance that a listing is for somewhere they are not going.
 */
export function RouteMatchChip({ level, labelOffRoute = false }: { level: RouteMatchLevel | undefined; labelOffRoute?: boolean }) {
  if (!level) return null;
  const meta = level === "none" && labelOffRoute ? { label: "Other route", tone: "gray" as const } : routeMatchLabel(level);
  if (!meta) return null;
  const tone =
    meta.tone === "emerald"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : meta.tone === "teal"
        ? "bg-teal-50 text-teal-700 border-teal-200"
        : "bg-gray-50 text-gray-600 border-gray-200";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${tone}`}>
      {meta.label}
    </span>
  );
}

export function routeEmptyCopy(seekerRoute: Route | null, noun: string): { title: string; description: string } {
  if (!seekerRoute) {
    return { title: `No ${noun} yet`, description: "Set your route in Settings and we will match you with people who made the same move." };
  }
  return {
    title: `No ${noun} on ${routeLabel(seekerRoute, { withTrack: false })} yet`,
    description: `Earners on your route are being verified. Switch to "All routes" to browse every destination, or we'll notify you the moment someone on ${routeLabel(seekerRoute)} is approved.`,
  };
}
