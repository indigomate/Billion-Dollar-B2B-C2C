import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { fetchWallet, fetchWalletLedger, fetchReferral, startPathwaySubscriptionCheckout } from "../../../lib/db-service";
import {
  REFERRAL_MONTHLY_CAP,
  REFERRAL_REWARD_TOKENS,
} from "../../../lib/referral";
import { DataState, EmptyState, PageHeader, StatCard } from "../shell/ui";
import {
  SEEKER_PLANS,
  formatMonthlyPrice,
  formatUsdFromCents,
  listPaidSeekerPlans,
  type SeekerPlanId,
} from "../../../config/pricing";
import { resolveSeekerPlan } from "../../../lib/subscription-plan";
import { useAuth } from "../../../hooks/useAuth";
import { describeTokenGrant } from "../../../lib/plan-tokens";
import {
  jobsResumePath,
  nextPaidPlanId,
  parsePaywallSearch,
  paywallBody,
  paywallHeadline,
  paywallPath,
} from "../../../lib/paywall";
import pricingTokens from "../../../pricing_tokens.json";

type LedgerRow = {
  id: string;
  entry_type: string;
  amount?: number;
  tokens?: number;
  amount_tokens?: number;
  description?: string;
  created_at?: string;
  reference_type?: string;
  ledger_unit?: string;
};

function tokenAmount(row: LedgerRow): number {
  return Math.abs(Number(row.tokens ?? row.amount_tokens ?? row.amount ?? 0));
}

function ledgerGroupLabel(referenceType?: string, description?: string): string {
  if (referenceType === "plan_token_spend") return "Plan tokens";
  if (referenceType === "token_spend") return "Leftover tokens";
  if (referenceType === "referral_bonus") return "Corridor invites";
  if (referenceType === "consultation_hold") return "Consultation holds";
  if (referenceType === "sale" || description?.toLowerCase().includes("unlock")) {
    return "Blueprint unlocks";
  }
  return "Other";
}

