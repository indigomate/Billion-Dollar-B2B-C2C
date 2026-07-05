import { ArrowRight, MapPin, CheckCircle2 } from "lucide-react";
import React, { useState } from "react";
import { motion } from "motion/react";
import { navigate } from "../App";
import BlurText from "./ui/BlurText";
import DotField from "./ui/DotField";
import ScrambledText from "./ui/ScrambledText";
import { useAuth } from "../hooks/useAuth";

export function Hero() {
  const { user, profile } = useAuth();
  const [email, setEmail] = useState("");
  const [activeTab, setActiveTab] = useState(0);

  const hasCompletedOnboarding = user && profile && profile.isFirstTimeOnboarding === false;
  const dashboardLink = hasCompletedOnboarding ? '/dashboard' : '/onboarding';

  const journeys = [
    {
      name: "Sarah J.",
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=256&auto=format&fit=crop",
      role: "Senior Chartered Accountant @ Deloitte",
      pathway: "Certified UK Tier-2 Skilled Worker Path",
      origin: "India",
      destination: "United Kingdom",
      quote: "Optimized my financial auditing CV blueprints to trace the exact UK Tier-2 transitional skills pathway perfectly.",
      materials: ["Anonymized Finance CV Blueprint (Verified PDF)", "UK ACA/ACCA Conversion Guidelines", "London Finance Partner Referral Code List"],
      matchRate: "98% Success Rating",
      downloads: "1,240+",
      dateAdded: "Updated 2 days ago"
    },
    {
      name: "Marcus K.",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=256&auto=format&fit=crop",
      role: "Global Logistics Director @ DHL",
      pathway: "Ireland Critical Skills Employment Permit",
      origin: "South Africa",
      destination: "Dublin, Ireland",
      quote: "Aligned my operations and supply chain management credentials with Ireland’s critical skills list, bypassing bureaucratic backlogs.",
      materials: ["Operations Case Study Revision Outlines", "Logistics Executive Cover Letter Layout", "Supply Chain Sponsor Job Offer Template"],
      matchRate: "96% Success Rating",
      downloads: "840+",
      dateAdded: "Updated 1 week ago"
    },
    {
      name: "Elena R.",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop",
      role: "Senior Corporate Attorney @ Clifford Chance",
      pathway: "US O-1A Extraordinary Ability Path",
      origin: "Brazil",
      destination: "New York, USA",
      quote: "Structured my legal scholarship recommendations and international case summaries precisely according to professional credential parameters.",
      materials: ["Legal Portfolio Case-Study Guide", "Bar Reciprocity Endorsement Layout", "Firm Visa Sponsor Interview Responses"],
      matchRate: "94% Success Rating",
      downloads: "614+",
      dateAdded: "Updated 3 days ago"
    }
  ];

  const currentJourney = journeys[activeTab];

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
    <section className="pt-24 pb-16 lg:pt-32 lg:pb-24 bg-white overflow-hidden shrink-0 relative min-h-screen flex items-center border-b border-gray-100">
      {/* Editorial subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:40px_40px]" />

      {/* Background ambient shapes */}
      <div className="absolute top-0 right-0 -translate-y-1/4 translate-x-1/4 w-[800px] h-[800px] rounded-full bg-gradient-to-tr from-[#1ABC9C]/8 to-[#046A55]/8 opacity-40 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 translate-y-1/4 -translate-x-1/4 w-[600px] h-[600px] rounded-full bg-gradient-to-tr from-[#0B2530]/5 to-transparent opacity-40 blur-3xl pointer-events-none" />

      {/* Interactive DotField background */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-40">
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

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
        <div className="grid lg:grid-cols-12 gap-12 lg:gap-20 items-center">
          
          {/* Left Column */}
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-7 w-full max-w-3xl mx-auto text-center lg:text-left flex flex-col items-center lg:items-start"
          >
            <motion.div
               variants={itemVariants}
               className="mb-10 inline-flex items-center gap-3 bg-white px-4 py-2 rounded-xl border border-gray-100 shadow-sm"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_10px_rgba(16,122,101,0.5)]"></span>
              <ScrambledText 
                className="text-gray-900 font-bold text-[10px] uppercase tracking-[0.2em]"
                radius={50}
                speed={0.6}
              >
                Global Placement Sync Live
              </ScrambledText>
            </motion.div>

            <div className="mb-6">
              <BlurText
                text="Stop guessing how to *get hired.* Copy the *people who already did it.*"
                delay={80}
                animateBy="words"
                direction="top"
                className="text-4xl sm:text-6xl lg:text-[76px] leading-[1.05] font-extrabold text-gray-900 tracking-[-0.04em] font-display text-center lg:text-left"
              />
            </div>

            <BlurText
              text="Get daily global intake alerts, verified CV blueprints, and 1-on-1 video screening from insiders who hold your target job."
              delay={30}
              animateBy="words"
              direction="bottom" 
              className="text-lg sm:text-xl lg:text-xl text-gray-400 mb-10 max-w-2xl leading-relaxed font-medium tracking-tight text-center lg:text-left"
            />

            <motion.div 
              variants={itemVariants}
              className="w-full grid sm:grid-cols-2 gap-4 mt-2"
            >
              {/* Find/Seeker Pathway Choice */}
              <div 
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
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    {user ? "Enter Seeker Platform" : "Join Seeker Waitlist"}
                  </h3>
                  <p className="text-xs text-gray-500 font-semibold mt-2 mb-4 leading-relaxed">
                    {user ? "Access your personal workspace dashboard with verified pathways and insights." : "Get priority access to verified CV blueprints and 1-on-1 insider screening sessions."}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-sm font-semibold text-gray-900 group-hover:translate-x-1 transition-transform duration-300">
                  {user ? "Go to Workspace" : "Join Seeker List"} <ArrowRight className="w-4 h-4" />
                </div>
              </div>

              {/* Share/Earner Pathway Choice */}
              <div 
                onClick={() => {
                  if (user) {
                    navigate(dashboardLink);
                  } else {
                    navigate("/waitlist?role=earner");
                  }
                }}
                className="group bg-white border border-gray-200 hover:border-[#107A65] p-6 rounded-2xl text-left cursor-pointer transition-all hover:shadow-lg flex flex-col justify-between hover:-translate-y-1 duration-300"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#107A65]/10 flex items-center justify-center text-[#107A65] mb-4 group-hover:scale-105 transition-transform duration-300">
                    <svg className="w-5 h-5 text-[#107A65]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                  </div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                    {user ? "Enter Earner Workspace" : "Join Earner Waitlist"}
                  </h3>
                  <p className="text-xs text-gray-500 font-semibold mt-2 mb-4 leading-relaxed">
                    {user ? "Manage your contributor badge, review application blueprints, and process referrals." : "Monetize your career success. Early contributors get a verified Earner badge."}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#107A65] group-hover:translate-x-1 transition-transform duration-300">
                  {user ? "Go to Dashboard" : "Join Earner List"} <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </motion.div>
            
            <motion.div 
              variants={itemVariants}
              className="mt-10 flex items-center gap-5 text-sm text-gray-500 font-medium"
            >
              <div className="flex -space-x-3">
                {[1,2,3,4].map((i) => (
                  <img key={i} src={`https://i.pravatar.cc/100?img=${i+10}`} alt="avatar" className="w-10 h-10 rounded-full border-[3px] border-gray-50 shadow-sm relative z-10" style={{ zIndex: 5 - i }} />
                ))}
              </div>
              <p>Join <span className="text-gray-900">4,000+</span> winning roles globally</p>
            </motion.div>
          </motion.div>

          {/* Right Column - Interactive Journey Blueprint Swapper */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.98, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.4, ease: [0.16, 1, 0.3, 1] as const }}
            className="lg:col-span-5 w-full max-w-[440px] mx-auto lg:ml-auto relative z-10"
          >
            {/* The Main Premium Bento Card Frame */}
            <div className="relative bg-white rounded-3xl border border-gray-250/70 p-6 sm:p-7 shadow-[0_20px_50px_-20px_rgba(15,41,52,0.08)] overflow-hidden group flex flex-col gap-5">
              {/* Subtle background glow inside the container */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] rounded-full bg-[#107A65]/5 blur-3xl pointer-events-none" />

              {/* Header with high contrast details */}
              <div className="flex items-center justify-between relative z-10 border-b border-gray-100 pb-4">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#107A65]" />
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#107A65]">Verified Pathways</span>
                </div>
                <span className="text-[10px] font-mono text-gray-500 bg-gray-50 px-2.5 py-1 rounded border border-gray-100">
                  Select Insider to Explore
                </span>
              </div>

              {/* Verified Insider Spotlight Card */}
              <div className="h-[200px] sm:h-[240px] w-full relative z-10 select-none bg-gray-50/50 rounded-2xl border border-gray-100 flex flex-col items-center justify-center p-6 overflow-hidden">
                {/* Visual Connector / Pathway Dots */}
                <div className="absolute inset-0 opacity-[0.05] bg-[radial-gradient(#107A65_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />
                
                <motion.div
                  key={activeTab}
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="relative z-10 flex flex-col items-center text-center space-y-3.5 w-full"
                >
                  {/* Glowing Profile Ring */}
                  <div className="relative">
                    <img 
                      src={currentJourney.avatar} 
                      alt={currentJourney.name} 
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-[#107A65] relative z-10 shadow-sm"
                    />
                    
                    {/* Live Verification Indicator */}
                    <span className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center z-20">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                    </span>
                  </div>

                  {/* Info details */}
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1 bg-[#107A65]/10 border border-[#107A65]/15 px-2.5 py-0.5 rounded-md text-[9px] font-bold text-[#107A65] tracking-widest uppercase">
                      ACTIVE PATHWAY INSIDER
                    </span>
                    <h4 className="text-sm font-bold text-gray-900 tracking-tight">{currentJourney.name}</h4>
                    <p className="text-[11px] font-medium text-gray-500 max-w-[280px] mx-auto line-clamp-1">
                      {currentJourney.role}
                    </p>
                  </div>
                </motion.div>
              </div>

              {/* Smooth Pathway Quick-Selectors */}
              <div className="flex justify-center gap-2 relative z-10 py-1.5 border-t border-b border-gray-150/50 my-0.5">
                {journeys.map((j, idx) => {
                  const isActive = activeTab === idx;
                  return (
                    <button
                      key={j.name}
                      onClick={() => setActiveTab(idx)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition-all duration-200 ${
                        isActive 
                          ? 'bg-[#107A65]/10 text-[#107A65] border border-[#107A65]/35 shadow-xs scale-[1.01]' 
                          : 'bg-white text-gray-500 hover:text-gray-800 border border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <img src={j.avatar} alt={j.name} className="w-3.5 h-3.5 rounded-full object-cover border border-gray-200" />
                      <span>{j.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Live Info details for current journey */}
              <div className="relative z-10 flex flex-col">
                <div className="min-h-[190px] flex flex-col justify-between">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                  >
                    {/* Direction and Match Rate badges */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="inline-flex items-center gap-1.5 bg-gray-100 border border-gray-200/60 px-2.5 py-1 rounded-full text-[11px] font-bold text-gray-600">
                        <span>{currentJourney.origin}</span>
                        <ArrowRight className="w-3 h-3 text-gray-400" />
                        <span>{currentJourney.destination}</span>
                      </div>
                      <span className="text-[11px] font-bold text-[#107A65] font-mono bg-[#107A65]/10 px-2 py-1 rounded border border-[#107A65]/20">
                        {currentJourney.matchRate}
                      </span>
                    </div>

                    {/* Name & Title */}
                    <h4 className="text-lg font-bold text-gray-900 tracking-tight mb-0.5">
                      {currentJourney.name}
                    </h4>
                    <p className="text-xs font-semibold text-gray-500 mb-3.5 line-clamp-1">
                      {currentJourney.role}
                    </p>

                    {/* Verified Materials Checkmarks */}
                    <div className="space-y-1.5 mb-4 bg-gray-50 p-3.5 rounded-xl border border-gray-100">
                      <p className="text-[9px] font-extrabold uppercase tracking-wider text-gray-400 mb-1">
                        Verified Credentials Shared:
                      </p>
                      {currentJourney.materials.map((mat, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs text-gray-600">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#107A65] shrink-0 mt-0.5" />
                          <span className="font-medium line-clamp-1">{mat}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>

                  {/* Actions & Global Downloads */}
                  <div className="flex items-center justify-between gap-4 pt-3 border-t border-gray-100">
                    <div className="text-left">
                      <p className="text-[9px] font-bold uppercase text-gray-400 tracking-wider">Downloads</p>
                      <p className="text-xs font-bold text-gray-800 font-mono">{currentJourney.downloads}</p>
                    </div>
                    <button
                      onClick={() => navigate(`/waitlist?role=seeker&target=${encodeURIComponent(currentJourney.name)}`)}
                      className="inline-flex items-center gap-1.5 bg-[#107A65] hover:bg-[#0c5d4d] text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all hover:scale-[1.01] active:scale-[0.99] shadow-sm"
                    >
                      Unlock Blueprint
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

            </div>
          </motion.div>

        </div>
      </div>
    </section>
  );
}
