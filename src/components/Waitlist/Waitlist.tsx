import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Users, 
  Target, 
  Briefcase, 
  ArrowRight, 
  CheckCircle2, 
  Timer, 
  ChevronRight,
  Send,
  Building,
  UserCheck
} from "lucide-react";
import { joinWaitlist } from "../../lib/db-service";

export function Waitlist() {
  const searchParams = new URLSearchParams(window.location.search);
  const initialRole = searchParams.get('role') === 'earner' ? 'earner' : 'seeker';
  const initialEmail = searchParams.get('email') || "";
  
  const [role, setRole] = useState<'seeker' | 'earner'>(initialRole);
  const [email, setEmail] = useState(initialEmail);
  const [fullName, setFullName] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [targetCompany, setTargetCompany] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isAlreadyOnList, setIsAlreadyOnList] = useState(false);
  const [error, setError] = useState("");
  const [timeLeft, setTimeLeft] = useState({
    days: 14,
    hours: 0,
    minutes: 0,
    seconds: 0
  });

  // Countdown timer logic
  useEffect(() => {
    // Hardcoded launch date: 14 days from now (static for the purpose of the waitlist demo)
    // In production, this would be a fixed date like June 15, 2024
    const launchDate = new Date();
    launchDate.setDate(launchDate.getDate() + 14);
    
    const timer = setInterval(() => {
      const now = new Date().getTime();
      const distance = launchDate.getTime() - now;

      if (distance < 0) {
        clearInterval(timer);
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      } else {
        setTimeLeft({
          days: Math.floor(distance / (1000 * 60 * 60 * 24)),
          hours: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
          minutes: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
          seconds: Math.floor((distance % (1000 * 60)) / 1000)
        });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError("Please enter your email.");
      return;
    }
    
    setIsSubmitting(true);
    setError("");
    setIsAlreadyOnList(false);
    
    try {
      await joinWaitlist({
        email,
        full_name: fullName,
        role,
        target_role: targetRole,
        target_company: targetCompany
      });
      setIsSubmitted(true);
    } catch (err: any) {
      if (err.message && err.message.toLowerCase().includes("already on the waitlist")) {
        setIsAlreadyOnList(true);
        setIsSubmitted(true);
      } else {
        setError(err.message || "Failed to join waitlist. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center py-12 px-4 sm:px-6 lg:px-8 font-sans selection:bg-[#1ABC9C]/20 text-[#0F2934]">
      {/* Background decoration */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-[#1ABC9C]/5 rounded-full blur-[120px]" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[40%] h-[40%] bg-[#2C3E50]/5 rounded-full blur-[120px]" />
      </div>

      <div className="max-w-4xl w-full relative z-10 space-y-12">
        {/* Header section */}
        <div className="text-center space-y-6">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1ABC9C]/10 border border-[#1ABC9C]/20 text-[#1ABC9C] text-xs font-semibold uppercase tracking-wider"
          >
            <Timer className="w-3.5 h-3.5" />
            Launch Countdown
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl md:text-6xl font-bold tracking-tight text-[#0F2934]"
          >
            HIDI is opening its doors in <br className="hidden md:block" />
            <span className="text-[#1ABC9C]">14 Days</span>
          </motion.h1>
          
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed"
          >
            The premier marketplace connecting global job seekers with insiders who have already navigated the intake. Secure your spot on the priority access list.
          </motion.p>

          {/* Countdown Grid */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
            className="grid grid-cols-4 gap-4 max-w-lg mx-auto"
          >
            {[
              { label: "Days", value: timeLeft.days },
              { label: "Hours", value: timeLeft.hours },
              { label: "Mins", value: timeLeft.minutes },
              { label: "Secs", value: timeLeft.seconds }
            ].map((unit) => (
              <div key={unit.label} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col items-center justify-center">
                <span className="text-2xl md:text-3xl font-bold text-[#0F2934] tabular-nums">
                  {unit.value.toString().padStart(2, '0')}
                </span>
                <span className="text-[10px] uppercase font-bold text-gray-400 tracking-widest mt-1">
                  {unit.label}
                </span>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Form section */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-white rounded-[32px] shadow-xl shadow-gray-200/50 border border-gray-100 overflow-hidden"
        >
          <div className="flex flex-col md:flex-row h-full">
            {/* Left: Content */}
            <div className="flex-1 p-8 md:p-12 space-y-8 bg-gray-50/50">
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-[#0F2934]">Why join the waitlist?</h2>
                <div className="space-y-4">
                  {[
                    { icon: CheckCircle2, text: "Early-bird pricing on all CV Blueprints" },
                    { icon: CheckCircle2, text: "First priority for 1-on-1 Insider Screenings" },
                    { icon: CheckCircle2, text: "Exclusive access to 'Closed Network' job alerts" },
                    { icon: CheckCircle2, text: "Verified Earner badge for early contributors" }
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm text-gray-600">
                      <item.icon className="w-5 h-5 text-[#1ABC9C]" />
                      {item.text}
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-6 bg-white rounded-2xl border border-gray-100 shadow-sm space-y-3">
                <h3 className="text-sm font-semibold text-[#0F2934]">Recent Activity</h3>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#1ABC9C] animate-pulse" />
                    +142 Seekers joined in the last 24h
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#2C3E50]" />
                    +24 Experts from Google, Meta, and Stripe added
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Form */}
            <div className="flex-1 p-8 md:p-12">
              <AnimatePresence mode="wait">
                {!isSubmitted ? (
                  <motion.form 
                    key="form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onSubmit={handleSubmit}
                    className="space-y-6"
                  >
                    <div className="space-y-4">
                      <label className="text-sm font-semibold text-[#0F2934]">I am joining as a:</label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setRole('seeker')}
                          className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
                            role === 'seeker' 
                              ? "border-[#1ABC9C] bg-[#1ABC9C]/5 text-[#1ABC9C]" 
                              : "border-gray-100 hover:border-gray-200 text-gray-500"
                          }`}
                        >
                          <Target className="w-6 h-6" />
                          <span className="text-xs font-bold uppercase tracking-wider">Seeker</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRole('earner')}
                          className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
                            role === 'earner' 
                              ? "border-[#2C3E50] bg-[#2C3E50]/5 text-[#2C3E50]" 
                              : "border-gray-100 hover:border-gray-200 text-gray-500"
                          }`}
                        >
                          <Users className="w-6 h-6" />
                          <span className="text-xs font-bold uppercase tracking-wider">Earner</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="relative">
                        <UserCheck className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                          type="text"
                          required
                          placeholder="Full Name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full pl-12 pr-4 py-4 rounded-xl border border-gray-100 focus:border-[#1ABC9C] focus:ring-4 focus:ring-[#1ABC9C]/5 outline-none transition-all text-sm"
                        />
                      </div>
                      <div className="relative">
                        <Send className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                          type="email"
                          required
                          placeholder="Email Address"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full pl-12 pr-4 py-4 rounded-xl border border-gray-100 focus:border-[#1ABC9C] focus:ring-4 focus:ring-[#1ABC9C]/5 outline-none transition-all text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="relative">
                          <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                          <input
                            type="text"
                            placeholder="Target Role"
                            value={targetRole}
                            onChange={(e) => setTargetRole(e.target.value)}
                            className="w-full pl-12 pr-4 py-4 rounded-xl border border-gray-100 focus:border-[#1ABC9C] focus:ring-4 focus:ring-[#1ABC9C]/5 outline-none transition-all text-sm"
                          />
                        </div>
                        <div className="relative">
                          <Building className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                          <input
                            type="text"
                            placeholder="Company"
                            value={targetCompany}
                            onChange={(e) => setTargetCompany(e.target.value)}
                            className="w-full pl-12 pr-4 py-4 rounded-xl border border-gray-100 focus:border-[#1ABC9C] focus:ring-4 focus:ring-[#1ABC9C]/5 outline-none transition-all text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    {error && (
                      <p className="text-xs font-semibold text-red-500 bg-red-50 p-3 rounded-lg border border-red-100">
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-4 bg-[#0F2934] text-white rounded-xl font-bold uppercase tracking-widest text-xs hover:bg-[#1ABC9C] hover:shadow-lg hover:shadow-[#1ABC9C]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          Join the Waitlist
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                    
                    <p className="text-[10px] text-center text-gray-400 leading-relaxed">
                      By joining, you agree to receive launch notifications and early access invites. <br />
                      Zero spam. PII protected by HIDI Protocol.
                    </p>
                  </motion.form>
                ) : (
                  <motion.div 
                    key="success"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="h-full flex flex-col items-center justify-center text-center space-y-6 py-12"
                  >
                    <div className="w-20 h-20 rounded-full bg-[#1ABC9C]/10 flex items-center justify-center">
                      <CheckCircle2 className="w-10 h-10 text-[#1ABC9C]" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-2xl font-bold text-[#0F2934]">
                        {isAlreadyOnList ? "You're already on the list!" : "You're on the list!"}
                      </h3>
                      <p className="text-gray-500 max-w-xs mx-auto">
                        {isAlreadyOnList 
                          ? "We have your email secured for early-bird priority access. We will notify you the moment the application opens!" 
                          : "We've secured your priority spot. Keep an eye on your inbox for the invitation code."}
                      </p>
                    </div>
                    <div className="pt-4 flex flex-col gap-3 w-full">
                      <button 
                        onClick={() => window.open(`https://twitter.com/intent/tweet?text=I just joined the waitlist for HIDI - The Insider Job Intake Marketplace! %23HIDI %23CareerGrowth`, '_blank')}
                        className="w-full py-3 bg-[#1DA1F2] text-white rounded-xl font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2"
                      >
                        Share on X
                      </button>
                      <button 
                        onClick={() => setIsSubmitted(false)}
                        className="w-full py-3 bg-gray-50 text-gray-500 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-gray-100 transition-all"
                      >
                        Join again with another email
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>

        {/* Features Preview */}
        <div className="grid md:grid-cols-3 gap-8">
          {[
            { 
              title: "Seekers", 
              desc: "Get CV Blueprints used by successful candidates and prepare with 1-on-1 insider screening sessions.",
              icon: Target
            },
            { 
              title: "Earners", 
              desc: "Monetize your career success. Help others navigate the intake process while earning on your own schedule.",
              icon: Users
            },
            { 
              title: "Verified", 
              desc: "Our HIDI Protocol ensures zero data leaks and 100% verified identities from both sides of the table.",
              icon: UserCheck
            }
          ].map((item, i) => (
            <motion.div 
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + (i * 0.1) }}
              className="bg-white/50 backdrop-blur-sm p-8 rounded-[24px] border border-gray-100 space-y-4"
            >
              <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center text-[#1ABC9C]">
                <item.icon className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-[#0F2934]">{item.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
