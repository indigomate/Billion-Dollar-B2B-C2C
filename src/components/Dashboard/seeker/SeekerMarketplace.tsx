import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, BookmarkCheck, Sparkles } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import { CATALOG_ITEMS, formatUsdFromCents } from "../../../config/pricing";
import {
  fetchActiveBlueprintsScoped,
  fetchBillingQuote,
  fetchSavedBlueprints,
  fetchBillingStatus,
  recordBlueprintView,
  saveBlueprintBookmark,
  unsaveBlueprintBookmark,
  IntakeBlueprint,
  type RouteScope,
} from "../../../lib/db-service";
import type { Route } from "../../../lib/route";
import { CheckoutModal } from "../CheckoutModal";
import { DataState, EmptyState, PageHeader } from "../shell/ui";
import { RouteMatchChip, RouteScopeBar, routeEmptyCopy } from "../shared/RouteScope";
import { navigate } from "../../../App";

export function SeekerMarketplace() {
  const { profile, refreshProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [blueprints, setBlueprints] = useState<IntakeBlueprint[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("all");
  const [scope, setScope] = useState<RouteScope>("route");
  const [seekerRoute, setSeekerRoute] = useState<Route | null>(null);
  const [totalAllRoutes, setTotalAllRoutes] = useState<number | null>(null);
  const [checkoutBp, setCheckoutBp] = useState<IntakeBlueprint | null>(null);
  const [billingMode, setBillingMode] = useState("sandbox");
  const [quoteLabel, setQuoteLabel] = useState(formatUsdFromCents(CATALOG_ITEMS.blueprint.listPriceCents));
  const [quoteCovered, setQuoteCovered] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bps, saved, status, quote] = await Promise.all([
        fetchActiveBlueprintsScoped(scope),
        fetchSavedBlueprints(),
        fetchBillingStatus(),
        fetchBillingQuote("blueprint").catch(() => null),
      ]);
      setBlueprints(bps.items);
      setSeekerRoute(bps.seekerRoute);
      setTotalAllRoutes(bps.totalAllRoutes);
      setSavedIds(new Set(saved.map((s) => s.blueprint_id)));
      const mode =
        status.stripe || status.paddle
          ? "live"
          : status.sandbox !== false
            ? "sandbox"
            : "sandbox";
      setBillingMode(mode);
      if (quote?.quote) {
        setQuoteCovered(Boolean(quote.quote.coveredByAllotment));
        setQuoteLabel(
          quote.quote.coveredByAllotment
            ? "Included in plan"
            : formatUsdFromCents(quote.quote.chargeCents)
        );
      }
    } catch (e: any) {
      setError(e?.message || "Failed to load marketplace");
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    load();
  }, [load]);

  const countries = useMemo(() => {
    const set = new Set(blueprints.map((b) => b.destination_country).filter(Boolean));
    return ["all", ...Array.from(set)];
  }, [blueprints]);

  const filtered = blueprints.filter((b) => {
    const q = query.toLowerCase();
    const matchQ =
      !q ||
      (b.title || b.role_title || "").toLowerCase().includes(q) ||
      (b.company_name || "").toLowerCase().includes(q);
    const matchC = scope === "route" || country === "all" || b.destination_country === country;
    return matchQ && matchC;
  });

  const unlocked = new Set(profile?.unlocked_blueprints || []);

  const toggleSave = async (id: string) => {
    try {
      if (savedIds.has(id)) {
        await unsaveBlueprintBookmark(id);
        setSavedIds((prev) => {
          const n = new Set(prev);
          n.delete(id);
          return n;
        });
      } else {
        await saveBlueprintBookmark(id);
        setSavedIds((prev) => new Set(prev).add(id));
      }
    } catch (e: any) {
      setError(e?.message || "Could not update saved list");
    }
  };

  return (
    <div>
      <PageHeader
        title="Blueprints on your route"
        description={
          billingMode === "live"
            ? "Verified placement blueprints from earners who made your exact move — same origin, destination and track."
            : "Sandbox checkout is active — purchases grant entitlements without live card charging."
        }
      />

      <RouteScopeBar
        seekerRoute={seekerRoute}
        scope={scope}
        onScopeChange={setScope}
        shownCount={blueprints.length}
        totalAllRoutes={totalAllRoutes}
        noun="blueprints"
      />

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search role, company…"
          className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] bg-white text-sm focus:outline-none focus:border-[var(--hidi-teal)]"
        />
        {scope === "all" || !seekerRoute ? (
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] bg-white text-sm"
          >
            {countries.map((c) => (
              <option key={c} value={c}>
                {c === "all" ? "All destinations" : c}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={filtered.length === 0}
        empty={
          <EmptyState
            title={query || country !== "all" ? "No blueprints match your filters" : routeEmptyCopy(seekerRoute, "blueprints").title}
            description={
              query || country !== "all"
                ? "Try another search term or clear the filter."
                : routeEmptyCopy(seekerRoute, "blueprints").description
            }
          />
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((b) => {
            const owned = unlocked.has(b.blueprint_id);
            return (
              <article
                key={b.blueprint_id}
                className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 flex flex-col"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--hidi-teal)]">
                        {b.submission?.origin_country ? `${b.submission.origin_country} → ` : ""}
                        {b.destination_country}
                      </p>
                      <RouteMatchChip level={b.route_match} labelOffRoute={scope === "all" && Boolean(seekerRoute)} />
                    </div>
                    <h3 className="mt-1 text-lg font-display text-[var(--hidi-slate)]">
                      {b.title || b.role_title}
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                      {b.company_name || "Anonymized employer"} · {b.industry_track || "general"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSave(b.blueprint_id)}
                    className="p-2 rounded-lg hover:bg-gray-50 cursor-pointer"
                    aria-label="Save blueprint"
                  >
                    {savedIds.has(b.blueprint_id) ? (
                      <BookmarkCheck className="w-5 h-5 text-[var(--hidi-teal)]" />
                    ) : (
                      <Bookmark className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                </div>
                {b.description_text ? (
                  <p className="mt-3 text-sm text-gray-600 line-clamp-3">{b.description_text}</p>
                ) : null}
                {b.submission && (b.submission.visa_route || b.submission.year_placed || b.submission.timeline_weeks) ? (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {[
                      b.submission.visa_route,
                      b.submission.year_placed ? `Placed ${b.submission.year_placed}` : null,
                      b.submission.timeline_weeks ? `${b.submission.timeline_weeks} wks to offer` : null,
                      b.submission.sponsorship_required ? "Visa sponsored" : null,
                    ]
                      .filter((v): v is string => Boolean(v))
                      .map((chip) => (
                        <li key={chip} className="px-2 py-0.5 rounded-md bg-gray-100 text-[11px] font-semibold text-gray-700">
                          {chip}
                        </li>
                      ))}
                  </ul>
                ) : null}
                <div className="mt-auto pt-5 flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold tabular-nums">
                    {owned ? "Unlocked" : quoteCovered ? "Included in plan" : quoteLabel}
                  </span>
                  {owned ? (
                    <Link
                      to={`/dashboard/library/${b.blueprint_id}/overview`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--hidi-teal)] text-white text-xs font-semibold hover:opacity-90"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Open workspace
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutBp(b);
                        void recordBlueprintView(b.blueprint_id);
                      }}
                      className="px-4 py-2 rounded-xl bg-[var(--hidi-slate)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                    >
                      Unlock
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </DataState>

      <CheckoutModal
        isOpen={!!checkoutBp}
        onClose={() => setCheckoutBp(null)}
        blueprint={
          checkoutBp
            ? {
                id: checkoutBp.blueprint_id,
                title: checkoutBp.title || checkoutBp.role_title,
                guide: checkoutBp.guide_id,
                guideName: checkoutBp.guide_name || checkoutBp.company_name || undefined,
                tokensCost: 0,
                company: checkoutBp.company_name || "",
              }
            : null
        }
        onPaymentSuccess={async (id) => {
          setCheckoutBp(null);
          await refreshProfile();
          navigate(`/dashboard/library/${id}/playbook`);
        }}
      />
    </div>
  );
}
