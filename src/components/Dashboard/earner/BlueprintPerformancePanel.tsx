import React from "react";
import { Link } from "react-router-dom";
import { Eye, Bookmark, ShoppingBag, TrendingUp } from "lucide-react";
import type { EarnerPerformance } from "../../../lib/db-service";
import { BlueprintStatusBadge } from "../shared/BlueprintStatusBadge";

function money(cents: number): string {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(undefined, { month: "short", timeZone: "UTC" });
}

/**
 * Per-listing funnel so an earner can see which blueprint actually sells,
 * which one gets looked at and ignored, and how this month compares.
 */
export function BlueprintPerformancePanel({ data }: { data: EarnerPerformance }) {
  const rows = [...data.blueprints].sort((a, b) => b.gross_cents - a.gross_cents || b.views - a.views);
  const maxMonth = Math.max(1, ...data.months.map((m) => m.grossCents));
  const thisMonth = data.months[data.months.length - 1];
  const lastMonth = data.months[data.months.length - 2];
  const delta =
    lastMonth && lastMonth.grossCents > 0
      ? Math.round(((thisMonth.grossCents - lastMonth.grossCents) / lastMonth.grossCents) * 100)
      : null;
  const totalViews = rows.reduce((s, r) => s + r.views, 0);
  const totalSales = rows.reduce((s, r) => s + r.sales, 0);

  if (rows.length === 0) return null;

  return (
    <section className="mb-8 grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 bg-white border border-[var(--hidi-border)] rounded-2xl overflow-hidden">
        <div className="px-5 pt-5 pb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-display text-[var(--hidi-slate)]">What's selling</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {totalViews.toLocaleString()} views → {totalSales} unlock{totalSales === 1 ? "" : "s"}
              {totalViews > 0 ? ` · ${((totalSales / totalViews) * 100).toFixed(1)}% overall` : ""}
            </p>
          </div>
          <Link to="/dashboard/blueprints" className="text-xs font-semibold text-[var(--hidi-teal)]">
            Manage listings
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-gray-400 border-y border-gray-100">
                <th className="text-left font-semibold px-5 py-2">Blueprint</th>
                <th className="text-right font-semibold px-3 py-2">
                  <span className="inline-flex items-center gap-1"><Eye className="w-3 h-3" />Views</span>
                </th>
                <th className="text-right font-semibold px-3 py-2">
                  <span className="inline-flex items-center gap-1"><Bookmark className="w-3 h-3" />Saves</span>
                </th>
                <th className="text-right font-semibold px-3 py-2">
                  <span className="inline-flex items-center gap-1"><ShoppingBag className="w-3 h-3" />Sales</span>
                </th>
                <th className="text-right font-semibold px-3 py-2">Conv.</th>
                <th className="text-right font-semibold px-5 py-2">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {rows.map((r) => (
                <tr key={r.blueprint_id} className="hover:bg-gray-50/60">
                  <td className="px-5 py-3 min-w-[200px]">
                    <p className="font-semibold text-[var(--hidi-slate)] truncate max-w-[260px]">{r.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <BlueprintStatusBadge status={r.status} />
                      <span className="text-[11px] text-gray-500">{r.destination_country} · ${r.price.toFixed(0)}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-gray-700">{r.views.toLocaleString()}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-gray-700">{r.saves}</td>
                  <td className="px-3 py-3 text-right tabular-nums font-semibold text-[var(--hidi-slate)]">{r.sales}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-gray-700">
                    {r.conversion_pct === null ? <span className="text-gray-300">—</span> : `${r.conversion_pct}%`}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums font-semibold text-[var(--hidi-slate)]">
                    {money(r.gross_cents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalViews > 0 && totalSales === 0 ? (
          <p className="px-5 py-3 text-xs text-amber-800 bg-amber-50 border-t border-amber-100">
            Seekers are looking but not buying. Sharper "what's inside" bullets and a concrete salary band lift conversion the most.
          </p>
        ) : null}
      </div>

      <div className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-display text-[var(--hidi-slate)]">Last 6 months</h2>
            <p className="text-xs text-gray-500 mt-0.5">Gross sales by month</p>
          </div>
          <TrendingUp className="w-4 h-4 text-gray-300" />
        </div>
        <div className="mt-4 flex-1 flex items-end gap-2 min-h-[120px]">
          {data.months.map((m, i) => {
            const h = Math.max(4, Math.round((m.grossCents / maxMonth) * 100));
            const current = i === data.months.length - 1;
            return (
              <div key={m.month} className="flex-1 flex flex-col items-center gap-1" title={`${monthLabel(m.month)}: ${money(m.grossCents)} · ${m.sales} sale${m.sales === 1 ? "" : "s"}`}>
                <span className="text-[10px] tabular-nums text-gray-500">{m.grossCents > 0 ? money(m.grossCents) : ""}</span>
                <div className="w-full flex items-end" style={{ height: 100 }}>
                  <div
                    className={`w-full rounded-t-md ${current ? "bg-[var(--hidi-teal)]" : "bg-teal-100"}`}
                    style={{ height: `${h}%` }}
                  />
                </div>
                <span className={`text-[10px] ${current ? "font-semibold text-[var(--hidi-slate)]" : "text-gray-400"}`}>
                  {monthLabel(m.month)}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-gray-600">
          This month: <span className="font-semibold text-[var(--hidi-slate)]">{money(thisMonth.grossCents)}</span>
          {delta !== null ? (
            <span className={delta >= 0 ? "text-emerald-700" : "text-rose-700"}>
              {" "}
              ({delta >= 0 ? "+" : ""}
              {delta}% vs last month)
            </span>
          ) : null}
        </p>
      </div>
    </section>
  );
}
