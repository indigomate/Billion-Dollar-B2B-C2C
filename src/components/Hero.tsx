import { ArrowRight, CheckCircle2, ShieldCheck, Scale, Compass, Award } from "lucide-react";
import React, { useState } from "react";
import { motion } from "motion/react";
import { navigate } from "../App";
import BlurText from "./ui/BlurText";
import DotField from "./ui/DotField";
import { useAuth } from "../hooks/useAuth";
import { CountryFlag } from "./ui/CountryFlag";
import { HidiLogo } from "./ui/HidiLogo";
import { EARNER_PAYOUT } from "../config/pricing";

export function Hero() {
  const { user, profile } = useAuth();
  const [email, setEmail] = useState("");

  const hasCompletedOnboarding = user && profile && profile.isFirstTimeOnboarding === false;
  const dashboardLink = hasCompletedOnboarding ? '/dashboard' : '/onboarding';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email) {
      navigate(`/waitlist?email=${encodeURIComponent(email)}`);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15,
        delayChildren: 0.3,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] as const } },
  };

  return (
    <section className="pt-24 pb-16 lg:pt-32 lg:pb-24 bg-gradient-to-b from-[#F7F8F8] via-white to-white overflow-hidden shrink-0 relative min-h-[100dvh] flex items-center border-b border-gray-100">
      {/* Editorial subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:40px_40px]" />

      {/* Background ambient shapes */}
      <div className="absolute top-0 right-0 -translate-y-1/4 translate-x-1/4 w-[800px] h-[800px] rounded-full bg-gradient-to-tr from-[#107A65]/12 to-[#0F2934]/8 opacity-50 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 translate-y-1/4 -translate-x-1/4 w-[600px] h-[600px] rounded-full bg-gradient-to-tr from-[#0F2934]/6 to-transparent opacity-40 blur-3xl pointer-events-none" />

      <div className="absolute inset-0 z-0 pointer-events-none opacity-20 sm:opacity-40">
        <DotField
          dotRadius={1.5}
          dotSpacing={14}
          bulgeStrength={67}
          glowRadius={160}
          sparkle={false}
          waveAmplitude={0}
          gradientFrom="rgba(16, 122, 101, 0.35)"
          gradientTo="rgba(16, 122, 101, 0.15)"
          glowColor="#10b981"
        />
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full text-center">
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="w-full flex flex-col items-center text-center"
        >
          <motion.div variants={itemVariants} className="mb-5 sm:mb-6">
            <HidiLogo size="lg" />
          </motion.div>

          <motion.div
             variants={itemVariants}
             className="mb-6 inline-flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 bg-white/90 px-3 sm:px-3.5 py-2 rounded-2xl border border-gray-200/80 text-xs text-gray-600 font-medium max-w-full shadow-sm"
          >
            <span className="w-2 h-2 rounded-full bg-[#107A65] shrink-0" />
            <span className="shrink-0">Corridors active</span>
            <span className="hidden sm:inline text-gray-300">·</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-gray-900">
              <CountryFlag isoOrName="gb" title="United Kingdom" size="xs" />
              UK
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-gray-900">
              <CountryFlag isoOrName="ca" title="Canada" size="xs" />
              Canada
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-gray-900">
              <CountryFlag isoOrName="de" title="Germany" size="xs" />
              Germany
            </span>
            <span className="text-gray-400 font-medium">+9 more</span>
          </motion.div>

          <div className="mb-6">
            <h1 className="sr-only">
              HIDI — career mentor marketplace for verified CV blueprints and 1-on-1 interview coaching
            </h1>
            <BlurText
              text="Land your job abroad. Secure your visa with confidence."
              delay={50}
              animateBy="words"
              direction="top"
              className="text-[2rem] sm:text-5xl lg:text-[64px] leading-[1.1] font-semibold text-[var(--hidi-slate)] tracking-[-0.03em] font-display text-center"
            />
          </div>

          <BlurText
            text="Connect with working professionals who have successfully relocated to unlock proven CV blueprints — paired with licensed immigration lawyers for official visa representation."
            delay={20}
            animateBy="words"
            direction="bottom" 
            className="text-base sm:text-lg lg:text-xl text-gray-500 mb-8 max-w-2xl leading-relaxed font-normal tracking-tight text-center"
          />

          {/* Clean boundary statement */}
          <motion.div 
            variants={itemVariants}
            className="w-full max-w-2xl mb-8 pb-4 border-b border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500 text-center sm:text-left"
          >
            <p>
              <strong className="text-gray-900 font-semibold">Strict operational boundary:</strong> Earners share personal career experience. Licensed Legal Partners handle official visa filings.
            </p>
            <button 
              id="hero-lawyer-link"
              onClick={() => navigate('/for-lawyers')} 
              className="text-[#107A65] hover:underline font-bold text-xs shrink-0 cursor-pointer"
            >
              For Lawyers →
            </button>
          </motion.div>

          <motion.div 
            variants={itemVariants}
            className="w-full max-w-2xl grid sm:grid-cols-2 gap-4 mt-2"
          >
            {/* Find/Seeker Pathway Choice */}
            <div 
              id="hero-seeker-cta-btn"
              onClick={() => {
                if (user) {
                  navigate(dashboardLink);
                } else {
                  navigate("/waitlist?role=seeker");
                }
              }}
              className="group bg-white border border-gray-200 hover:border-gray-900 p-6 rounded-2xl text-left cursor-pointer transition-all hover:shadow-lg flex flex-col justify-between hover:-translate-y-1 duration-300"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-gray-900/5 flex items-center justify-center text-gray-900 mb-4 group-hover:scale-105 transition-transform duration-300">
                  <svg className="w-5 h-5 text-gray-900" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>
                <h3 className="text-base font-semibold text-gray-900 font-display">
                  {user ? "Enter Seeker Platform" : "Join Seeker Waitlist"}
                </h3>
                <p className="text-xs text-gray-500 font-normal mt-1 mb-4 leading-relaxed">
                  {user ? "Access your personal workspace dashboard with verified pathways and insights." : "Get priority access to verified CV blueprints and 1-on-1 insider screening sessions."}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-gray-900 group-hover:translate-x-1 transition-transform duration-300">
                {user ? "Go to Workspace" : "Join Seeker List"} <ArrowRight className="w-3.5 h-3.5 text-[#107A65]" />
              </div>
            </div>

            {/* Share/Earner Pathway Choice */}
            <div 
              id="hero-earner-cta-btn"
              onClick={() => {
                if (user) {
                  navigate(dashboardLink);
                } else {
                  navigate("/waitlist?role=earner");
                }
              }}
              className="group bg-white border border-gray-200 hover:border-[#107A65] p-6 rounded-2xl text-left cursor-pointer transition-all hover:shadow-md flex flex-col justify-between hover:-translate-y-0.5 duration-300"
            >
              <div>
                <div className="w-9 h-9 rounded-xl bg-[#107A65]/10 flex items-center justify-center text-[#107A65] mb-4 group-hover:scale-105 transition-transform duration-300">
                  <svg className="w-4 h-4 text-[#107A65]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                </div>
                <h3 className="text-base font-semibold text-gray-900 font-display">
                  {user ? "Enter Earner Workspace" : "Join Earner Waitlist"}
                </h3>
                <p className="text-xs text-gray-500 font-normal mt-1 mb-4 leading-relaxed">
                  {user ? "Manage your contributor badge, review application blueprints, and process referrals." : `Monetize your career success — keep ${EARNER_PAYOUT.tier1Bps / 100}% of your first ${EARNER_PAYOUT.tier1Through} transactions each month.`}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#107A65] group-hover:translate-x-1 transition-transform duration-300">
                {user ? "Go to Dashboard" : "Join Earner List"} <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          </motion.div>
          
          <motion.div 
            variants={itemVariants}
            className="mt-8 flex items-center justify-center gap-4 text-xs text-gray-500 font-medium"
          >
            <div className="flex -space-x-2.5">
              {[1,2,3,4].map((i) => (
                <img key={i} src={`https://i.pravatar.cc/100?img=${i+10}`} alt="avatar" className="w-8 h-8 rounded-full border-2 border-white shadow-xs relative" style={{ zIndex: 5 - i }} />
              ))}
            </div>
            <p>Verified career corridor network across UK, Canada & Germany</p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
