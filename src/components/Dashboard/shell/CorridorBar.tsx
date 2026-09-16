import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { CountryFlag } from "../../ui/CountryFlag";
import {
  asPipelineStage,
  firstName,
  pipelineStageShortLabel,
  readCorridorFromOnboarding,
} from "../../../lib/corridor-profile";
import { PIPELINE_STAGE_LABELS } from "../../../lib/blueprint-workspace-utils";
import { useAuth } from "../../../hooks/useAuth";
import { PlanChip } from "./PlanChip";
import type { DashboardRole } from "./DashboardNav";

export function CorridorBar({
  role,
  pipelineStage,
}: {
  role: DashboardRole;
  pipelineStage?: string | null;
}) {
  const { profile } = useAuth();
  const corridor = readCorridorFromOnboarding(profile?.onboardingData, role);
  const stage = pipelineStage ? asPipelineStage(pipelineStage) : null;
  const greeting = firstName(profile?.fullName);

  return (
    <div className="flex-1 min-w-0 flex items-center gap-3">
      <div className="min-w-0 flex-1">
        {corridor.hasCorridor ? (
          <Link to="/dashboard" className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 min-w-0">
            {/* Phones get flags only in one pill; country names appear from `sm` up. */}
            <p
              className="text-sm font-semibold text-white inline-flex items-center gap-2 rounded-lg bg-white/10 px-2 py-1 self-start min-w-0 max-w-full"
              aria-label={`${corridor.origin} to ${corridor.destination}`}
            >
              <CountryFlag
                isoOrName={corridor.origin}
                title={corridor.origin}
                size="md"
                tone="dark"
                priority
              />
              <span className="hidden sm:inline truncate">{corridor.origin}</span>
              <ArrowRight className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <CountryFlag
                isoOrName={corridor.destination}
                title={corridor.destination}
                size="md"
                tone="dark"
                priority
              />
              <span className="hidden sm:inline truncate">{corridor.destination}</span>
            </p>
            <span className="hidden md:inline text-white/30">·</span>
            <p className="hidden sm:block text-[11px] text-white/70 truncate">
              {corridor.visaRoute || "Sponsorship route"}
              {corridor.track ? ` · ${corridor.track}` : ""}
              {role === "seeker" && stage
                ? ` · ${PIPELINE_STAGE_LABELS[stage] || pipelineStageShortLabel(stage)}`
                : ""}
            </p>
          </Link>
        ) : (
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">Hi {greeting}</p>
            <Link
              to="/dashboard/settings"
              className="text-[11px] text-emerald-300 hover:text-emerald-200 font-semibold"
            >
              Set your corridor to personalize jobs and mentors →
            </Link>
          </div>
        )}
      </div>
      <PlanChip role={role} />
    </div>
  );
}
