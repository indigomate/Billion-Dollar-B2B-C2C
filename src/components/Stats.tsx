import { motion } from "motion/react";
import { EARNER_PAYOUT } from "../config/pricing";

export function Stats() {
  return (
    <section className="py-16 md:py-20 px-4 sm:px-6 lg:px-8 bg-white border-b border-gray-100 shrink-0">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 text-left">
          
          <div className="space-y-2">
            <p className="text-4xl sm:text-5xl font-semibold text-[#0F2934] font-display">{EARNER_PAYOUT.tier1Bps / 100}%</p>
            <h3 className="text-sm font-semibold text-gray-900">Starting earner share</h3>
            <p className="text-xs text-gray-500 font-normal leading-relaxed">
              Mentors keep {EARNER_PAYOUT.tier1Bps / 100}% of their first {EARNER_PAYOUT.tier1Through} transactions each month, then {EARNER_PAYOUT.tier2Bps / 100}% / {EARNER_PAYOUT.tier3Bps / 100}% as volume grows.
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-4xl sm:text-5xl font-semibold text-[#0F2934] font-display">40+</p>
            <h3 className="text-sm font-semibold text-gray-900">Active Migration Corridors</h3>
            <p className="text-xs text-gray-500 font-normal leading-relaxed">
              Monitoring verified employer sponsor lists across UK, Canada, Germany, US, Australia, Gulf, and EU destinations.
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-4xl sm:text-5xl font-semibold text-[#107A65] font-display">100%</p>
            <h3 className="text-sm font-semibold text-gray-900">Bar Ethics & Escrow Compliance</h3>
            <p className="text-xs text-gray-500 font-normal leading-relaxed">
              Escrow protected candidate milestones and flat-fee legal partner memberships with zero referral fee splitting.
            </p>
          </div>

        </div>
      </div>
    </section>
  );
}
