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
  UserCheck,
  Sparkles,
  Share2,
  Copy,
  Check,
  HelpCircle,
  Lock,
  Compass,
  FileText,
  BadgeAlert,
  GraduationCap,
  Globe,
  Plus
} from "lucide-react";
import { joinWaitlist, getWaitlistCounts } from "../../lib/db-service";
import { UserStats } from "./UserStats";

// Predefined list of real-time simulated activities to establish instant credibility
const SIMULATED_SIGNUPS = [
  { role: "Senior Accountant", company: "Deloitte", location: "Toronto, Canada", time: "just now" },
  { role: "VP of Engineering", company: "Meta", location: "London, United Kingdom", time: "2 minutes ago" },
  { role: "Product Manager", company: "Stripe", location: "Dublin, Ireland", time: "5 minutes ago" },
  { role: "Management Consultant", company: "McKinsey", location: "New York, USA", time: "11 minutes ago" },
  { role: "Staff Engineer", company: "Google", location: "Singapore", time: "18 minutes ago" },
  { role: "Investment Analyst", company: "Goldman Sachs", location: "London, United Kingdom", time: "24 minutes ago" }
];

const FAQS = [
  {
    question: "What is HIDI and how does the waitlist work?",
    answer: "HIDI is a secure, peer-to-peer career marketplace connecting global job seekers (Seekers) with verified professionals (Earners) who have already successfully cleared the intake. By joining the waitlist, you secure priority placement for the official launch, ensuring first access to CV blueprints and insider screening simulations."
  },
  {
    question: "Are there any upfront fees to join the waitlist?",
    answer: "Absolutely not. Joining the waitlist is 100% free. It serves as your priority token to bypass standard registration limits when our platform opens to the public."
  },
  {
    question: "How do Earners monetize their successful placement blueprints?",
    answer: "Earners who have successfully landed offers at top-tier global companies can upload anonymized versions of their intake blueprints (CV formats, cover letters, study schedules). They can also offer 1-on-1 mock screenings to seekers. All transactions are securely held in escrow."
  },
  {
    question: "How is my personal identity and data protected?",
    answer: "Privacy is our core foundation. The HIDI Protocol fully scrubs PII (Personally Identifiable Information) from files. Corporate email domains and LinkedIn accounts are strictly vetted server-side, and no raw credentials or contact details are shared without explicit user consent."
  }
];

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
  const [copied, setCopied] = useState(false);
  const [faqOpen, setFaqOpen] = useState<number | null>(null);
  
  // Spots claimed counter with initial values
  const [seekerCount, setSeekerCount] = useState(842);
  const [earnerCount, setEarnerCount] = useState(759);
  const [currentSignup, setCurrentSignup] = useState(SIMULATED_SIGNUPS[0]);

  // Live target calculations based on user instructions
  const getTimerData = () => {
    const now = new Date();
    const START_DATE = new Date("2026-07-13T00:00:00");
    const END_DATE = new Date("2026-07-27T00:00:00"); // End of the 14 days

    let targetDate = START_DATE;
    let state: 'upcoming' | 'live' | 'ended' = 'upcoming';

    if (now.getTime() < START_DATE.getTime()) {
      targetDate = START_DATE;
      state = 'upcoming';
    } else if (now.getTime() < END_DATE.getTime()) {
      targetDate = END_DATE;
      state = 'live';
    } else {
      state = 'ended';
    }

    const distance = state === 'ended' ? 0 : targetDate.getTime() - now.getTime();

    return {
      state,
      days: Math.floor(distance / (1000 * 60 * 60 * 24)),
      hours: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
      minutes: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
      seconds: Math.floor((distance % (1000 * 60)) / 1000)
    };
  };

  const initialTimer = getTimerData();
  const [campaignState, setCampaignState] = useState<'upcoming' | 'live' | 'ended'>(initialTimer.state);
  const [timeLeft, setTimeLeft] = useState({
    days: initialTimer.days,
    hours: initialTimer.hours,
    minutes: initialTimer.minutes,
    seconds: initialTimer.seconds
  });

  // Unique referral link generated upon submission
  const referralCode = `HIDI-${Math.floor(100000 + Math.random() * 900000)}`;
  const referralUrl = `https://hidi.marketplace/waitlist?ref=${referralCode}`;

  // Fetch live counts on mount
  useEffect(() => {
    async function loadCounts() {
      try {
        const counts = await getWaitlistCounts();
        setSeekerCount(counts.seekerCount);
        setEarnerCount(counts.earnerCount);
      } catch (err) {
        console.error("Failed to load live waitlist counts:", err);
      }
    }
    loadCounts();
  }, []);

  // Countdown timer logic
  useEffect(() => {
    const timer = setInterval(() => {
      const data = getTimerData();
      setCampaignState(data.state);
      setTimeLeft({
        days: data.days,
        hours: data.hours,
        minutes: data.minutes,
        seconds: data.seconds
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Live spots increase & active signups simulation to make waitlist page highly dynamic
  useEffect(() => {
    const spotInterval = setInterval(() => {
      // Randomly choose which count to increment, but keep below 1000 max
      const isSeeker = Math.random() > 0.5;
      if (isSeeker) {
        setSeekerCount(prev => (prev < 997 ? prev + 1 : prev));
      } else {
        setEarnerCount(prev => (prev < 997 ? prev + 1 : prev));
      }
      
      const randomSignup = SIMULATED_SIGNUPS[Math.floor(Math.random() * SIMULATED_SIGNUPS.length)];
      setCurrentSignup(randomSignup);
    }, 8000);

    return () => clearInterval(spotInterval);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !fullName) {
      setError("Please complete all required fields.");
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
        target_role: targetRole || "General Intake",
        target_company: targetCompany || "Elite Companies"
      });
      setIsSubmitted(true);
      if (role === 'seeker') {
        setSeekerCount(prev => Math.min(1000, prev + 1));
      } else {
        setEarnerCount(prev => Math.min(1000, prev + 1));
      }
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

  const handleCopy = () => {
    navigator.clipboard.writeText(referralUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center py-12 px-4 sm:px-6 lg:px-8 font-sans selection:bg-[#1ABC9C]/20 text-[#0F2934]">
      
      {/* Absolute Ambient Grid Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-[10%] -left-[10%] w-[50%] h-[50%] bg-[#1ABC9C]/5 rounded-full blur-[150px]" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[50%] h-[50%] bg-[#2C3E50]/5 rounded-full blur-[150px]" />
      </div>

      <div className="max-w-4xl w-full relative z-10 space-y-12">
        
        {/* Dynamic Signup News Ticker Banner */}
        <div className="flex justify-center">
          <motion.div 
            key={currentSignup.role}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-gray-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] text-xs font-semibold text-gray-600"
          >
            <div className="w-2 h-2 rounded-full bg-[#1ABC9C] animate-pulse" />
            <span className="text-[#1ABC9C] font-bold">Live:</span>
            <span>{currentSignup.role} from {currentSignup.company} ({currentSignup.location}) secured their spot {currentSignup.time}</span>
          </motion.div>
        </div>

        {/* Master Header */}
        <div className="text-center space-y-6">
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1ABC9C]/10 border border-[#1ABC9C]/20 text-[#1ABC9C] text-xs font-bold uppercase tracking-wider"
          >
            <Timer className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '6s' }} />
            {campaignState === 'upcoming' && "Rollout Starts Monday July 13th (12:00 AM)"}
            {campaignState === 'live' && "Phase 1 Countdown - Live Network Access"}
            {campaignState === 'ended' && "Rollout Closed"}
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl sm:text-6xl font-extrabold tracking-tight text-[#0F2934] leading-[1.1] font-display"
          >
            {campaignState === 'upcoming' && "HIDI Campaign Launches in"}
            {campaignState === 'live' && "HIDI Priority Access Ends in"}
            {campaignState === 'ended' && "HIDI Priority Access Rollout concluded"}
            <br />
            {campaignState !== 'ended' ? (
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#1ABC9C] to-[#0A6B56] font-extrabold tabular-nums">
                {timeLeft.days}d : {timeLeft.hours.toString().padStart(2, '0')}h : {timeLeft.minutes.toString().padStart(2, '0')}m : {timeLeft.seconds.toString().padStart(2, '0')}s
              </span>
            ) : (
              <span className="text-gray-400 font-extrabold">
                Closed to new registrations
              </span>
            )}
          </motion.h1>
          
          <motion.p 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-base sm:text-lg text-gray-500 max-w-2xl mx-auto leading-relaxed"
          >
            We are opening a direct, secure route for global job seekers to photocopy placement blueprints from insiders who have already navigated the system. Claim priority onboarding queue spots.
          </motion.p>

          {/* Real-Time Database Sign-Up Counts Component */}
          <UserStats onCountsLoaded={(counts) => {
            setSeekerCount(counts.seekerCount);
            setEarnerCount(counts.earnerCount);
          }} />
        </div>

        {/* Dynamic Multi-State Card (Form vs. Success) */}
        <motion.div 
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-white rounded-[32px] shadow-2xl shadow-gray-200/40 border border-gray-100 overflow-hidden"
        >
          <div className="flex flex-col md:flex-row min-h-[500px]">
            
            {/* Left Card Segment: Bullet proof of value */}
            <div className="flex-1 p-8 md:p-12 space-y-8 bg-gray-50/50 flex flex-col justify-between border-b md:border-b-0 md:border-r border-gray-100">
              <div className="space-y-6">
                <div className="space-y-2">
                  <span className="text-[10px] uppercase font-bold text-[#1ABC9C] tracking-[0.2em]">Verified Integrity</span>
                  <h2 className="text-2xl font-bold text-[#0F2934] font-display">Waitlist Priority Advantage</h2>
                </div>
                
                <div className="space-y-4">
                  {[
                    { 
                      icon: FileText, 
                      title: "Guaranteed Sandbox Priority", 
                      desc: "Skip verification audits and download initial CV blue prints immediately on launch." 
                    },
                    { 
                      icon: GraduationCap, 
                      title: "1-on-1 Placement Priority", 
                      desc: "Immediate booking allocation slots with verified corporate experts before calendars saturate." 
                    },
                    { 
                      icon: Globe, 
                      title: "Sponsorship Blueprints", 
                      desc: "Direct access to Tier-2/Skilled Worker and remote-hire corporate guidelines." 
                    },
                    { 
                      icon: Lock, 
                      title: "Identity Protection First", 
                      desc: "Our HIDI system fully masks PII logs. Explore files anonymously with absolute security." 
                    }
                  ].map((item, i) => (
                    <div key={i} className="flex gap-3 text-left">
                      <div className="w-8 h-8 rounded-lg bg-white shadow-sm border border-gray-100 flex items-center justify-center shrink-0 text-[#1ABC9C]">
                        <item.icon className="w-4 h-4" />
                      </div>
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-bold text-gray-900">{item.title}</h4>
                        <p className="text-xs text-gray-500 font-medium leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white border border-gray-100 shadow-sm flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#1ABC9C]/10 flex items-center justify-center text-[#1ABC9C] shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-gray-900">PII Secure Protection</p>
                  <p className="text-[10px] text-gray-500 font-medium">No credit card details required. Security standard compliant.</p>
                </div>
              </div>
            </div>

            {/* Right Card Segment: Dynamic Form / Thank You Flow */}
            <div className="flex-1 p-8 md:p-12 flex flex-col justify-center">
              <AnimatePresence mode="wait">
                {!isSubmitted ? (
                  <motion.form 
                    key="waitlist-form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onSubmit={handleSubmit}
                    className="space-y-6 text-left"
                  >
                    <div className="space-y-3">
                      <h3 className="text-lg font-bold text-gray-900 font-display">Reserve Your Queue Spot</h3>
                      <p className="text-xs text-gray-500 font-medium">Select your marketplace coordinates below to custom filter initial match alerts.</p>
                    </div>

                    {/* Role selector tabs */}
                    <div className="space-y-2">
                      <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">Select Platform Role</label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setRole('seeker')}
                          className={`flex items-center gap-2.5 p-3.5 rounded-2xl border-2 transition-all text-left ${
                            role === 'seeker' 
                              ? "border-[#1ABC9C] bg-[#1ABC9C]/5 text-[#1ABC9C]" 
                              : "border-gray-100 hover:border-gray-200 text-gray-500 bg-white"
                          }`}
                        >
                          <Target className="w-5 h-5 shrink-0" />
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider leading-none">Seeker</p>
                            <span className="text-[9px] text-gray-400 font-semibold">Copy successful blueprints</span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRole('earner')}
                          className={`flex items-center gap-2.5 p-3.5 rounded-2xl border-2 transition-all text-left ${
                            role === 'earner' 
                              ? "border-[#2C3E50] bg-[#2C3E50]/5 text-[#2C3E50]" 
                              : "border-gray-100 hover:border-gray-200 text-gray-500 bg-white"
                          }`}
                        >
                          <Users className="w-5 h-5 shrink-0" />
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider leading-none">Earner</p>
                            <span className="text-[9px] text-gray-400 font-semibold">Monetize intake blueprints</span>
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Form Inputs with exact fields matching the Supabase Waitlist model */}
                    <div className="space-y-3.5">
                      <div className="relative">
                        <UserCheck className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          required
                          placeholder="Full Name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full pl-11 pr-4 py-3.5 bg-gray-50/50 border border-gray-100 focus:border-[#1ABC9C] focus:bg-white rounded-xl focus:ring-4 focus:ring-[#1ABC9C]/5 outline-none transition-all text-xs font-medium"
                        />
                      </div>

                      <div className="relative">
                        <Send className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="email"
                          required
                          placeholder="Email Address"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full pl-11 pr-4 py-3.5 bg-gray-50/50 border border-gray-100 focus:border-[#1ABC9C] focus:bg-white rounded-xl focus:ring-4 focus:ring-[#1ABC9C]/5 outline-none transition-all text-xs font-medium"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="relative">
                          <Briefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input
                            type="text"
                            placeholder={role === 'seeker' ? "Target Job Title" : "Current Job Title"}
                            value={targetRole}
                            onChange={(e) => setTargetRole(e.target.value)}
                            className="w-full pl-10 pr-3 py-3.5 bg-gray-50/50 border border-gray-100 focus:border-[#1ABC9C] focus:bg-white rounded-xl focus:ring-4 focus:ring-[#1ABC9C]/5 outline-none transition-all text-xs font-medium"
                          />
                        </div>
                        <div className="relative">
                          <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input
                            type="text"
                            placeholder={role === 'seeker' ? "Target Company" : "Current Company"}
                            value={targetCompany}
                            onChange={(e) => setTargetCompany(e.target.value)}
                            className="w-full pl-10 pr-3 py-3.5 bg-gray-50/50 border border-gray-100 focus:border-[#1ABC9C] focus:bg-white rounded-xl focus:ring-4 focus:ring-[#1ABC9C]/5 outline-none transition-all text-xs font-medium"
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
                      className="w-full py-4 bg-[#0F2934] text-white rounded-xl font-bold uppercase tracking-widest text-[11px] hover:bg-[#1ABC9C] hover:shadow-lg hover:shadow-[#1ABC9C]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      {isSubmitting ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          Claim My Priority Waitlist Spot
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                    
                    <p className="text-[10px] text-center text-gray-400 leading-relaxed font-medium">
                      By submitting, you agree to secure launch notifications. <br />
                      HIDI fully handles and masks corporate telemetry profiles securely.
                    </p>
                  </motion.form>
                ) : (
                  <motion.div 
                    key="success-form"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="h-full flex flex-col items-center justify-center text-center space-y-6 py-4 text-left"
                  >
                    <div className="w-16 h-16 rounded-full bg-[#1ABC9C]/10 flex items-center justify-center">
                      <CheckCircle2 className="w-8 h-8 text-[#1ABC9C] animate-bounce" />
                    </div>
                    
                    <div className="space-y-2">
                      <h3 className="text-xl font-bold text-[#0F2934] font-display">
                        {isAlreadyOnList ? "Queue Spot Verified!" : "Reservation Secured!"}
                      </h3>
                      <p className="text-xs text-gray-500 max-w-xs mx-auto leading-relaxed">
                        {isAlreadyOnList 
                          ? "We have verified your email inside HIDI's priority queue registry. Stand by for instant invitation keys." 
                          : `We have registered ${fullName} to waitlist priority ranking.`}
                      </p>
                    </div>

                    {/* Rank Estimator Indicator */}
                    <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 w-full space-y-1.5 text-center">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Your {role === 'seeker' ? 'Seeker' : 'Earner'} Position</span>
                      <p className="text-2xl font-extrabold text-[#0F2934] tabular-nums">#{role === 'seeker' ? seekerCount : earnerCount}</p>
                      <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider flex items-center justify-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> Skip up to 150 people by sharing your referral link
                      </p>
                    </div>

                    {/* Referral Link Copy Generator */}
                    <div className="w-full space-y-2">
                      <div className="flex items-center gap-2 p-2 bg-white border border-gray-200 rounded-xl">
                        <input 
                          type="text" 
                          readOnly 
                          value={referralUrl}
                          className="flex-1 bg-transparent border-none outline-none text-[11px] text-gray-500 font-mono px-2 select-all"
                        />
                        <button 
                          onClick={handleCopy}
                          className="p-2.5 bg-[#0F2934] hover:bg-[#1ABC9C] text-white rounded-lg transition-colors shrink-0"
                          title="Copy Link"
                        >
                          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => window.open(`https://twitter.com/intent/tweet?text=I just secured priority waitlist spot %23${role === 'seeker' ? seekerCount : earnerCount} on HIDI - The Insider Job Intake Blueprint Marketplace! %23HIDI %23CareerGoals`, '_blank')}
                          className="flex-1 py-2.5 bg-[#1DA1F2] hover:bg-[#1DA1F2]/90 text-white rounded-xl font-bold text-[10px] uppercase tracking-wider"
                        >
                          Share on X
                        </button>
                        <button 
                          onClick={() => window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://hidi.marketplace')}`, '_blank')}
                          className="flex-1 py-2.5 bg-[#0077B5] hover:bg-[#0077B5]/90 text-white rounded-xl font-bold text-[10px] uppercase tracking-wider"
                        >
                          Share LinkedIn
                        </button>
                      </div>
                    </div>

                    <button 
                      onClick={() => setIsSubmitted(false)}
                      className="text-[11px] font-bold text-gray-400 hover:text-[#1ABC9C] transition-colors"
                    >
                      Register another professional email
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>
        </motion.div>

        {/* Dynamic Vetting Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-gray-100 flex items-start gap-4 shadow-sm">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-gray-900">Stage 1 Pre-Qualified</h4>
              <p className="text-xs text-gray-500 font-medium leading-relaxed">All waitlist applicants are pre-sorted client side to expedite matching protocols.</p>
            </div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-gray-100 flex items-start gap-4 shadow-sm">
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-gray-900">Dual-Sided Matching</h4>
              <p className="text-xs text-gray-500 font-medium leading-relaxed">Connecting verified earners from premium companies with ambitious matching seekers.</p>
            </div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-gray-100 flex items-start gap-4 shadow-sm">
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-gray-900">Anonymized Vetting</h4>
              <p className="text-xs text-gray-500 font-medium leading-relaxed">Credentials parsed with full data sanitation ensuring raw logs remain entirely secure.</p>
            </div>
          </div>
        </div>

        {/* Sleek Collapsible FAQ Accordion Section */}
        <div className="bg-white p-8 rounded-[32px] border border-gray-100 shadow-[0_4px_35px_rgba(0,0,0,0.015)] space-y-6">
          <div className="text-center space-y-1.5">
            <h3 className="text-xl font-bold text-[#0F2934] font-display">Waitlist FAQ</h3>
            <p className="text-xs text-gray-500 font-medium">Clear documentation on our sandboxed network rollout schedule.</p>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, index) => {
              const isOpen = faqOpen === index;
              return (
                <div 
                  key={index}
                  className="border border-gray-100 rounded-2xl bg-gray-50/50 hover:bg-gray-50 transition-all overflow-hidden text-left"
                >
                  <button
                    onClick={() => setFaqOpen(isOpen ? null : index)}
                    className="w-full p-4 flex items-center justify-between text-xs sm:text-sm font-bold text-gray-900 focus:outline-hidden"
                  >
                    <span>{faq.question}</span>
                    <Plus 
                      className={`w-4 h-4 text-gray-400 transition-transform duration-300 ${isOpen ? 'rotate-45' : ''}`} 
                    />
                  </button>
                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="px-4 pb-4 border-t border-gray-100/50 pt-2"
                      >
                        <p className="text-xs text-gray-500 font-semibold leading-relaxed">
                          {faq.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
