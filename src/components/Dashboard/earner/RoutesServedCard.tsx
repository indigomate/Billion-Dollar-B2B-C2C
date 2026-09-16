import { Link } from "react-router-dom";
import { Route as RouteIcon, Users } from "lucide-react";
import { CountryFlag } from "../../ui/CountryFlag";
import { trackLabel } from "../../../lib/route";
import type { EarnerRouteDemand } from "../../../lib/db-service";

/**
 * Shows the earner which routes they are visible on and how many seekers have
 * selected each. Empty state points them at Settings, because an earner with no
 * route is invisible to every seeker in the route-scoped views.
 */
export function RoutesServedCard({ routes, hasProfileRoute }: { routes: EarnerRouteDemand[]; hasProfileRoute: boolean }) {
  const totalSeekers = routes.reduce((sum, r) => sum + r.seekers, 0);

  return (
    <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 mb-8">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-display flex items-center gap-2">
            <RouteIcon className="w-4 h-4 text-[var(--hidi-teal)]" />
            Routes you serve
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Seekers only see earners on their own route. Your home country → landing country · track, plus every
            approved blueprint, decides who finds you.
          </p>
        </div>
        <Link to="/dashboard/settings" className="text-xs font-semibold text-[var(--hidi-teal)] shrink-0">
          Edit route
        </Link>
      </div>

      {!hasProfileRoute ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 mb-4">
          <p className="text-xs text-amber-900">
            <strong>Your profile has no route yet.</strong> Add your home country and track in Settings so seekers on
            that route can see you — right now only your approved blueprints make you visible.
          </p>
        </div>
      ) : null}

      {routes.length === 0 ? (
        <p className="text-sm text-gray-500">
          No routes yet. Set your route in Settings or{" "}
          <Link to="/dashboard/blueprints" className="font-semibold text-[var(--hidi-teal)]">
            publish a blueprint
          </Link>{" "}
          to appear for seekers.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-gray-100">
            {routes.map((r) => (
              <li key={r.label} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--hidi-slate)] min-w-0">
                  <CountryFlag isoOrName={r.origin} size="sm" />
                  <span className="truncate">{r.origin}</span>
                  <span className="text-gray-400">→</span>
                  <CountryFlag isoOrName={r.destination} size="sm" />
                  <span className="truncate">{r.destination}</span>
                  {trackLabel(r.track) ? (
                    <span className="hidden sm:inline text-gray-500 font-medium">· {trackLabel(r.track)}</span>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-gray-600 shrink-0 tabular-nums">
                  <Users className="w-3.5 h-3.5 text-gray-400" />
                  <span>
                    <strong className="text-[var(--hidi-slate)]">{r.seekers}</strong> seeker{r.seekers === 1 ? "" : "s"}
                    {r.exact !== r.seekers ? <span className="text-gray-400"> · {r.exact} exact</span> : null}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-gray-500">
            {totalSeekers === 0
              ? "No seekers have picked these routes yet. When they do, you appear first in their marketplace and mentors list."
              : `${totalSeekers} seeker${totalSeekers === 1 ? "" : "s"} on your routes see you in their marketplace, mentors and matches.`}
          </p>
        </>
      )}
    </section>
  );
}
