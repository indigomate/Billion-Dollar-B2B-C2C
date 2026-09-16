import React from "react";
import { CreditCard, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import {
  LEGAL_PLANS,
  SEEKER_PLANS,
  formatMonthlyPrice,
} from "../../../config/pricing";
import { resolveLegalPlan, resolveSeekerPlan } from "../../../lib/subscription-plan";
import { useAuth } from "../../../hooks/useAuth";
import type { DashboardRole } from "./DashboardNav";

export function PlanChip({ role }: { role: DashboardRole }) {
  const { profile } = useAuth();

  if (role === "earner") {
    return (
      <Link
        to="/dashboard/payouts"
        className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
      >
        <Wallet className="w-3.5 h-3.5" />
        Payouts
      </Link>
    );
  }

  if (role === "legal_partner") {
    const planId = resolveLegalPlan(profile);
    const label =
      planId === "free" ? "No listing plan" : `${LEGAL_PLANS[planId].name} · ${formatMonthlyPrice(LEGAL_PLANS[planId].priceCents)}`;
    return (
      <Link
        to="/dashboard/settings"
        className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15 max-w-[220px]"
      >
        <CreditCard className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </Link>
    );
  }

  const planId = resolveSeekerPlan(profile);
  const plan = SEEKER_PLANS[planId];
  const price = plan.priceCents === 0 ? "Free" : formatMonthlyPrice(plan.priceCents);

  return (
    <Link
      to="/dashboard/wallet"
      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
      title="Plan, tokens, and unlocks"
    >
      <CreditCard className="w-3.5 h-3.5" />
      <span className="truncate sm:hidden">{plan.name}</span>
      <span className="hidden sm:inline truncate">
        {plan.name}
        {plan.priceCents > 0 ? <span className="text-white/70"> · {price}</span> : null}
      </span>
    </Link>
  );
}
