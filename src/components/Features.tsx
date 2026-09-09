import React from "react";
import { 
  FileText, 
  Target, 
  Users2, 
  TrendingUp, 
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Compass,
  Award,
  Scale
} from "lucide-react";
import { motion } from "motion/react";
import { navigate } from "../App";
import { EARNER_PAYOUT } from "../config/pricing";

export function Features() {
  const pipelineStages = [
    { num: "01", name: "Corridor Match", desc: "Paired with verified earner" },
    { num: "02", name: "1-on-1 Call", desc: "Strategy & interview prep" },
    { num: "03", name: "Blueprint Unlock", desc: "Proven CV & application" },
    { num: "04", name: "Application", desc: "Direct sponsor HR submission" },
    { num: "05", name: "Interviews", desc: "Technical & panel rounds" },
    { num: "06", name: "Job Offer", desc: "Employment contract" },
    { num: "07", name: "Visa Filing", desc: "Processed by Legal Partner" },
    { num: "08", name: "Relocation", desc: "Visa approved & onboarding" },
  ];

  return (
    <section id="how-it-works" className="py-20 md:py-28 px-4 sm:px-6 lg:px-8 bg-white shrink-0 border-b border-gray-100">
      <div className="max-w-7xl mx-auto">
        
        {/* SECTION 1: THE THREE SIDES */}
        <div className="mb-16 max-w-3xl">
          <h2 className="text-3xl sm:text-5xl font-semibold text-[#0F2934] tracking-tight mb-4 font-display">
            A career mentor marketplace for seekers, earners, and legal partners.
          </h2>
          <p className="text-base sm:text-lg text-gray-500 font-normal leading-relaxed">
            HIDI is peer-to-peer career coaching with receipts: verified insiders sell CV blueprints and
            1-on-1 interview coaching. Licensed immigration lawyers handle official visa filings — earners
            never do.
          </p>
        </div>

        {/* Asymmetric Marketplace Layout (Col-span 7 + Col-span 5) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 mb-20">
          
          {/* Main Panel: Seekers & Earners (Col-span 7) */}
          <div className="lg:col-span-7 bg-gray-50 rounded-2xl border border-gray-200/80 p-8 sm:p-10 flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-gray-200/60 pb-4">
                <span className="text-xs font-semibold text-gray-900 font-display">Career & Peer Marketplace</span>
                <span className="text-xs text-[#107A65] font-semibold">Volume-tiered earner payouts</span>
              </div>

              <div className="grid sm:grid-cols-2 gap-6">
                <div>
                  <div className="w-8 h-8 rounded-lg bg-[#107A65]/10 flex items-center justify-center text-[#107A65] mb-3">
                    <Compass className="w-4 h-4" />
                  </div>
                  <h3 className="font-semibold text-base text-[#0F2934] mb-1.5">For Job Seekers</h3>
                  <p className="text-xs text-gray-500 leading-relaxed font-normal">
                    Access verified CV blueprints and book 1-on-1 interview walkthroughs with mentors who successfully relocated to your target country.
                  </p>
                </div>

                <div>
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 mb-3">
                    <Award className="w-4 h-4" />
                  </div>
                  <h3 className="font-semibold text-base text-[#0F2934] mb-1.5">For Earner Mentors</h3>
                  <p className="text-xs text-gray-500 leading-relaxed font-normal">
                    Monetize your relocation experience. Keep {EARNER_PAYOUT.tier1Bps / 100}% of your first {EARNER_PAYOUT.tier1Through} transactions each month, then {EARNER_PAYOUT.tier2Bps / 100}% / {EARNER_PAYOUT.tier3Bps / 100}% as volume grows.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-8 mt-8 border-t border-gray-200/60 flex items-center justify-between">
              <div className="flex items-center gap-4 text-xs font-semibold">
                <a
                  href="/blueprints"
                  id="feature-link-blueprints"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/blueprints");
                  }}
                  className="text-[#107A65] hover:underline inline-flex items-center gap-1"
                >
                  Browse blueprints <ArrowRight className="w-3.5 h-3.5" />
                </a>
                <button
                  id="feature-btn-seeker"
                  onClick={() => navigate("/waitlist?role=seeker")}
                  className="text-[#107A65] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  Join as Seeker <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  id="feature-btn-earner"
                  onClick={() => navigate("/waitlist?role=earner")}
                  className="text-gray-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  Apply as Earner <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Secondary Panel: Legal Partners (Col-span 5) */}
          <div className="lg:col-span-5 bg-[#0F2934] text-white rounded-2xl p-8 sm:p-10 flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <span className="text-xs font-semibold text-emerald-400 font-display">Bar Registered Network</span>
                <span className="text-[11px] text-gray-300 font-mono">Bar Compliant</span>
              </div>

              <div>
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-amber-400 mb-3">
                  <Scale className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-lg text-white mb-2">For Legal Partners</h3>
                <p className="text-xs text-gray-300 leading-relaxed font-normal">
                  Licensed immigration attorneys access corporate candidate referrals when official visa filings, appeals, or sponsor contracts begin.
                </p>
              </div>

              <div className="space-y-2 pt-2 text-xs text-gray-300 border-t border-white/10">
                <p className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>SRA, LSO & RAK registered firms</span>
                </p>
                <p className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Flat subscription (0% referral commissions)</span>
                </p>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-white/10">
              <button
                id="feature-btn-lawyer"
                onClick={() => navigate("/for-lawyers")}
                className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                Join Legal Directory <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

        </div>

        {/* SECTION 2: THE 8-STAGE SEEKER PIPELINE */}
        <div className="bg-[#0F2934] text-white rounded-2xl p-8 sm:p-12 relative overflow-hidden">
          <div className="relative z-10 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display text-white">
                The 8-Stage Seeker Pipeline
              </h3>
              <p className="text-xs sm:text-sm text-gray-300 font-normal leading-relaxed">
                A transparent progression lifecycle from initial corridor matching to final visa approval.
              </p>
            </div>

            {/* 8-Stage Pipeline Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {pipelineStages.map((stage, idx) => (
                <div 
                  key={idx}
                  className="bg-white/5 border border-white/10 p-3.5 rounded-xl"
                >
                  <div className="text-[11px] font-mono text-emerald-400 font-bold mb-1">{stage.num}</div>
                  <h4 className="font-semibold text-xs sm:text-sm text-white mb-1">{stage.name}</h4>
                  <p className="text-[11px] text-gray-400 font-normal leading-normal">{stage.desc}</p>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <button
                id="pipeline-cta-btn"
                onClick={() => navigate("/waitlist?role=seeker")}
                className="inline-flex items-center gap-2 bg-[#107A65] hover:bg-[#0c5d4d] text-white px-5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-xs"
              >
                Start Candidate Pipeline
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