export function SeekerWallet() {
  const { profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paywall = parsePaywallSearch(searchParams);
  const planId = resolveSeekerPlan(profile);
  const current = SEEKER_PLANS[planId];
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [included, setIncluded] = useState(current.includedTokens);
  const [used, setUsed] = useState(0);
  const [purchased, setPurchased] = useState(0);
  const [spendable, setSpendable] = useState(current.includedTokens);
  const [unlimited, setUnlimited] = useState(false);
  const [blueprintRemaining, setBlueprintRemaining] = useState(current.includedBlueprintUnlocks);
  const [sessionRemaining, setSessionRemaining] = useState(current.includedInsiderSessions);
  const [periodEnd, setPeriodEnd] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(0);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [checkoutPlan, setCheckoutPlan] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string>("");
  const [inviteCode, setInviteCode] = useState<string>("");
  const [inviteCredited, setInviteCredited] = useState(0);
  const [inviteCopied, setInviteCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [wallet, entries, referral] = await Promise.all([
        fetchWallet(),
        fetchWalletLedger(),
        fetchReferral().catch(() => null),
      ]);
      setIncluded(Number(wallet.included_tokens ?? current.includedTokens));
      setUsed(Number(wallet.tokens_used ?? 0));
      setPurchased(Number(wallet.purchased_balance ?? 0));
      setSpendable(Number(wallet.spendable ?? wallet.balance ?? 0));
      setUnlimited(Boolean(wallet.unlimited_tokens));
      setBlueprintRemaining(Number(wallet.blueprint_unlocks_remaining ?? current.includedBlueprintUnlocks));
      setSessionRemaining(Number(wallet.insider_sessions_remaining ?? current.includedInsiderSessions));
      setPeriodEnd(wallet.period_end ? String(wallet.period_end) : null);
      setUnlocked(wallet.unlocked_blueprints?.length || 0);
      setLedger(entries);
      if (referral) {
        setInviteUrl(referral.join_url);
        setInviteCode(referral.code);
        setInviteCredited(Number(referral.credited_this_month || 0));
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load plan");
    } finally {
      setLoading(false);
    }
  }, [current.includedBlueprintUnlocks, current.includedInsiderSessions, current.includedTokens]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const purchase = searchParams.get("purchase");
    if (purchase !== "success") return;
    setNote("Payment received — confirming your plan…");
    const t = window.setTimeout(() => {
      void refreshProfile();
      void load().then(() => {
        if (paywall.jobId) {
          navigate(
            jobsResumePath({
              jobId: paywall.jobId,
              action: paywall.action,
              extra: { purchase: "success" },
            })
          );
          return;
        }
        setNote("Plan updated. Your monthly token grant is ready.");
      });
    }, 800);
    return () => window.clearTimeout(t);
  }, [load, navigate, paywall.action, paywall.jobId, refreshProfile, searchParams]);

  const remainingIncluded = Math.max(0, included - used);
  const usedPct = included > 0 ? Math.min(100, Math.round((used / included) * 100)) : 0;

  const groupedLedger = useMemo(() => {
    const groups = new Map<string, LedgerRow[]>();
    for (const row of ledger) {
      const key = ledgerGroupLabel(row.reference_type, row.description);
      const list = groups.get(key) || [];
      list.push(row);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [ledger]);

  const subscribe = async (targetId: SeekerPlanId) => {
    if (targetId === "free") return;
    setCheckoutPlan(targetId);
    setNote(null);
    try {
      const origin = window.location.origin;
      const successPath = paywall.fromPaywall && paywall.jobId
        ? jobsResumePath({
            jobId: paywall.jobId,
            action: paywall.action,
            extra: { purchase: "success" },
          })
        : `/dashboard/wallet?purchase=success&plan=${targetId}`;
      const cancelPath = paywall.fromPaywall
        ? paywallPath({
            action: paywall.action || "job_apply",
            jobId: paywall.jobId,
            jobTitle: paywall.jobTitle,
            need: paywall.need,
            have: paywall.have,
            reason: paywall.reason,
          })
        : "/dashboard/wallet?purchase=cancelled";
      const result = await startPathwaySubscriptionCheckout(targetId, {
        successUrl: `${origin}${successPath}`,
        cancelUrl: `${origin}${cancelPath}`,
      });
      if (result.checkoutUrl || result.url) {
        window.location.href = (result.checkoutUrl || result.url)!;
        return;
      }
      await refreshProfile();
      await load();
      if (paywall.fromPaywall && paywall.jobId) {
        navigate(
          jobsResumePath({
            jobId: paywall.jobId,
            action: paywall.action,
            extra: { purchase: "success" },
          })
        );
        return;
      }
      setNote(`${SEEKER_PLANS[targetId].name} is active. Your token grant reset for this period.`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Checkout failed");
    } finally {
      setCheckoutPlan(null);
    }
  };

  const actions = [
    { id: "job_deep_match", label: pricingTokens.token_actions.job_deep_match.label, tokens: pricingTokens.token_actions.job_deep_match.tokens },
    { id: "tailored_cv", label: pricingTokens.token_actions.tailored_cv.label, tokens: pricingTokens.token_actions.tailored_cv.tokens },
    { id: "application_package", label: pricingTokens.token_actions.application_package.label, tokens: pricingTokens.token_actions.application_package.tokens },
    { id: "job_apply", label: pricingTokens.token_actions.job_apply.label, tokens: pricingTokens.token_actions.job_apply.tokens },
  ] as const;

  const nextPlanId = nextPaidPlanId(planId);
  const nextPlan = nextPlanId ? SEEKER_PLANS[nextPlanId] : null;
  const listingsHref = jobsResumePath({ jobId: paywall.jobId || undefined });
  const starter = SEEKER_PLANS.starter;

  return (
    <div>
      <PageHeader
        title="Plan & tokens"
        description="Your subscription grants tokens each billing period for job reports, CVs, and applies. Blueprints use a separate unlock allotment — or Stripe at the member price."
      />

      <DataState loading={loading} error={error} onRetry={load}>
        {note ? (
          <p className="mb-4 text-sm font-medium text-[var(--hidi-teal)]">{note}</p>
        ) : null}

        {paywall.fromPaywall ? (
          <section className="mb-8 rounded-2xl border-2 border-[var(--hidi-slate)] bg-[var(--hidi-slate)] text-white p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">Upgrade to continue</p>
            <h2 className="text-xl font-display mt-1">{paywallHeadline(paywall)}</h2>
            <p className="text-sm text-white/80 mt-2 leading-relaxed">{paywallBody(paywall)}</p>
            {paywall.jobTitle ? (
              <p className="text-sm font-semibold mt-3">{paywall.jobTitle}</p>
            ) : null}
            {paywall.reason !== "plan" ? (
              <p className="text-sm mt-2 tabular-nums">
                Need {paywall.need || "—"} tokens · you have {paywall.have}
              </p>
            ) : null}
            <p className="text-xs text-white/70 mt-2">
              {starter.name} · {formatUsdFromCents(starter.priceCents)} · {starter.includedTokens.toLocaleString()} tokens / month
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {nextPlan && nextPlanId ? (
                <button
                  type="button"
                  disabled={checkoutPlan !== null}
                  onClick={() => void subscribe(nextPlanId)}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold disabled:opacity-50"
                >
                  {checkoutPlan === nextPlanId ? "Starting checkout…" : `Continue with ${nextPlan.name}`}
                </button>
              ) : (
                <p className="text-sm text-white/80 py-2">Your grant resets next period.</p>
              )}
              <Link
                to={listingsHref}
                className="px-4 py-2.5 rounded-xl border border-white/30 text-sm font-semibold text-white"
              >
                Back to listings
              </Link>
            </div>
          </section>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard
            label="This period"
            value={unlimited ? "Unlimited" : `${remainingIncluded.toLocaleString()} / ${included.toLocaleString()}`}
            hint={unlimited ? "QA account — job tools are not metered" : "Included tokens left"}
          />
          <StatCard
            label="Spendable"
            value={unlimited ? "Unlimited" : spendable.toLocaleString()}
            hint={
              unlimited
                ? "No token debits"
                : purchased > 0
                  ? `${purchased.toLocaleString()} leftover from old packs`
                  : "Plan grant + leftover"
            }
          />
          <StatCard label="Blueprint unlocks" value={`${blueprintRemaining} left`} hint={`${unlocked} unlocked in library`} />
          <StatCard
            label="Insider Sessions"
            value={current.includedInsiderSessions ? `${sessionRemaining} left` : "Member price"}
            hint={periodEnd ? `Resets ${new Date(periodEnd).toLocaleDateString()}` : "Resets each billing period"}
          />
        </div>

        <section className="mb-8 rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-gray-400">Current plan</p>
              <h2 className="text-xl font-display text-[var(--hidi-slate)] mt-1">
                {current.name}
                {current.priceCents === 0 ? "" : ` · ${formatMonthlyPrice(current.priceCents)}`}
              </h2>
              <p className="text-sm text-gray-600 mt-1">{describeTokenGrant(planId)} for job tools</p>
            </div>
            <Link
              to="/dashboard/opportunities"
              className="text-xs font-semibold text-[var(--hidi-teal)]"
            >
              Use tokens on jobs →
            </Link>
          </div>
          <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
            <div
              className="h-full bg-[var(--hidi-teal)] rounded-full"
              style={{ width: `${usedPct}%` }}
            />
          </div>
          <p className="text-xs text-gray-500 mt-2">
            {used.toLocaleString()} used of {included.toLocaleString()} included this period. Unused included tokens reset; leftover pack balances stay until spent.
          </p>
        </section>

        <section className="mb-8 rounded-2xl border border-[var(--hidi-border)] bg-[#F7F8F8] p-5">
          <h2 className="text-lg font-display mb-1">What tokens buy</h2>
          <p className="text-xs text-gray-500 mb-4">
            These costs stay the same on every plan. Your grant is how many you can run this month.
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {actions.map((action) => (
              <li
                key={action.id}
                className="flex items-center justify-between rounded-xl border border-[var(--hidi-border)] bg-white px-4 py-3"
              >
                <span className="text-sm font-semibold text-[var(--hidi-slate)]">{action.label}</span>
                <span className="text-xs font-bold tabular-nums text-gray-500">{action.tokens} tokens</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-gray-500 mt-3">
            Corridor Blueprints are not bought with tokens. Pro includes 3 unlocks per period; extra unlocks check out at the member price.
          </p>
        </section>

        <section className="mb-8 rounded-2xl border border-[var(--hidi-border)] bg-white p-5">
          <h2 className="text-lg font-display mb-1">Send this corridor home</h2>
          <p className="text-sm text-gray-600 mt-1 mb-3">
            Share your join link. You both get {REFERRAL_REWARD_TOKENS} tokens when they start Starter — not on
            signup. {inviteCredited} of {REFERRAL_MONTHLY_CAP} paid invite credits used this month (UTC).
          </p>
          {inviteUrl ? (
            <>
              <p className="text-xs font-mono break-all bg-gray-50 border border-gray-100 rounded-xl px-3 py-2">{inviteUrl}</p>
              <p className="text-[11px] text-gray-500 mt-2">Code {inviteCode}</p>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(inviteUrl).then(() => {
                    setInviteCopied(true);
                    window.setTimeout(() => setInviteCopied(false), 2000);
                  });
                }}
                className="mt-3 text-xs font-semibold text-[var(--hidi-teal)]"
              >
                {inviteCopied ? "Copied" : "Copy join link"}
              </button>
            </>
          ) : (
            <p className="text-xs text-gray-500">Your invite link will appear after your corridor is saved.</p>
          )}
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-display mb-3">Plans</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {listPaidSeekerPlans().map((plan) => {
              const isCurrent = plan.id === planId;
              const isDowngrade = plan.priceCents < current.priceCents;
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl border p-5 ${
                    plan.featured
                      ? "border-[var(--hidi-teal)] bg-[var(--hidi-slate)] text-white"
                      : "border-[var(--hidi-border)] bg-white"
                  }`}
                >
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${plan.featured ? "text-emerald-300" : "text-gray-400"}`}>
                    {plan.featured ? "Most popular" : plan.name}
                  </p>
                  <h3 className="text-lg font-display mt-1">{plan.name}</h3>
                  <p className="text-2xl font-semibold mt-1">{formatMonthlyPrice(plan.priceCents)}</p>
                  <p className={`text-xs mt-2 ${plan.featured ? "text-white/80" : "text-gray-600"}`}>
                    {plan.includedTokens.toLocaleString()} tokens / month
                    {plan.includedBlueprintUnlocks ? ` · ${plan.includedBlueprintUnlocks} blueprint unlocks` : ""}
                  </p>
                  <button
                    type="button"
                    disabled={isCurrent || isDowngrade || checkoutPlan !== null}
                    onClick={() => void subscribe(plan.id)}
                    className={`mt-4 w-full px-3 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 cursor-pointer ${
                      plan.featured
                        ? "bg-emerald-500 text-white"
                        : "bg-[var(--hidi-slate)] text-white"
                    }`}
                  >
                    {isCurrent
                      ? "Current plan"
                      : isDowngrade
                        ? "Included below your plan"
                        : checkoutPlan === plan.id
                          ? "Starting checkout…"
                          : `Get ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <h2 className="text-xl font-display mb-4">Activity</h2>
        {ledger.length === 0 ? (
          <EmptyState
            title="No token activity yet"
            description="Run a deep report, tailor a CV, or apply from Jobs. Included spends show up here."
          />
        ) : (
          <div className="space-y-6">
            {groupedLedger.map(([group, rows]) => (
              <div key={group}>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                  {group}
                </h3>
                <ul className="bg-white border border-[var(--hidi-border)] rounded-2xl divide-y divide-gray-100">
                  {rows.map((row) => (
                    <li key={row.id} className="px-5 py-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold">{row.description || row.entry_type}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {row.created_at ? new Date(row.created_at).toLocaleString() : ""}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          row.entry_type === "credit" ? "text-[var(--hidi-teal)]" : "text-gray-800"
                        }`}
                      >
                        {row.entry_type === "credit" ? "+" : "-"}
                        {tokenAmount(row).toLocaleString()} tokens
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </DataState>
    </div>
  );
}
