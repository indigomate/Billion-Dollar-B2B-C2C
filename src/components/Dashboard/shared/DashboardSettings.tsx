import React, { useEffect, useState } from "react";
import { useAuth } from "../../../hooks/useAuth";
import { AccountSettings } from "../AccountSettings";
import { PageHeader } from "../shell/ui";
import { ORIGIN_COUNTRIES, DESTINATION_COUNTRIES, visaRoutesForDestination } from "../../../data/countries";
import { TrackSelect } from "../../ui/TrackSelect";
import { makeRoute, normalizeTrack, routeLabel, type TrackId } from "../../../lib/route";
import { mergeSeekerOnboarding } from "../../../lib/onboarding-blob";
import {
  cancelPathwaySubscription,
  startPathwaySubscriptionCheckout,
} from "../../../lib/db-service";
import { LEGAL_PLANS, SEEKER_PLANS, formatMonthlyPrice, formatUsdFromCents, listLegalPlans, listPaidSeekerPlans } from "../../../config/pricing";
import { resolveLegalPlan, resolveSeekerPlan } from "../../../lib/subscription-plan";

const PREFS_KEY = "hidi_dashboard_prefs";

type DashboardPrefs = {
  compactNav: boolean;
  showBalanceOnHome: boolean;
  emailProductUpdates: boolean;
  preferredView: "overview" | "marketplace" | "pipeline";
};

const DEFAULT_PREFS: DashboardPrefs = {
  compactNav: false,
  showBalanceOnHome: true,
  emailProductUpdates: true,
  preferredView: "overview",
};

