import React from "react";
import { 
  FileText, 
  BellRing, 
  Video, 
  Target, 
  Users2, 
  TrendingUp, 
  ArrowRight,
  ShieldCheck,
  CheckCircle2
} from "lucide-react";
import { motion } from "motion/react";
import { navigate } from "../App";

export function Features() {
  const specs = [
    {
      icon: <FileText className="w-5 h-5 text-[#107A65]" />,
      title: "Verified Blueprints",
      desc: "Clone authentic, successful resume modifications, timeline strategies, and cover letter formulas proven to secure offers.",
      badge: "DATASET"
    },
    {
      icon: <BellRing className="w-5 h-5 text-indigo-600" />,
      title: "Intake Monitoring",
      desc: "Access a daily filtered index of active corporate and university global recruitment intakes, direct to your inbox.",
      badge: "REAL-TIME"
    },
    {
      icon: <Video className="w-5 h-5 text-amber-600" />,
      title: "Direct Screening",
      desc: "Schedule mock video run-throughs and storytelling reviews directly with the active professionals who hold your target jobs.",
      badge: "MOCK SESSIONS"
    }
  ];

  const processSteps = [
    {
      num: "01",
      title: "State Your Target",
      desc: "Specify your dream company, exact role title, and relocation constraints or visa sponsorships required.",
      icon: <Target className="w-4 h-4 text-gray-700" />
    },
    {
      num: "02",
      title: "Match with Insiders",
      desc: "Our high-precision matching engine pairs you with a working professional who ran that exact pathway.",
      icon: <Users2 className="w-4 h-4 text-[#107A65]" />
    },
    {
      num: "03",
      title: "Optimize & Simulate",
      desc: "Unlock their vetted document structures and book an active video screen to refine your narrative before HR interviews.",
      icon: <TrendingUp className="w-4 h-4 text-indigo-600" />
    }
  ];

  return (
    <section id="how-it-works" className="py-20 md:py-28 px-4 sm:px-6 lg:px-8 bg-white shrink-0 border-b border-gray-100">
      <div className="max-w-7xl mx-auto">
        
        {/* SECTION 1: CORE CAPABILITIES */}
        <div className="text-center mb-16 max-w-3xl mx-auto">
          <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#107A65] mb-3 block">
            Capabilities
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F2934] tracking-tight mb-4 font-display">
            A platform built for high-trust global job placements.
          </h2>
          <p className="text-sm sm:text-base text-gray-500 font-medium leading-relaxed">
            HIDI removes the guesswork from executive hiring. We combine verified data structures with direct, human-to-human interview coaching.
          </p>
        </div>

        {/* Specs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 mb-24">
          {specs.map((spec, idx) => (
            <div 
              key={idx}
              className="bg-gray-50 p-6 sm:p-8 rounded-2xl border border-gray-100/80 hover:bg-white hover:border-gray-200 hover:shadow-xl hover:shadow-gray-200/20 transition-all duration-300 group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    idx === 0 ? "bg-[#107A65]/10" :
                    idx === 1 ? "bg-indigo-50" :
                    "bg-amber-50"
                  }`}>
                    {spec.icon}
                  </div>
                  <span className="text-[8px] font-mono font-bold uppercase tracking-wider text-gray-400 bg-white border border-gray-200/60 px-2 py-0.5 rounded-md">
                    {spec.badge}
                  </span>
                </div>
                <h3 className="font-bold text-base text-[#0F2934] mb-2">{spec.title}</h3>
                <p className="text-xs sm:text-sm text-gray-500 leading-relaxed font-medium">
                  {spec.desc}
                </p>
              </div>
              
              <div className="pt-6 mt-6 border-t border-gray-200/50 flex items-center justify-between text-xs text-gray-400 font-semibold">
                <span className="flex items-center gap-1.5 text-[11px]">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  GDPR Redacted
                </span>
                <span className="text-[10px] text-[#107A65] font-bold group-hover:translate-x-0.5 transition-transform">
                  100% Secure
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* SECTION 2: THE PROCESS FLOW */}
        <div className="bg-[#0F2934] text-white rounded-[2.5rem] p-8 sm:p-12 lg:p-16 relative overflow-hidden">
          {/* Accent decoration */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />

          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center relative z-10">
            {/* Column 1: Header Context */}
            <div className="lg:col-span-4 space-y-4 text-center lg:text-left">
              <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1 rounded-full text-[9px] font-bold text-emerald-400 uppercase tracking-wider">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Vetting Framework
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display text-white">
                The 3-Step Success Loop.
              </h3>
              <p className="text-xs sm:text-sm text-gray-300 font-medium leading-relaxed">
                A streamlined, highly structured sprint to align your application with insider standards and bypass generic HR filters.
              </p>
              
              <div className="pt-4 hidden lg:block">
                <button
                  onClick={() => navigate("/waitlist?role=seeker")}
                  className="inline-flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-500/15"
                >
                  Join Seeker Waitlist
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Column 2: Process Steps Grid */}
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-5">
              {processSteps.map((step, idx) => (
                <div 
                  key={idx}
                  className="bg-white/5 border border-white/10 p-6 rounded-2xl hover:bg-white/[0.08] hover:border-white/20 transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex justify-between items-center mb-6">
                      <span className="text-2xl font-extrabold text-white/30 font-display">
                        {step.num}
                      </span>
                      <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                        {step.icon}
                      </div>
                    </div>
                    <h4 className="font-bold text-sm text-white mb-2">{step.title}</h4>
                    <p className="text-xs text-gray-300 font-medium leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Mobile View CTA */}
            <div className="lg:hidden text-center mt-4 w-full">
              <button
                onClick={() => navigate("/waitlist?role=seeker")}
                className="w-full inline-flex items-center justify-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 py-3 rounded-xl text-xs font-bold transition-all"
              >
                Join Seeker Waitlist
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

          </div>
        </div>

      </div>
    </section>
  );
}
