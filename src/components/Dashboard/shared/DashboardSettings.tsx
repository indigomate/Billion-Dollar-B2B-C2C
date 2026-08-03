import React, { useEffect, useState } from "react";
import { useAuth } from "../../../hooks/useAuth";
import { AccountSettings } from "../AccountSettings";
import { PageHeader } from "../shell/ui";
import { ORIGIN_COUNTRIES, DESTINATION_COUNTRIES } from "../../../data/countries";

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
  const [origin, setOrigin] = useState(String(od.origin_country || ""));
  const [destination, setDestination] = useState(String(od.destination_country || ""));
  const [targetRole, setTargetRole] = useState(String(od.target_role || ""));
  const [bio, setBio] = useState(String(od.bio || ""));
  const [prefs, setPrefs] = useState<DashboardPrefs>(DEFAULT_PREFS);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setPrefs(loadPrefs());
  }, []);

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
      await updateProfile({
        fullName: fullName.trim() || profile?.fullName,
        current_company: company.trim() || undefined,
        onboardingData: {
          ...od,
          origin_country: origin || od.origin_country,
          destination_country: destination || od.destination_country,
          target_role: targetRole.trim() || od.target_role,
          bio: bio.trim() || od.bio,
        },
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
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Short bio (shown on consultations)"
          rows={3}
          className="w-full px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm resize-y"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
          >
            <option value="">Origin country</option>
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
            <option value="">Destination country</option>
            {DESTINATION_COUNTRIES.map((c) => (
              <option key={c.iso} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {message ? <p className="text-sm text-[var(--hidi-teal)] font-medium">{message}</p> : null}
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
        >
          {saving ? "Saving…" : "Save profile"}
        </button>
      </form>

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
          <span>Product update emails (preference)</span>
          <input
            type="checkbox"
            checked={prefs.emailProductUpdates}
            onChange={(e) => savePrefs({ ...prefs, emailProductUpdates: e.target.checked })}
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
