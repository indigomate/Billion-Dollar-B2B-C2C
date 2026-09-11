import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Scale } from "lucide-react";
import { PIPELINE_STAGES, fetchInquiries } from "../../../lib/db-service";
import { PIPELINE_STAGE_LABELS } from "../../../lib/blueprint-workspace-utils";
import {
  corridorLoopLabel,
  isLegalHandoffStage,
  legalNextAction,
  pickNextLegalInquiry,
} from "../../../lib/corridor-loop";
import { asPipelineStage, pipelineStageShortLabel } from "../../../lib/corridor-profile";
import { DataState, EmptyState, PageHeader, StatCard } from "../shell/ui";
import { useAuth } from "../../../hooks/useAuth";

type InquiryRow = Awaited<ReturnType<typeof fetchInquiries>>["inquiries"][number];

export function LawyerOverview() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [openCount, setOpenCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchInquiries();
      setInquiries(data.inquiries || []);
      setOpenCount(data.open_count || 0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const od = (profile?.onboardingData || {}) as Record<string, unknown>;
  const nextInquiry = useMemo(() => pickNextLegalInquiry(inquiries), [inquiries]);
  const nextAction = nextInquiry ? legalNextAction(nextInquiry) : null;
  const stage = asPipelineStage(nextInquiry?.pipeline_stage);
  const visaCount = inquiries.filter((i) => isLegalHandoffStage(i.pipeline_stage)).length;
  const corridors = [...new Set(inquiries.map((i) => i.corridor).filter(Boolean))] as string[];

  return (
    <div>
      <PageHeader
        title="Counsel desk"
        description="You join the same 8-stage corridor as seekers and earners — at offer and visa. Earners do not file."
        actions={
          <Link
            to="/dashboard/inquiries"
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold"
          >
            All inquiries
          </Link>
        }
      />

      <DataState loading={loading} error={error} onRetry={load}>
        {nextInquiry && nextAction ? (
          <section className="rounded-[1.75rem] bg-gradient-to-br from-[var(--hidi-slate)] via-[#163845] to-[var(--hidi-teal)] text-white p-6 sm:p-8 mb-6">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300 mb-1.5">
              Do this next
            </p>
            <h2 className="text-lg sm:text-xl font-display">{nextAction.title}</h2>
            <p className="mt-1.5 text-sm text-white/75 max-w-xl leading-relaxed">{nextAction.body}</p>
            <p className="mt-3 text-xs text-white/60">
              {nextInquiry.corridor || "Corridor TBD"} ·{" "}
              {PIPELINE_STAGE_LABELS[nextInquiry.pipeline_stage || ""] || "Stage unknown"} ·{" "}
              {corridorLoopLabel(nextInquiry.pipeline_stage)} · {nextInquiry.status}
            </p>
            <Link
              to="/dashboard/inquiries"
              className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-400 text-[var(--hidi-slate)] text-sm font-bold hover:bg-emerald-300"
            >
              <Scale className="w-4 h-4" />
              Open inquiries
              <ArrowRight className="w-4 h-4" />
            </Link>
          </section>
        ) : (
          <div className="mb-6">
            <EmptyState
              title="No seekers waiting on counsel"
              description="When a seeker hits offer, Home and their earner send them here. Inquiries carry their pipeline stage."
              action={
                <Link
                  to="/dashboard/corridors"
                  className="px-4 py-2 rounded-lg bg-[var(--hidi-slate)] text-white text-sm font-semibold"
                >
                  Set active corridors
                </Link>
              }
            />
          </div>
        )}

        {nextInquiry?.pipeline_stage ? (
          <ol className="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-1 px-1">
            {PIPELINE_STAGES.map((item, idx) => {
              const currentIdx = PIPELINE_STAGES.indexOf(stage);
              const done = idx < currentIdx;
              const current = item === stage;
              const legal = isLegalHandoffStage(item);
              return (
                <li
                  key={item}
                  className={`shrink-0 min-w-[5.5rem] rounded-2xl border px-3 py-2.5 ${
                    current
                      ? "bg-[var(--hidi-slate)] text-white border-[var(--hidi-slate)]"
                      : done
                        ? "bg-emerald-50 border-emerald-100 text-emerald-900"
                        : "bg-white border-[var(--hidi-border)] text-gray-500"
                  }`}
                >
                  <p className="text-[10px] font-mono font-bold opacity-70">{String(idx + 1).padStart(2, "0")}</p>
                  <p className="text-xs font-semibold mt-0.5">{pipelineStageShortLabel(item)}</p>
                  {legal ? (
                    <p className={`text-[9px] mt-1 font-semibold uppercase tracking-wider ${current ? "text-emerald-200" : "text-gray-400"}`}>
                      You
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <StatCard label="Open inquiries" value={String(openCount)} />
          <StatCard
            label="Offer / visa stage"
            value={String(visaCount)}
            hint="Same pipeline seekers and earners use"
          />
          <StatCard
            label="Firm"
            value={String(od.firmName || od.firm_name || profile?.fullName || "—")}
            hint={
              corridors[0]
                ? `${corridors.length} corridor${corridors.length === 1 ? "" : "s"} in the queue`
                : String(od.jurisdiction || "Set corridors you cover")
            }
          />
        </div>
      </DataState>
    </div>
  );
}
