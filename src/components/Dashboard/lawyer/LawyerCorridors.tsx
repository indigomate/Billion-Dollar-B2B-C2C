import React, { useEffect, useMemo, useState } from "react";
import { CORRIDORS } from "../../../data/corridors";
import { useAuth } from "../../../hooks/useAuth";
import { PageHeader } from "../shell/ui";
import { CountryFlag } from "../../ui/CountryFlag";

export function LawyerCorridors() {
  const { profile, updateProfile } = useAuth();
  const od = (profile?.onboardingData || {}) as Record<string, unknown>;
  const initialActive = useMemo(() => {
    const stored = od.active_corridors;
    if (Array.isArray(stored) && stored.length > 0) return new Set(stored as string[]);
    return new Set(CORRIDORS.map((c) => c.id));
  }, [od.active_corridors]);

  const [active, setActive] = useState<Set<string>>(initialActive);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setActive(initialActive);
  }, [initialActive]);

  const toggle = (id: string) => {
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await updateProfile({
        onboardingData: {
          ...od,
          active_corridors: Array.from(active),
        },
      });
      setMessage("Active corridors saved.");
    } catch {
      setMessage("Could not save corridors.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Active corridors"
        description="Toggle which relocation corridors your firm covers — the same paths seekers and earners run."
        actions={
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        }
      />

      {message ? <p className="mb-4 text-sm text-[var(--hidi-teal)] font-medium">{message}</p> : null}

      <ul className="space-y-3">
        {CORRIDORS.map((c) => (
          <li
            key={c.id}
            className="bg-white border border-[var(--hidi-border)] rounded-2xl p-5 flex items-start gap-4"
          >
            <input
              type="checkbox"
              checked={active.has(c.id)}
              onChange={() => toggle(c.id)}
              className="mt-1 accent-[var(--hidi-teal)] w-4 h-4"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold flex flex-wrap items-center gap-2">
                <CountryFlag isoOrName={c.originIso || c.origin} title={c.origin} size="sm" />
                <span>{c.origin}</span>
                <span className="text-gray-400">→</span>
                <CountryFlag isoOrName={c.destinationIso || c.destination} title={c.destination} size="sm" />
                <span>{c.destination}</span>
              </p>
              <p className="text-xs text-gray-500 mt-1">{c.visaRoute}</p>
              <p className="text-sm text-gray-600 mt-2 leading-relaxed">{c.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
