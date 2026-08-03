import React, { useEffect, useState } from "react";
import { useAuth } from "../../../hooks/useAuth";
import { PageHeader } from "../shell/ui";

export function LawyerCompliance() {
  const { profile, updateProfile } = useAuth();
  const od = (profile?.onboardingData || {}) as Record<string, unknown>;
  const [acked, setAcked] = useState(Boolean(od.ethics_acknowledged));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setAcked(Boolean(od.ethics_acknowledged));
  }, [od.ethics_acknowledged]);

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await updateProfile({
        onboardingData: {
          ...od,
          ethics_acknowledged: acked,
          ethics_acknowledged_at: new Date().toISOString(),
        },
      });
      setMessage("Compliance acknowledgment saved.");
    } catch {
      setMessage("Could not save acknowledgment.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Bar ethics & terms"
        description="Confirm your firm’s compliance posture on the HIDI partner network."
      />

      <div className="bg-white border border-[var(--hidi-border)] rounded-2xl p-6 space-y-4 max-w-2xl">
        <h2 className="text-xl font-display">Partner obligations</h2>
        <ul className="list-disc pl-5 text-sm text-gray-700 space-y-2 leading-relaxed">
          <li>Only licensed practitioners in the stated jurisdiction provide immigration advice.</li>
          <li>Referral relationships with HIDI earners carry 0% commission on legal fees.</li>
          <li>Client conflicts, confidentiality, and advertising rules of your bar still apply.</li>
          <li>HIDI does not substitute for a formal engagement letter with the seeker.</li>
        </ul>

        <label className="flex items-start gap-3 pt-2 cursor-pointer">
          <input
            type="checkbox"
            checked={acked}
            onChange={(e) => setAcked(e.target.checked)}
            className="mt-1 accent-[var(--hidi-teal)]"
          />
          <span className="text-sm text-gray-800">
            I confirm our firm acknowledges these ethics and referral terms.
          </span>
        </label>

        {message ? <p className="text-sm text-[var(--hidi-teal)] font-medium">{message}</p> : null}

        <button
          type="button"
          onClick={save}
          disabled={saving || !acked}
          className="px-4 py-2.5 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
        >
          {saving ? "Saving…" : "Save acknowledgment"}
        </button>
      </div>
    </div>
  );
}
