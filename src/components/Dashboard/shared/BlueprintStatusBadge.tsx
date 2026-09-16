import React from "react";
import { blueprintStatusLabel } from "../../../lib/blueprint-submission";

const TONE_CLASSES = {
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  emerald: "bg-emerald-50 text-emerald-800 border-emerald-200",
  red: "bg-red-50 text-red-700 border-red-200",
  gray: "bg-gray-100 text-gray-600 border-gray-200",
} as const;

export function BlueprintStatusBadge({ status }: { status: string | undefined }) {
  const { label, tone } = blueprintStatusLabel(status);
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-bold uppercase tracking-wider ${TONE_CLASSES[tone]}`}>
      {label}
    </span>
  );
}
