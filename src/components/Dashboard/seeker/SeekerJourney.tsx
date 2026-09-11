import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Archive, Loader2, Mic, Radar, Sparkles } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import {
  completeJourneyMilestone,
  fetchCareerJourney,
  patchCareerJourneyMode,
  runJourneyAction,
  type CareerJourneyPayload,
} from "../../../lib/db-service";
import { isVaultKind, modeLabel, vaultKindLabel } from "../../../lib/career-journey";
import { PLAN_PAGE_PATH } from "../../../lib/plan-tokens";
import pricingTokens from "../../../pricing_tokens.json";
import { DataState, PageHeader } from "../shell/ui";
import { JourneyPhaseStrip } from "./JourneyPhaseStrip";

export function SeekerJourney() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paywall, setPaywall] = useState<string | null>(null);
  const [payload, setPayload] = useState<CareerJourneyPayload | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [landedRole, setLandedRole] = useState("");
  const [landedCompany, setLandedCompany] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCareerJourney();
      setPayload(data);
      setLandedRole(data.journey.landedRoleTitle || "");
      setLandedCompany(data.journey.landedCompany || "");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load journey");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onMode = async (mode: "job_search" | "first_90_days") => {
    setBusy("mode");
    setPaywall(null);
    try {
      const data = await patchCareerJourneyMode(mode, {
        landedRoleTitle: landedRole || undefined,
        landedCompany: landedCompany || undefined,
      });
      setPayload(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not switch mode");
    } finally {
      setBusy(null);
    }
  };

  const onAction = async (action: "mock-interview" | "recruiter-targeting") => {
    setBusy(action);
    setPaywall(null);
    try {
      const result = await runJourneyAction(action, {
        targetRole: String((profile?.onboardingData as { target_role?: string } | undefined)?.target_role || ""),
      });
      setOpenId(result.artifact.id);
      await load();
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Action failed";
      if (e instanceof Error && "status" in e && (e as Error & { status: number }).status === 402) {
        setPaywall(message);
      } else {
        setError(message);
      }
    } finally {
      setBusy(null);
    }
  };

  const onCheckIn = async (id: string) => {
    setBusy(id);
    try {
      const data = await completeJourneyMilestone(id, "Recorded from the Career Vault.");
      setPayload(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Check-in failed");
    } finally {
      setBusy(null);
    }
  };

  const phase = payload?.resolved.phase ?? "audit";
  const vault = payload?.vault ?? [];

  return (
    <div>
      <PageHeader
        title="Career OS"
        description="A 3-month transformation — Audit, Execution, then Career Insurance. Artifacts stay in the Vault when you land."
      />

      <DataState loading={loading} error={error} onRetry={load}>
        {payload ? (
          <>
            <JourneyPhaseStrip current={phase} />

            <div className="mb-6 rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-gray-400">
                    Week {payload.resolved.week} · Day {payload.resolved.day}
                  </p>
                  <h2 className="text-xl font-display mt-1">{payload.resolved.phaseLabel}</h2>
                  <p className="text-sm text-gray-600 mt-1 max-w-xl leading-relaxed">{payload.resolved.phaseBody}</p>
                  <p className="text-xs text-gray-500 mt-2">
                    Market Value Score{" "}
                    <span className="font-bold text-[var(--hidi-slate)] tabular-nums">
                      {payload.journey.marketValueScore}
                    </span>
                    /100
                  </p>
                </div>
                <div className="flex flex-col gap-2 min-w-[12rem]">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-gray-400">
                    {modeLabel(payload.journey.mode)}
                  </p>
                  {payload.resolved.recommendLanded ? (
                    <p className="text-xs text-emerald-800 bg-emerald-50 rounded-lg px-2 py-1.5">
                      Pipeline shows an offer. Switch to first-90-days so HIDI stops treating you as a hunter.
                    </p>
                  ) : null}
                  {payload.journey.mode === "job_search" ? (
                    <>
                      <input
                        value={landedRole}
                        onChange={(e) => setLandedRole(e.target.value)}
                        placeholder="Role landed"
                        className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                      />
                      <input
                        value={landedCompany}
                        onChange={(e) => setLandedCompany(e.target.value)}
                        placeholder="Company"
                        className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        disabled={busy === "mode"}
                        onClick={() => void onMode("first_90_days")}
                        className="px-3 py-2 rounded-xl bg-[var(--hidi-slate)] text-white text-xs font-semibold"
                      >
                        I landed — first 90 days
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busy === "mode"}
                      onClick={() => void onMode("job_search")}
                      className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold"
                    >
                      Back to job search
                    </button>
                  )}
                </div>
              </div>
            </div>

            {paywall ? (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-amber-950">{paywall}</p>
                <Link to={PLAN_PAGE_PATH} className="text-xs font-semibold text-[var(--hidi-teal)]">
                  See plans
                </Link>
              </div>
            ) : null}

            <section className="mb-8">
              <h2 className="text-lg font-display mb-3">This phase</h2>
              <ul className="grid sm:grid-cols-2 gap-3">
                {payload.resolved.milestones.map((m) => (
                  <li
                    key={m.id}
                    className={`rounded-2xl border p-4 ${
                      m.done ? "border-emerald-100 bg-emerald-50/60" : "border-[var(--hidi-border)] bg-white"
                    }`}
                  >
                    <p className="text-sm font-semibold text-[var(--hidi-slate)]">{m.title}</p>
                    <p className="text-xs text-gray-500 mt-1 leading-relaxed">{m.body}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {m.to && !m.tokenAction ? (
                        <Link to={m.to} className="text-xs font-semibold text-[var(--hidi-teal)]">
                          {m.done ? "Review" : "Open"}
                        </Link>
                      ) : null}
                      {m.id === "mock_interview" ? (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void onAction("mock-interview")}
                          className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[var(--hidi-slate)] text-white"
                        >
                          {busy === "mock-interview" ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Mic className="w-3 h-3" />
                          )}
                          Run ({pricingTokens.token_actions.mock_interview.tokens} tokens)
                        </button>
                      ) : null}
                      {m.id === "recruiter_targeting" ? (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void onAction("recruiter-targeting")}
                          className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[var(--hidi-slate)] text-white"
                        >
                          {busy === "recruiter-targeting" ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Radar className="w-3 h-3" />
                          )}
                          Run ({pricingTokens.token_actions.recruiter_targeting.tokens} tokens)
                        </button>
                      ) : null}
                      {(m.id === "day_30" || m.id === "day_60" || m.id === "day_90") && !m.done ? (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void onCheckIn(m.id)}
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-gray-200"
                        >
                          Mark complete
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-display inline-flex items-center gap-2">
                  <Archive className="w-4 h-4 text-[var(--hidi-teal)]" />
                  Career Vault
                </h2>
                <p className="text-xs text-gray-500">{vault.length} artifacts</p>
              </div>
              {vault.length === 0 ? (
                <p className="text-sm text-gray-500 rounded-2xl border border-dashed border-[var(--hidi-border)] p-5">
                  Reports, CVs, applies, mock interviews, and recruiter briefs land here so they survive a phase change.
                </p>
              ) : (
                <ul className="space-y-3">
                  {vault.map((item) => (
                    <li key={item.id} className="rounded-2xl border border-[var(--hidi-border)] bg-white p-4">
                      <button
                        type="button"
                        onClick={() => setOpenId((prev) => (prev === item.id ? null : item.id))}
                        className="w-full text-left"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--hidi-teal)]">
                          {isVaultKind(item.kind) ? vaultKindLabel(item.kind) : item.kind}
                        </p>
                        <p className="text-sm font-semibold mt-0.5">{item.title}</p>
                      </button>
                      {openId === item.id ? (
                        <pre className="mt-3 text-xs text-gray-700 whitespace-pre-wrap font-sans leading-relaxed">
                          {item.body}
                        </pre>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {phase === "execution" ? (
              <p className="mt-6 text-xs text-gray-500 inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                Phase 2 token tools sit on plan grants — mock interview{" "}
                {pricingTokens.token_actions.mock_interview.tokens}, recruiter targeting{" "}
                {pricingTokens.token_actions.recruiter_targeting.tokens}.
              </p>
            ) : null}
          </>
        ) : null}
      </DataState>
    </div>
  );
}