function loadPrefs(): DashboardPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function DashboardSettings() {
  const { profile, updateProfile, refreshProfile, signOut } = useAuth();
  const od = (profile?.onboardingData || {}) as Record<string, unknown>;
  const [fullName, setFullName] = useState(profile?.fullName || "");
  const [company, setCompany] = useState(String(profile?.current_company || ""));
  const isEarner = profile?.role === "earner";
  const [origin, setOrigin] = useState(String(od.origin_country || ""));
  const [destination, setDestination] = useState(
    String(od.destination_country || (isEarner ? od.currentCountry || "" : ""))
  );
  const [track, setTrack] = useState<TrackId | "">(
    normalizeTrack(od.industry_track || od.track || (isEarner ? od.roleTitle : od.target_role))
  );
  const [targetRole, setTargetRole] = useState(
    String(od.target_role || od.currentRole || "")
  );
  const [skillsText, setSkillsText] = useState(
    Array.isArray(od.skills) ? (od.skills as string[]).join(", ") : String(od.skills || "")
  );
  const [bio, setBio] = useState(String(od.bio || ""));
  const [consultationRate, setConsultationRate] = useState(
    profile?.consultation_rate_cents != null
      ? String((profile.consultation_rate_cents as number) / 100)
      : ""
  );
  const [schedulingUrl, setSchedulingUrl] = useState(String(profile?.scheduling_url || ""));
  const [prefs, setPrefs] = useState<DashboardPrefs>(DEFAULT_PREFS);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [subBusy, setSubBusy] = useState(false);
  const seekerPlan = resolveSeekerPlan(profile);
  const legalPlan = resolveLegalPlan(profile);

  useEffect(() => {
    setPrefs(loadPrefs());
  }, []);

  useEffect(() => {
    if (!profile) return;
    const next = (profile.onboardingData || {}) as Record<string, unknown>;
    setFullName(profile.fullName || "");
    setCompany(String(profile.current_company || ""));
    setOrigin(String(next.origin_country || ""));
    setDestination(
      String(next.destination_country || (profile.role === "earner" ? next.currentCountry || "" : ""))
    );
    setTrack(
      normalizeTrack(
        next.industry_track || next.track || (profile.role === "earner" ? next.roleTitle : next.target_role)
      )
    );
    setTargetRole(String(next.target_role || next.currentRole || ""));
    setSkillsText(
      Array.isArray(next.skills) ? (next.skills as string[]).join(", ") : String(next.skills || "")
    );
    setBio(String(next.bio || ""));
  }, [profile]);

  useEffect(() => {
    setConsultationRate(
      profile?.consultation_rate_cents != null
        ? String((profile.consultation_rate_cents as number) / 100)
        : ""
    );
    setSchedulingUrl(String(profile?.scheduling_url || ""));
  }, [profile?.consultation_rate_cents, profile?.scheduling_url]);

  const savePrefs = (next: DashboardPrefs) => {
    setPrefs(next);
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("hidi_prefs_change"));
    setMessage("Dashboard preferences saved.");
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const rateDollars = consultationRate.trim() ? Number(consultationRate) : null;
      const rateCents =
        rateDollars != null && !Number.isNaN(rateDollars) && rateDollars > 0
          ? Math.round(rateDollars * 100)
          : null;
      await updateProfile({
        fullName: fullName.trim() || profile?.fullName,
        current_company: company.trim() || undefined,
        onboardingData: isEarner
          ? {
              ...od,
              origin_country: origin || od.origin_country,
              destination_country: destination || od.destination_country,
              ...(destination ? { currentCountry: destination } : {}),
              industry_track: track || od.industry_track,
              track: track || od.track,
              target_role: targetRole.trim() || od.target_role,
              skills: skillsText
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
              bio: bio.trim() || od.bio,
            }
          : mergeSeekerOnboarding(od, {
              origin_country: origin,
              destination_country: destination,
              industry_track: track,
              target_role: targetRole.trim(),
              skills: skillsText,
              visa_route: visaRoutesForDestination(destination)[0] || String(od.visa_route || ""),
              bio: bio.trim(),
            }),
        ...(profile?.role === "earner"
          ? {
              consultation_rate_cents: rateCents,
              scheduling_url: schedulingUrl.trim() || null,
            }
          : {}),
      });
      await refreshProfile();
      setMessage("Profile updated.");
    } catch {
      setMessage("Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Customize your profile, dashboard preferences, and account controls."
      />

      <form
        onSubmit={saveProfile}
        className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 mb-6 max-w-xl space-y-3"
      >
        <h2 className="text-lg font-display">Profile</h2>
        <input
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Full name"
          className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
        />
        <input
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="Company / firm (optional)"
          className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
        />
        <input
          value={targetRole}
          onChange={(e) => setTargetRole(e.target.value)}
          placeholder="Target role"
          className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
        />
        <input
          value={skillsText}
          onChange={(e) => setSkillsText(e.target.value)}
          placeholder="Skills (comma-separated, e.g. React, TypeScript, Node)"
          className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
        />
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Short bio (shown on consultations)"
          rows={3}
          className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm resize-y"
        />
        <div className="pt-3 border-t border-gray-100 space-y-1">
          <h3 className="text-sm font-semibold text-[var(--hidi-slate)]">
            {isEarner ? "Route you guide on" : "Your route"}
          </h3>
          <p className="text-xs text-gray-500">
            {isEarner
              ? "Home country → where you landed · your track. Seekers on this route see you first; each approved blueprint adds its own route."
              : "Origin → destination · track. This decides which earners, blueprints and mentors you see."}
            {origin && destination ? (
              <>
                {" "}
                Currently: <strong>{routeLabel(makeRoute(origin, destination, track))}</strong>.
              </>
            ) : null}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          >
            <option value="">{isEarner ? "Home country (moved from)" : "Origin country"}</option>
            {ORIGIN_COUNTRIES.map((c) => (
              <option key={c.iso} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          >
            <option value="">{isEarner ? "Country you landed in" : "Destination country"}</option>
            {DESTINATION_COUNTRIES.map((c) => (
              <option key={c.iso} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <TrackSelect
          value={track}
          onChange={setTrack}
          label="Industry track"
          compact
          hint={
            profile?.role === "seeker"
              ? "Jobs on your board and in corridor emails stay in this industry: on-site in your destination, plus remote that does not require you to already live there."
              : undefined
          }
        />
        {profile?.role === "earner" ? (
          <div className="pt-3 border-t border-gray-100 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--hidi-slate)]">Consultation settings</h3>
            <p className="text-xs text-gray-500">
              Set an optional session rate (leave blank for free bookings) and your scheduling link.
            </p>
            <input
              value={consultationRate}
              onChange={(e) => setConsultationRate(e.target.value)}
              placeholder="Session rate USD (optional, e.g. 49)"
              type="number"
              min={0}
              step={1}
              className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
            />
            <input
              value={schedulingUrl}
              onChange={(e) => setSchedulingUrl(e.target.value)}
              placeholder="Scheduling URL (Calendly, Google Meet, etc.)"
              className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
            />
          </div>
        ) : null}
        {message ? <p className="text-sm text-[var(--hidi-teal)] font-medium">{message}</p> : null}
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
        >
          {saving ? "Saving…" : "Save profile"}
        </button>
      </form>

      {profile?.role === "seeker" ? (
        <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 mb-6 max-w-xl space-y-3">
          <h2 className="text-lg font-display">HIDI subscription</h2>
          <p className="text-xs text-gray-500">
            Current plan: <strong>{SEEKER_PLANS[seekerPlan].name}</strong>
            {seekerPlan !== "free" ? ` · ${formatMonthlyPrice(SEEKER_PLANS[seekerPlan].priceCents)}` : ""}.
            {" "}
            {SEEKER_PLANS[seekerPlan].includedTokens.toLocaleString()} tokens and {SEEKER_PLANS[seekerPlan].includedBlueprintUnlocks} blueprint unlocks reset each billing period and do not roll over. Canceling stops renewals without clawing back unlocks you already redeemed.
          </p>
          {seekerPlan !== "free" ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                {SEEKER_PLANS[seekerPlan].name} active
              </span>
              {listPaidSeekerPlans()
                .filter((p) => p.priceCents > SEEKER_PLANS[seekerPlan].priceCents)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={subBusy}
                    onClick={async () => {
                      setSubBusy(true);
                      try {
                        const result = await startPathwaySubscriptionCheckout(p.id);
                        if (result.checkoutUrl) window.location.href = result.checkoutUrl;
                        else setMessage(`${p.name} activated (sandbox).`);
                      } catch {
                        setMessage("Checkout could not start.");
                      } finally {
                        setSubBusy(false);
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-[var(--hidi-teal)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Upgrade to {p.name} · {formatMonthlyPrice(p.priceCents)}
                  </button>
                ))}
              <button
                type="button"
                disabled={subBusy}
                onClick={async () => {
                  setSubBusy(true);
                  setMessage(null);
                  try {
                    await cancelPathwaySubscription();
                    setMessage("Subscription will cancel at period end. Already-redeemed usage stays in your library.");
                  } catch {
                    setMessage("Could not cancel subscription.");
                  } finally {
                    setSubBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-xl border border-red-200 text-red-700 text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {subBusy ? "Cancelling…" : "Cancel subscription"}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {listPaidSeekerPlans().map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={subBusy}
                  onClick={async () => {
                    setSubBusy(true);
                    try {
                      const result = await startPathwaySubscriptionCheckout(p.id);
                      if (result.checkoutUrl) window.location.href = result.checkoutUrl;
                      else setMessage(`${p.name} activated (sandbox).`);
                    } catch {
                      setMessage("Checkout could not start.");
                    } finally {
                      setSubBusy(false);
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {subBusy ? "Starting checkout…" : `${p.name} — ${formatMonthlyPrice(p.priceCents)}`}
                </button>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {profile?.role === "legal_partner" ? (
        <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 mb-6 max-w-xl space-y-3">
          <h2 className="text-lg font-display">Legal partner listing</h2>
          <p className="text-xs text-gray-500">
            Flat monthly directory subscription with {formatUsdFromCents(LEGAL_PLANS.legal_solo.referralCommissionBps)} referral commission.
            {legalPlan !== "free" ? ` Current: ${LEGAL_PLANS[legalPlan].name} · ${formatMonthlyPrice(LEGAL_PLANS[legalPlan].priceCents)}` : ""}
          </p>
          <div className="flex flex-col gap-2">
            {listLegalPlans().map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={subBusy || legalPlan === p.id}
                onClick={async () => {
                  setSubBusy(true);
                  try {
                    const result = await startPathwaySubscriptionCheckout(p.id);
                    if (result.checkoutUrl) window.location.href = result.checkoutUrl;
                    else setMessage(`${p.name} activated (sandbox).`);
                  } catch {
                    setMessage("Checkout could not start.");
                  } finally {
                    setSubBusy(false);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {legalPlan === p.id ? `${p.name} active` : `Subscribe ${p.name} — ${formatMonthlyPrice(p.priceCents)}`}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 mb-6 max-w-xl space-y-4">
        <h2 className="text-lg font-display">Dashboard preferences</h2>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Compact navigation labels</span>
          <input
            type="checkbox"
            checked={prefs.compactNav}
            onChange={(e) => savePrefs({ ...prefs, compactNav: e.target.checked })}
            className="rounded"
          />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Show wallet balance hints on overview</span>
          <input
            type="checkbox"
            checked={prefs.showBalanceOnHome}
            onChange={(e) => savePrefs({ ...prefs, showBalanceOnHome: e.target.checked })}
            className="rounded"
          />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Email me matching jobs every 3 days</span>
          <input
            type="checkbox"
            checked={!profile?.job_digest_opt_out}
            onChange={(e) => {
              void updateProfile({ job_digest_opt_out: !e.target.checked });
            }}
            className="rounded"
          />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Email me corridor visa briefs (welcome series + digest block)</span>
          <input
            type="checkbox"
            checked={!profile?.education_opt_out}
            onChange={(e) => {
              void updateProfile({ education_opt_out: !e.target.checked });
            }}
            className="rounded"
          />
        </label>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Default landing tab</label>
          <select
            value={prefs.preferredView}
            onChange={(e) =>
              savePrefs({
                ...prefs,
                preferredView: e.target.value as DashboardPrefs["preferredView"],
              })
            }
            className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          >
            <option value="overview">Overview</option>
            <option value="marketplace">Marketplace</option>
            <option value="pipeline">Pipeline</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => signOut()}
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-red-200 text-red-700 text-sm font-semibold cursor-pointer hover:bg-red-50"
        >
          Sign out
        </button>
      </section>

      <AccountSettings userProfile={profile} />
    </div>
  );
}
