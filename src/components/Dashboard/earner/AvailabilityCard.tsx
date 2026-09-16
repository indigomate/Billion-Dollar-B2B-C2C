import React, { useEffect, useState } from "react";
import { CalendarCheck, Loader2 } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import { updateConsultationAvailability } from "../../../lib/db-service";

/**
 * The earner's Insider Session storefront in one card: are they bookable,
 * what does it cost, and where does the seeker pick a time.
 */
export function AvailabilityCard() {
  const { profile, refreshProfile } = useAuth();
  const [accepting, setAccepting] = useState(true);
  const [rate, setRate] = useState("");
  const [link, setLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAccepting(profile?.accepting_bookings !== false);
    setRate(profile?.consultation_rate_cents != null ? String(profile.consultation_rate_cents / 100) : "");
    setLink(String(profile?.scheduling_url || ""));
  }, [profile?.accepting_bookings, profile?.consultation_rate_cents, profile?.scheduling_url]);

  const dirty =
    accepting !== (profile?.accepting_bookings !== false) ||
    rate !== (profile?.consultation_rate_cents != null ? String(profile.consultation_rate_cents / 100) : "") ||
    link !== String(profile?.scheduling_url || "");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const dollars = rate.trim() ? Number(rate) : null;
      if (dollars !== null && (!Number.isFinite(dollars) || dollars < 0)) {
        throw new Error("Rate must be a positive number or blank for free sessions.");
      }
      const trimmedLink = link.trim();
      if (trimmedLink && !/^https?:\/\//i.test(trimmedLink)) {
        throw new Error("Scheduling link must start with https://");
      }
      await updateConsultationAvailability({
        accepting_bookings: accepting,
        consultation_rate_cents: dollars && dollars > 0 ? Math.round(dollars * 100) : null,
        scheduling_url: trimmedLink || null,
      });
      await refreshProfile();
      setSaved(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save availability");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async () => {
    const next = !accepting;
    setAccepting(next);
    setError(null);
    try {
      await updateConsultationAvailability({ accepting_bookings: next });
      await refreshProfile();
    } catch (err: unknown) {
      setAccepting(!next);
      setError(err instanceof Error ? err.message : "Could not update availability");
    }
  };

  return (
    <section className="mb-6 bg-white border border-[var(--hidi-border)] rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-teal-50 text-[var(--hidi-teal)] flex items-center justify-center shrink-0">
            <CalendarCheck className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[var(--hidi-slate)]">Insider Session availability</h2>
            <p className="text-xs text-gray-600 mt-0.5 leading-relaxed max-w-lg">
              Seekers see this on the Mentors tab. Paid sessions are held in escrow and released when you complete the
              engagement.
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={accepting}
          onClick={() => void toggle()}
          className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer border ${
            accepting
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-gray-100 border-gray-200 text-gray-600"
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${accepting ? "bg-emerald-500" : "bg-gray-400"}`} />
          {accepting ? "Taking bookings" : "Paused"}
        </button>
      </div>

      <form onSubmit={save} className="mt-4 grid grid-cols-1 sm:grid-cols-[160px_1fr_auto] gap-3 items-end">
        <label className="block">
          <span className="text-[11px] font-semibold text-gray-500">Rate per session (USD)</span>
          <input
            type="number"
            min="0"
            step="1"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            placeholder="Free"
            className="mt-1 w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-gray-500">Scheduling link (Calendly, Cal.com, Google)</span>
          <input
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://calendly.com/you/30min"
            className="mt-1 w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
          />
        </label>
        <button
          type="submit"
          disabled={saving || !dirty}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-40 cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          Save
        </button>
      </form>
      {error ? <p className="mt-2 text-xs text-rose-700">{error}</p> : null}
      {saved && !dirty ? <p className="mt-2 text-xs text-emerald-700">Saved. Seekers see the new terms immediately.</p> : null}
      {!link.trim() ? (
        <p className="mt-2 text-xs text-amber-800">
          Without a scheduling link, seekers who book will wait for you to message them a time.
        </p>
      ) : null}
    </section>
  );
}
