import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, MessageCircle, Users } from "lucide-react";
import {
  APPLICATION_STATUS_LABELS,
  PIPELINE_STAGE_LABELS,
} from "../../../lib/blueprint-workspace-utils";
import { corridorLoopLabel, sortEarnerBuyersByAttention } from "../../../lib/corridor-loop";
import {
  EarnerBuyerSummary,
  fetchEarnerBuyers,
  startConversation,
} from "../../../lib/db-service";
import { navigate } from "../../../App";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

function ProgressBar({ percent }: { percent: number }) {
  return (
    <div className="w-full h-1.5 rounded-full bg-gray-100 overflow-hidden">
      <div
        className="h-full rounded-full bg-[var(--hidi-teal)] transition-all"
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  );
}

export function EarnerSeekers() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [buyers, setBuyers] = useState<EarnerBuyerSummary[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchEarnerBuyers();
      setBuyers(sortEarnerBuyersByAttention(data.buyers));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load buyers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const messageSeeker = async (seekerId: string) => {
    try {
      const convo = await startConversation(seekerId, "Blueprint guidance");
      navigate(`/dashboard/messages?c=${convo.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not open chat");
    }
  };

  return (
    <div>
      <PageHeader
        title="Blueprint buyers"
        description="Same 8-stage corridor as seeker Home. You coach the hunt; licensed counsel takes offer and visa."
      />

      <DataState
        loading={loading}
        error={error}
        onRetry={load}
        isEmpty={buyers.length === 0}
        empty={
          <EmptyState
            title="No buyers yet"
            description="When seekers purchase your blueprints, they appear here so you can guide them through each stage."
          />
        }
      >
        <ul className="space-y-3">
          {buyers.map((b) => (
            <li
              key={`${b.seeker_id}-${b.blueprint_id}`}
              className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="flex-1 min-w-0 space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--hidi-slate)]">
                      {b.seeker_name}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                      {b.blueprint_title} · {b.destination_country}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-wider">
                    <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800">
                      {APPLICATION_STATUS_LABELS[b.application_status]}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                      {PIPELINE_STAGE_LABELS[b.pipeline_stage] || b.pipeline_stage.replace(/_/g, " ")}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-50 text-slate-600">
                      {corridorLoopLabel(b.pipeline_stage)}
                    </span>
                    {b.guidance_count > 0 ? (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                        {b.guidance_count} guidance note{b.guidance_count === 1 ? "" : "s"}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">
                        Needs first guidance
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                      <span>Workspace progress</span>
                      <span>{b.progress_percent}%</span>
                    </div>
                    <ProgressBar percent={b.progress_percent} />
                  </div>

                  <p className="text-xs text-gray-400">
                    Purchased {new Date(b.purchased_at).toLocaleDateString()}
                    {b.last_activity
                      ? ` · Last activity ${new Date(b.last_activity).toLocaleDateString()}`
                      : b.workspace_opened
                        ? " · Workspace opened"
                        : " · Workspace not opened yet"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => messageSeeker(b.seeker_id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Message
                  </button>
                  <Link
                    to={`/dashboard/seekers/${b.seeker_id}/${b.blueprint_id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--hidi-teal)] text-white text-xs font-semibold"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Guide seeker
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </DataState>
    </div>
  );
}
