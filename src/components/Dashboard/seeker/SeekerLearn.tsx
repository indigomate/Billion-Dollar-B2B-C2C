import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, Lock } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import { CORRIDOR_GUIDES, getModuleById } from "../../../data/corridor-education";
import {
  EDUCATION_DISCLAIMER,
  educationGuidePath,
  kindLabel,
  matchCorridorGuide,
  moduleIsUnlocked,
} from "../../../lib/corridor-education";
import { readCorridorFromOnboarding } from "../../../lib/corridor-profile";
import { resolveSeekerPlan } from "../../../lib/subscription-plan";
import { SEEKER_PLANS, formatMonthlyPrice, type EducationScope } from "../../../config/pricing";
import { CountryFlag } from "../../ui/CountryFlag";

export function SeekerLearn() {
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const corridor = readCorridorFromOnboarding(profile?.onboardingData);
  const planId = resolveSeekerPlan(profile);
  const plan = SEEKER_PLANS[planId];
  const requestedId = params.get("module") || "";

  const guide = useMemo(
    () =>
      matchCorridorGuide(CORRIDOR_GUIDES, {
        origin: corridor.origin,
        destination: corridor.destination,
        visaRoute: corridor.visaRoute,
        track: corridor.trackId,
      }),
    [corridor.origin, corridor.destination, corridor.visaRoute, corridor.trackId]
  );

  const highlighted = requestedId && getModuleById(requestedId);

  if (!guide) {
    return (
      <div className="max-w-3xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--hidi-teal)] mb-2">Learn</p>
        <h1 className="text-2xl sm:text-3xl font-display text-[var(--hidi-slate)]">Corridor briefs</h1>
        <p className="mt-2 text-sm text-gray-600 leading-relaxed">
          HIDI has a visa-and-hiring library for three launch corridors. Your destination is not in that first
          set yet — the public guides still explain how the process works.
        </p>
        <ul className="mt-6 space-y-3">
          {CORRIDOR_GUIDES.map((item) => (
            <li key={item.id}>
              <a
                href={educationGuidePath(item.slug)}
                className="block rounded-2xl border border-[var(--hidi-border)] bg-white p-5 hover:border-[var(--hidi-teal)]/50"
              >
                <p className="text-sm font-semibold text-[var(--hidi-slate)]">{item.h1}</p>
                <p className="mt-1 text-xs text-gray-500 leading-relaxed">{item.description}</p>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-xs text-gray-500">{EDUCATION_DISCLAIMER}</p>
      </div>
    );
  }

  const modules = [...guide.modules].sort((a, b) => {
    if (a.series !== b.series) return a.series === "welcome" ? -1 : 1;
    return a.step - b.step;
  });

  return (
    <div className="max-w-3xl">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--hidi-teal)] mb-2">
        {guide.origin} → {guide.destination} · {kindLabel(modules[0]?.kind || "visa_step")}
      </p>
      <h1 className="text-2xl sm:text-3xl font-display text-[var(--hidi-slate)] inline-flex flex-wrap items-center gap-2">
        <CountryFlag isoOrName={guide.origin} size="md" />
        {guide.title}
      </h1>
      <p className="mt-2 text-sm text-gray-600 leading-relaxed">{guide.description}</p>
      <p className="mt-3 text-xs text-gray-500">
        Last checked {guide.lastChecked}. {plan.name} unlocks {unlockCopy(plan.educationScope)}.
      </p>

      {highlighted ? (
        <p className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Opened from your brief: <span className="font-semibold">{highlighted.headline}</span>
        </p>
      ) : null}

      <ol className="mt-6 space-y-4">
        {modules.map((module) => {
          const unlocked = moduleIsUnlocked(planId, module, true);
          const focus = module.id === requestedId;
          return (
            <li
              key={module.id}
              id={module.id}
              className={`rounded-2xl border bg-white p-5 ${
                focus ? "border-[var(--hidi-teal)] shadow-sm" : "border-[var(--hidi-border)]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--hidi-teal)]">
                    {module.series === "welcome" ? "Welcome" : "Library"} · {kindLabel(module.kind)}
                  </p>
                  <h2 className="mt-1 text-lg font-display text-[var(--hidi-slate)]">{module.headline}</h2>
                </div>
                {unlocked ? (
                  <BookOpen className="w-4 h-4 text-[var(--hidi-teal)] shrink-0 mt-1" />
                ) : (
                  <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-1" />
                )}
              </div>
              <p className="mt-2 text-sm text-gray-600 leading-relaxed">{unlocked ? module.body : module.teaser}</p>
              {module.procedure ? (
                <p className="mt-3 text-sm text-[var(--hidi-slate)] leading-relaxed">
                  <span className="font-semibold">On the job: </span>
                  {module.procedure}
                </p>
              ) : null}
              {unlocked ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    to={module.ctaPath}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold"
                  >
                    {module.ctaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <ul className="w-full mt-2 space-y-1">
                    {module.sources.map((source) => (
                      <li key={source.url}>
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-[var(--hidi-teal)] underline"
                        >
                          {source.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <Link
                  to="/dashboard/wallet?from=brief"
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-[var(--hidi-slate)] text-sm font-bold"
                >
                  Start {SEEKER_PLANS.starter.name} — {formatMonthlyPrice(SEEKER_PLANS.starter.priceCents)} for the
                  full brief
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </li>
          );
        })}
      </ol>

      <p className="mt-6 text-xs text-gray-500 leading-relaxed">{EDUCATION_DISCLAIMER}</p>
      <p className="mt-2 text-xs">
        <a href={educationGuidePath(guide.slug)} className="font-semibold text-[var(--hidi-teal)]">
          Public guide for this corridor →
        </a>
      </p>
    </div>
  );
}

function unlockCopy(scope: EducationScope): string {
  switch (scope) {
    case "none":
      return "the 3-part welcome series";
    case "intro":
      return "welcome plus Starter library modules";
    case "matched_corridor":
      return "the full matched-corridor library";
    case "all":
      return "every corridor library";
    default: {
      const exhaustive: never = scope;
      return exhaustive;
    }
  }
}
