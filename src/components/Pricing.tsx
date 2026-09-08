import React, { useState } from "react";
import { Check, Sparkles, ShieldCheck, HelpCircle, ArrowRight, DollarSign, Award, Scale, Clock, RefreshCw } from "lucide-react";
import { motion } from "motion/react";
import { navigate } from "../App";
import pricingData from "../pricing_tiers.json";

export function Pricing() {
  const [activeTab, setActiveTab] = useState<"seeker" | "earner" | "lawyer">("seeker");

  const seekerTiers = Object.entries(pricingData.pricing_tiers).map(([key, value]) => ({
    id: key,
    ...value
  }));

  const earnerBreakdown = [
    {
      title: "1-on-1 Consultation Call",
      rate: "$30 – $80 / session",
      payout: "70% Net Payout (70/30 Split)",
      cadence: "Weekly Payouts via Wise or Bank Transfer",
      description: "Provide 45-minute corridor guidance, interview walkthroughs, and resume feedback for professionals from your home country.",
      features: [
        "Set your own hourly availability & custom rate",
        "Automated Google Calendar & Meet integration",
        "Pre-call candidate context & question brief",
        "Verified Insider badge on your profile"
      ]
    },
    {
      title: "Blueprint Monetization",
      rate: "$15 – $35 / download",
      payout: "70% Net Royalty (70/30 Split)",
      cadence: "Passive Income Stream",
      description: "Upload your anonymized successful CV, cover letter, and visa route timeline to earn passive revenue whenever seekers unlock it.",
      features: [
        "1-click anonymization & document protection",
        "Earn 70% royalties on every verified download",
        "Automatic updates & corridor tagging",
        "Full copyright & personal data safety"
      ]
    }
  ];

  const lawyerTiers = [
    {
      id: "solo_lawyer",
      name: "Solo Practitioner",
      price: "$149",
      billing: "per month",
      description: "Ideal for solo licensed immigration attorneys targeting a single corridor route.",
      features: [
        "Single Corridor Directory Listing (UK, Canada, or Germany)",
        "Verified Legal Partner Badge (upon Bar check)",
        "Direct Client Inquiry Routing (No middleman)",
        "Lawyer Workspace & Consultation Scheduler",
        "$0 Referral Commission ($100% Bar Ethics Compliant)"
      ]
    },
    {
      id: "featured_firm",
      name: "Featured Law Firm",
      price: "$349",
      billing: "per month",
      isPopular: true,
      description: "Built for boutique and full-service immigration law firms covering multiple visa corridors.",
      features: [
        "Multi-Corridor Priority Directory Placement",
        "Featured Partner Spotlight on Seeker Dashboards",
        "Priority Client Inquiry Routing & Stage Tracking",
        "Dedicated Partner Success Manager",
        "$0 Referral Commission ($100% Bar Ethics Compliant)"
      ]
    }
  ];

  return (
    <section id="pricing" className="py-20 md:py-32 px-4 sm:px-6 lg:px-8 bg-gray-50 shrink-0 mt-auto border-t border-gray-200/60">
      <div className="max-w-7xl mx-auto">
        {/* Header Section */}
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-5xl font-semibold text-[#0F2934] tracking-tight font-display">
            Transparent pricing structure for every role.
          </h2>
          <p className="text-base text-gray-500 font-normal mt-3 max-w-xl mx-auto leading-relaxed">
            No hidden fees, no surprise subscriptions, and full compliance with international legal ethics. Select your role to view exact pricing.
          </p>

          {/* Role Navigation Tabs */}
          <div className="mt-8 inline-flex p-1 bg-white rounded-xl border border-gray-200 shadow-xs gap-1">
            <button
              id="pricing-tab-seeker"
              onClick={() => setActiveTab("seeker")}
              className={`px-5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "seeker"
                  ? "bg-[#0F2934] text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              For Job Seekers
            </button>
            <button
              id="pricing-tab-earner"
              onClick={() => setActiveTab("earner")}
              className={`px-5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "earner"
                  ? "bg-[#0F2934] text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              For Earner Mentors
            </button>
            <button
              id="pricing-tab-lawyer"
              onClick={() => setActiveTab("lawyer")}
              className={`px-5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "lawyer"
                  ? "bg-[#0F2934] text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              For Legal Partners
            </button>
          </div>
        </div>

        {/* TAB 1: SEEKER PRICING */}
        {activeTab === "seeker" && (
          <div>
            <div className="grid md:grid-cols-3 gap-8 lg:gap-8 max-w-7xl mx-auto lg:px-2 items-stretch">
              {seekerTiers.map((tier, index) => {
                const isFeatured = tier.id === "hidi_pro_subscription";
                const isSubscription = tier.id === "hidi_pro_subscription";
                const formattedPrice = (tier.price / 100).toLocaleString('en-US', {
                  style: 'currency',
                  currency: tier.currency,
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0
                });

                const billingBadge = tier.id === "insider_session"
                  ? "Per 45-Min Call"
                  : "Monthly Subscription";

                return (
                  <motion.div 
                    key={tier.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.1 }}
                    className={`flex flex-col p-7 lg:p-8 rounded-[2rem] transition-all duration-300 relative overflow-hidden ${
                      isFeatured 
                        ? "bg-[#0F2934] text-white shadow-2xl shadow-slate-900/20 border-2 border-emerald-500/40 z-10" 
                        : "bg-white border border-gray-200/80 text-gray-900 shadow-xs hover:border-gray-300"
                    }`}
                  >
                    {/* Featured Tag */}
                    {isFeatured && (
                      <div className="absolute top-0 right-0 bg-emerald-500 text-white text-[9px] font-extrabold px-6 py-1 rotate-45 translate-x-6 translate-y-3 uppercase tracking-wider flex items-center gap-1 shadow-xs">
                        <Sparkles className="w-2.5 h-2.5" /> Most Popular
                      </div>
                    )}

                    <div className="mb-6">
                      <div className="flex items-center justify-between mb-3">
                        <span className={`text-[10px] uppercase font-mono font-bold tracking-widest px-2.5 py-1 rounded-md ${
                          isFeatured ? "bg-emerald-500/20 text-emerald-300" : "bg-gray-100 text-gray-600"
                        }`}>
                          {billingBadge}
                        </span>
                      </div>

                      <h3 className="text-xl font-bold tracking-tight mb-2 font-display">
                        {tier.name}
                      </h3>

                      <div className="flex items-baseline gap-2 mb-3">
                        <span className="text-3xl lg:text-4xl font-semibold font-display tracking-tight">
                          {formattedPrice}
                        </span>
                        <span className={`text-xs font-bold uppercase tracking-wider ${
                          isFeatured ? "text-gray-300" : "text-gray-400"
                        }`}>
                          {tier.currency} {isSubscription ? "/ month" : ""}
                        </span>
                      </div>

                      <p className={`text-xs leading-relaxed font-medium ${
                        isFeatured ? "text-gray-300" : "text-gray-500"
                      }`}>
                        {tier.description}
                      </p>
                    </div>

                    {/* Deliverables List */}
                    <div className="border-t border-b py-4 my-2 mb-6 space-y-3 flex-1 border-gray-100/20">
                      <p className={`text-[9.5px] uppercase font-bold tracking-widest ${
                        isFeatured ? "text-emerald-400" : "text-gray-400"
                      }`}>
                        Included Deliverables:
                      </p>
                      <ul className="space-y-3">
                        {tier.features.map((feat, i) => (
                          <li key={i} className="flex items-start gap-3 text-xs font-semibold leading-normal">
                            <Check className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isFeatured ? "text-emerald-400" : "text-[#107A65]"
                            }`} />
                            <span className={isFeatured ? "text-white/90" : "text-gray-700"}>
                              {feat}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button 
                      id={`pricing-btn-${tier.id}`}
                      onClick={() => navigate(`/signup?role=seeker&plan=${tier.id}`)}
                      className={`w-full py-3.5 rounded-xl font-bold text-[11px] uppercase tracking-[0.12em] transition-all duration-200 cursor-pointer ${
                        isFeatured 
                          ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/25 hover:bg-emerald-400" 
                          : "bg-[#0F2934] text-white hover:bg-[#107A65]"
                      }`}
                    >
                      Select {tier.name}
                    </button>
                  </motion.div>
                );
              })}
            </div>

            {/* Money-Back & Session Guarantee Banner */}
            <div className="mt-10 bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-900">100% Session Attendance Guarantee</h4>
                  <p className="text-[11px] text-gray-500 font-medium">If an Earner fails to attend your scheduled 45-min video call, you receive an instant full refund or re-match at no cost.</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#107A65]">
                <Clock className="w-4 h-4" />
                <span>Instant Calendar Booking</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: EARNER INCOME MODEL */}
        {activeTab === "earner" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
            <div className="bg-[#0F2934] text-white rounded-3xl p-8 sm:p-10 border border-white/10 shadow-xl relative overflow-hidden">
              <div className="max-w-3xl space-y-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/20 text-emerald-300 text-xs font-bold rounded-full uppercase tracking-wider">
                  <Award className="w-3.5 h-3.5" />
                  Earners Join 100% Free ($0 Upfront)
                </span>
                <h3 className="text-2xl sm:text-4xl font-semibold font-display">
                  Monetize your transition experience and keep <span className="text-emerald-400">70%</span> of every booking (70/30 platform split).
                </h3>
                <p className="text-xs sm:text-sm text-gray-300 leading-relaxed max-w-2xl font-normal">
                  You’ve already navigated the relocation journey to the UK, Canada, or Germany. Help peers from your home country follow in your footsteps while earning fair compensation for your time.
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-6 mt-8">
                {earnerBreakdown.map((item, idx) => (
                  <div key={idx} className="bg-white/5 border border-white/10 p-6 rounded-2xl space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-base font-bold text-white">{item.title}</h4>
                        <p className="text-[11px] text-emerald-400 font-mono font-bold mt-0.5">{item.rate}</p>
                      </div>
                      <span className="text-[10px] bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 px-2.5 py-1 rounded font-bold">
                        {item.payout}
                      </span>
                    </div>

                    <p className="text-xs text-gray-300 leading-relaxed">{item.description}</p>

                    <ul className="space-y-2 pt-3 border-t border-white/10 text-xs text-gray-200">
                      {item.features.map((f, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs text-gray-300">
                  <RefreshCw className="w-4 h-4 text-emerald-400" />
                  <span>Weekly payouts via Wise, Bank Transfer, or Mobile Money ($0 payout fees).</span>
                </div>
                <button
                  id="pricing-become-earner-btn"
                  onClick={() => navigate('/waitlist?role=earner')}
                  className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-md flex items-center gap-2 cursor-pointer"
                >
                  Apply to Become an Earner
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 3: LEGAL PARTNERS PRICING */}
        {activeTab === "lawyer" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
            <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
              {lawyerTiers.map((tier) => (
                <div 
                  key={tier.id}
                  className={`bg-white rounded-3xl p-8 border ${
                    tier.isPopular ? "border-[#107A65] shadow-xl relative" : "border-gray-200 shadow-xs"
                  } flex flex-col justify-between space-y-6`}
                >
                  {tier.isPopular && (
                    <div className="absolute top-0 right-0 bg-[#107A65] text-white text-[10px] font-extrabold uppercase px-4 py-1 rounded-bl-xl tracking-wider">
                      Recommended
                    </div>
                  )}

                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <Scale className="w-5 h-5 text-[#107A65]" />
                      <h3 className="text-xl font-bold text-gray-900 font-display">{tier.name}</h3>
                    </div>

                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-semibold text-[#0F2934] font-display">{tier.price}</span>
                      <span className="text-xs text-gray-500 font-bold uppercase">{tier.billing}</span>
                    </div>

                    <p className="text-xs text-gray-600 leading-relaxed">{tier.description}</p>

                    <div className="pt-4 border-t border-gray-100 space-y-3">
                      <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Plan Highlights:</p>
                      <ul className="space-y-2.5 text-xs text-gray-700 font-medium">
                        {tier.features.map((f, i) => (
                          <li key={i} className="flex items-center gap-2.5">
                            <Check className="w-4 h-4 text-[#107A65] shrink-0" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <button
                    id={`lawyer-plan-btn-${tier.id}`}
                    onClick={() => navigate('/for-lawyers')}
                    className="w-full py-3.5 bg-[#0F2934] hover:bg-[#107A65] text-white font-bold rounded-xl text-xs transition-all shadow-sm cursor-pointer text-center block"
                  >
                    Select {tier.name} Plan
                  </button>
                </div>
              ))}
            </div>

            {/* Ethics Compliance Banner */}
            <div className="bg-[#0F2934] text-white rounded-2xl p-6 border border-white/10 max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-widest font-mono">Bar Ethics Compliance</span>
                <p className="text-xs text-gray-200">
                  HIDI never charges referral fees or commission splits. Lawyers pay flat directory subscription fees only.
                </p>
              </div>
              <button
                onClick={() => navigate('/for-lawyers')}
                className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs shrink-0 cursor-pointer"
              >
                Learn More
              </button>
            </div>
          </motion.div>
        )}

        {/* Global Transparency & FAQ Summary */}
        <div className="mt-16 pt-12 border-t border-gray-200/80 max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h4 className="text-base font-bold text-[#0F2934] font-display flex items-center justify-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#107A65]" />
              Frequently Asked Questions About Pricing
            </h4>
          </div>

          <div className="grid md:grid-cols-2 gap-6 text-xs text-gray-600">
            <div className="bg-white p-5 rounded-xl border border-gray-200/80 space-y-1.5">
              <h5 className="font-bold text-gray-900">Are there any recurring charges on single items?</h5>
              <p className="text-gray-500 leading-relaxed">No. Blueprint Unlocks ($49) and Insider Sessions ($119) are strictly one-time payments. You will never be enrolled in a hidden subscription without your consent.</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200/80 space-y-1.5">
              <h5 className="font-bold text-gray-900">Can I cancel my Pathway Subscription?</h5>
              <p className="text-gray-500 leading-relaxed">Yes, you can cancel your $79/mo subscription anytime with a single click in your Seeker dashboard settings. Access remains active until the end of your billing cycle.</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200/80 space-y-1.5">
              <h5 className="font-bold text-gray-900">How do Earners get paid?</h5>
              <p className="text-gray-500 leading-relaxed">Earners receive 70% of all booking and blueprint fees (70/30 revenue split), transferred weekly directly to their bank account, Wise, or Mobile Money wallet. HIDI handles payment processing and scheduling.</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200/80 space-y-1.5">
              <h5 className="font-bold text-gray-900">Is HIDI a career mentor marketplace?</h5>
              <p className="text-gray-500 leading-relaxed">Yes. You buy a specific blueprint or book 1-on-1 interview coaching with a verified earner — peer to peer career coaching, not a recorded cohort course.</p>
            </div>
            <div className="bg-white p-5 rounded-xl border border-gray-200/80 space-y-1.5">
              <h5 className="font-bold text-gray-900">Is lawyer monetization Bar-compliant?</h5>
              <p className="text-gray-500 leading-relaxed">Yes. In compliance with SRA (UK), Law Society (Canada), and international bar rules, HIDI charges flat listing fees ($149–$349/mo) and zero per-case referral commissions.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}


