import React, { useState } from "react";
import { Star, X } from "lucide-react";
import { submitEngagementReview } from "../../../lib/db-service";

export function EngagementReviewModal({
  engagementId,
  earnerName,
  open,
  onClose,
  onSubmitted,
}: {
  engagementId: string;
  earnerName?: string | null;
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [stars, setStars] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stars < 1) {
      setError("Please select a star rating.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitEngagementReview(engagementId, stars, feedback.trim() || undefined);
      onSubmitted();
      onClose();
      setStars(0);
      setFeedback("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit review");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white rounded-2xl border border-[var(--hidi-border)] w-full max-w-md p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-display">Rate your consultation</h2>
            <p className="text-xs text-gray-500 mt-1">
              How was your session with {earnerName || "your earner"}?
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setStars(n)}
                className="p-1 cursor-pointer"
                aria-label={`${n} stars`}
              >
                <Star
                  className={`w-7 h-7 ${
                    n <= stars ? "fill-amber-400 text-amber-400" : "text-gray-300"
                  }`}
                />
              </button>
            ))}
          </div>
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Optional feedback for the earner"
            rows={3}
            className="w-full px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm resize-y"
          />
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <button
            type="submit"
            disabled={submitting}
            className="w-full px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Submitting…" : "Submit review"}
          </button>
        </form>
      </div>
    </div>
  );
}
