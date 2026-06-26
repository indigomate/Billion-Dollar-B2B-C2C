import { ArrowRight, MapPin, CheckCircle2 } from "lucide-react";
import React, { useState } from "react";
import { motion } from "motion/react";
import { navigate } from "../App";
import BlurText from "./ui/BlurText";
import InfiniteMenu from "./ui/InfiniteMenu";

export function Hero() {
  const [email, setEmail] = useState("");
  const [activeTab, setActiveTab] = useState(0);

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
      navigate(`/onboarding?role=seeker&step=1&email=${encodeURIComponent(email)}`);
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
    visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } },
  };

  return (
    <section className="pt-24 pb-16 lg:pt-32 lg:pb-24 bg-white overflow-hidden shrink-0 relative min-h-screen flex items-center border-b border-gray-100">
      {/* Editorial subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:40px_40px]" />

      {/* Background ambient shapes */}
      <div className="absolute top-0 right-0 -translate-y-1/4 translate-x-1/4 w-[800px] h-[800px] rounded-full bg-gradient-to-tr from-[#1ABC9C]/8 to-[#046A55]/8 opacity-40 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 translate-y-1/4 -translate-x-1/4 w-[600px] h-[600px] rounded-full bg-gradient-to-tr from-[#0B2530]/5 to-transparent opacity-40 blur-3xl pointer-events-none" />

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
               className="mb-10 flex items-center gap-3 bg-white px-5 py-2.5 rounded-2xl border border-gray-100 shadow-sm"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_10px_rgba(16,122,101,0.5)]"></span>
              <span className="text-gray-900 font-bold text-[11px] uppercase tracking-[0.2em]">Global Placement Sync Live</span>
            </motion.div>

            <div className="mb-8">
              <BlurText
                text="Stop guessing how to get hired. Copy the people who already did it."
                delay={80}
                animateBy="words"
                direction="top"
                className="text-4xl sm:text-6xl lg:text-[84px] leading-[1.05] font-extrabold text-gray-900 tracking-[-0.04em] font-display text-center lg:text-left"
              />
            </div>

            <BlurText
              text="Get daily global intake alerts, verified CV blueprints, and 1-on-1 video screening from insiders who hold your target job."
              delay={30}
              animateBy="words"
              direction="bottom" 
              className="text-lg sm:text-xl lg:text-2xl text-gray-400 mb-12 max-w-2xl leading-relaxed font-medium tracking-tight text-center lg:text-left"
            />

            <motion.div 
              variants={itemVariants}
              className="w-full grid sm:grid-cols-2 gap-4 mt-2"
            >
              {/* Find/Seeker Pathway Choice */}
              <div 
                onClick={() => navigate("/signup?role=seeker")}
                className="group bg-white border border-gray-200 hover:border-gray-900 p-6 rounded-2xl text-left cursor-pointer transition-all hover:shadow-lg flex flex-col justify-between hover:-translate-y-1 duration-300"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-gray-900/5 flex items-center justify-center text-gray-900 mb-4 group-hover:scale-105 transition-transform duration-300">
                    <svg className="w-5 h-5 text-gray-900" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                  </div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Find Blueprints</h3>
                  <p className="text-xs text-gray-500 font-semibold mt-2 mb-4 leading-relaxed">
                    Download verified CV blueprints, follow daily global intake alerts, and prepare for placement.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-sm font-semibold text-gray-900 group-hover:translate-x-1 transition-transform duration-300">
                  Enter as Finder <ArrowRight className="w-4 h-4" />
                </div>
              </div>

              {/* Share/Earner Pathway Choice */}
              <div 
                onClick={() => navigate("/signup?role=earner")}
                className="group bg-white border border-gray-200 hover:border-[#107A65] p-6 rounded-2xl text-left cursor-pointer transition-all hover:shadow-lg flex flex-col justify-between hover:-translate-y-1 duration-300"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-[#107A65]/10 flex items-center justify-center text-[#107A65] mb-4 group-hover:scale-105 transition-transform duration-300">
                    <svg className="w-5 h-5 text-[#107A65]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                  </div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Share & Earn</h3>
                  <p className="text-xs text-gray-500 font-semibold mt-2 mb-4 leading-relaxed">
                    Monetize your job placement strategy blueprints, answer mock screening requests, and advise candidates.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#107A65] group-hover:translate-x-1 transition-transform duration-300">
                  Enter as Paid Guide <ArrowRight className="w-4 h-4" />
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
            transition={{ duration: 1, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 w-full max-w-[450px] mx-auto lg:ml-auto relative z-10"
          >
            <div className="text-left mb-4 px-2 sm:px-0">
              <span className="text-[10px] sm:text-xs font-bold tracking-widest text-[#107A65] uppercase">Verified Journeys</span>
            </div>
            
            <div className="h-[450px] sm:h-[550px] w-full relative">
              <InfiniteMenu 
                items={journeys.map(j => ({
                  image: j.avatar,
                  title: j.name,
                  description: `${j.role} • ${j.origin} to ${j.destination}`,
                  link: `/signup?role=seeker`
                }))}
                scale={1}
              />
            </div>
          </motion.div>

        </div>
      </div>
    </section>
  );
}
