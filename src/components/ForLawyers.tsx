import React from 'react';
import {
  Scale,
  ShieldCheck,
  CheckCircle2,
  Lock,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import { Header } from './Header';
import { Footer } from './Footer';
import { CORRIDORS, LEGAL_COMPLIANCE_NOTICE } from '../data/corridors';
import { CountryFlag } from './ui/CountryFlag';
import { LEGAL_PLANS, formatUsdFromCents } from '../config/pricing';
import { LEGAL_SIGNUP_LOCK_COPY, SIGNUP_LOCK_BADGE } from '../config/launch';

export function ForLawyers() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] font-sans text-[#0F2934]">
      <Header />

      <main className="flex-1 pt-24 pb-20">
        {/* Hero Section */}
        <section className="relative overflow-hidden px-4 sm:px-6 lg:px-8 py-16 lg:py-24 max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#107A65]/10 border border-[#107A65]/20 text-[#107A65] text-xs font-bold uppercase tracking-wider">
              <Scale className="w-4 h-4" />
              For Immigration Lawyers & Licensed Firms
            </div>
            
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-[#0F2934] leading-[1.15] font-display">
              Access pre-qualified candidates across <span className="text-[#107A65]">active migration corridors</span>
            </h1>

            <p className="text-base sm:text-lg text-gray-600 leading-relaxed font-normal">
              HIDI connects licensed immigration attorneys with African and diaspora professionals who have already cleared candidate screenings or secured job offers across UK, Canada, Germany, US, Australia, Gulf, and EU visa routes.
            </p>

            <div className="pt-4 flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-gray-500">
              <span className="flex items-center gap-1.5 px-3 py-1.5 bg-white rounded-lg border border-gray-200/80 shadow-xs">
                <ShieldCheck className="w-4 h-4 text-[#107A65]" />
                Strict Bar Ethics Compliant
              </span>
              <span className="flex items-center gap-1.5 px-3 py-1.5 bg-white rounded-lg border border-gray-200/80 shadow-xs">
                <Lock className="w-4 h-4 text-[#107A65]" />
                Flat Subscription (No Fee Splitting)
              </span>
              <span className="flex items-center gap-1.5 px-3 py-1.5 bg-white rounded-lg border border-gray-200/80 shadow-xs">
                <UserCheck className="w-4 h-4 text-[#107A65]" />
                Bar Registry Verified Badge
              </span>
            </div>
          </div>
        </section>

        {/* Bar Ethics Compliance Box */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 mb-16">
          <div className="bg-[#0F2934] rounded-2xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#107A65]/20 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Bar Ethics & Compliance Framework
                </div>
                <h3 className="text-xl font-bold font-display text-white">
                  Zero Referral Commissions — Strict Regulatory Compliance
                </h3>
                <p className="text-sm text-gray-300 leading-relaxed">
                  {LEGAL_COMPLIANCE_NOTICE.barEthicsRule} HIDI enforces a strict boundary: peer Earners provide personal experience only, while Legal Partners handle official legal counsel and filings.
                </p>
              </div>
              <span className="shrink-0 px-6 py-3.5 bg-white/10 text-white font-semibold rounded-xl text-sm">
                Partner applications · {SIGNUP_LOCK_BADGE}
              </span>
            </div>
          </div>
        </section>

        {/* Corridor Priority Coverage */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2934] font-display">
              Target Key Immigration Corridors
            </h2>
            <p className="text-sm text-gray-600">
              Position your firm in front of candidates navigating specific, high-demand visa pathways.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {CORRIDORS.map((c) => (
              <div key={c.id} className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-sm hover:shadow-md transition-all space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold px-3 py-1 bg-[#107A65]/10 text-[#107A65] rounded-full uppercase tracking-wider">
                    Corridor #{c.priority}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <CountryFlag isoOrName={c.originIso || c.origin} size="sm" />
                    <span className="text-gray-300 text-xs">→</span>
                    <CountryFlag isoOrName={c.destinationIso || c.destination} size="sm" />
                  </div>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-[#0F2934] font-display">
                    {c.origin} → {c.destination}
                  </h3>
                  <p className="text-xs font-semibold text-[#107A65] mt-1">{c.visaRoute}</p>
                </div>
                <p className="text-xs text-gray-600 leading-relaxed">
                  {c.description}
                </p>
                <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500 font-medium gap-2">
                  <span className="truncate">Category: {c.category}</span>
                  <span className="text-[#107A65] font-semibold shrink-0">Queue active</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Subscription Tiers for Legal Partners */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2934] font-display">
              Transparent Legal Partner Pricing Tiers
            </h2>
            <p className="text-sm text-gray-600">
              Simple flat monthly subscriptions. No hidden fees, no percentage splits.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Basic Partner */}
            <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-sm flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="inline-block px-3 py-1 bg-gray-100 text-gray-700 text-xs font-bold rounded-full uppercase">
                  Basic Partner
                </div>
                <div>
                  <span className="text-4xl font-extrabold text-[#0F2934] font-display">{formatUsdFromCents(LEGAL_PLANS.legal_solo.priceCents)}</span>
                  <span className="text-gray-500 text-sm font-medium"> / month</span>
                </div>
                <p className="text-xs text-gray-600">
                  Ideal for solo immigration practitioners focused on a single corridor.
                </p>
                <ul className="space-y-3 pt-4 border-t border-gray-100 text-xs text-gray-700 font-medium">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#107A65]" />
                    <span>Single Corridor Directory Listing</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#107A65]" />
                    <span>"Verified Legal Partner" Badge (upon bar check)</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#107A65]" />
                    <span>Direct Client Inquiry Routing</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#107A65]" />
                    <span>Lawyer Workspace Dashboard</span>
                  </li>
                </ul>
              </div>
              <a 
                href="#register-partner"
                className="w-full text-center py-3 bg-gray-900 hover:bg-gray-800 text-white font-semibold rounded-xl text-xs transition-all shadow-sm block"
              >
                Select Basic Listing
              </a>
            </div>

            {/* Featured Firm */}
            <div className="bg-white rounded-2xl p-8 border-2 border-[#107A65] shadow-lg flex flex-col justify-between space-y-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-[#107A65] text-white text-[10px] font-extrabold uppercase px-4 py-1 rounded-bl-xl tracking-wider">
                Recommended for Firms
              </div>
              <div className="space-y-4">
                <div className="inline-block px-3 py-1 bg-[#107A65]/10 text-[#107A65] text-xs font-bold rounded-full uppercase">
                  Featured Firm
                </div>
                <div>
                  <span className="text-4xl font-extrabold text-[#0F2934] font-display">{formatUsdFromCents(LEGAL_PLANS.legal_featured.priceCents)}</span>
                  <span className="text-gray-500 text-sm font-medium"> / month</span>
                </div>
                <p className="text-xs text-gray-600">
                  Built for boutique & full-service immigration law firms covering multiple visa routes.
                </p>
                <ul className="space-y-3 pt-4 border-t border-gray-100 text-xs text-gray-700 font-medium">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#107A65]" />
                    <span>Priority Multi-Corridor Directory Placement</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#107A65]" />
                    <span>Featured Partner Spotlight on Seeker Dashboards</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#107A65]" />
                    <span>Priority Inquiry Routing & Pipeline Stage Tracking</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#107A65]" />
                    <span>Dedicated Partner Success Manager</span>
                  </li>
                </ul>
              </div>
              <a 
                href="#register-partner"
                className="w-full text-center py-3 bg-[#107A65] hover:bg-[#107A65]/90 text-white font-semibold rounded-xl text-xs transition-all shadow-md block"
              >
                Apply for Featured Listing
              </a>
            </div>
          </div>
        </section>

        {/* Verification Requirements Section */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
          <div className="bg-white rounded-2xl p-8 border border-gray-200/80 shadow-sm space-y-6">
            <h3 className="text-xl font-bold text-[#0F2934] font-display flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-[#107A65]" />
              Our 3-Step Legal Verification Standard
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              <div className="space-y-2">
                <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center font-bold text-xs text-gray-900">
                  01
                </div>
                <h4 className="text-sm font-bold text-gray-900">Bar License Validation</h4>
                <p className="text-xs text-gray-500 leading-relaxed">
                  We cross-reference your submitted license number directly with official state or national bar registers (e.g., SRA for UK, Law Society for Canada).
                </p>
              </div>

              <div className="space-y-2">
                <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center font-bold text-xs text-gray-900">
                  02
                </div>
                <h4 className="text-sm font-bold text-gray-900">Jurisdiction Standing</h4>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Confirmation of active, good standing in your practice jurisdiction with no public disciplinary actions.
                </p>
              </div>

              <div className="space-y-2">
                <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center font-bold text-xs text-gray-900">
                  03
                </div>
                <h4 className="text-sm font-bold text-gray-900">Corridor Tagging</h4>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Your profile gets assigned verified corridor tags to ensure Seekers consult you for the exact visa category you specialize in.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Registration Form */}
        <section id="register-partner" className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
          <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-md space-y-4 text-center">
            <span className="inline-flex text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-gray-900 text-white">
              {SIGNUP_LOCK_BADGE}
            </span>
            <h3 className="text-2xl font-bold text-[#0F2934] font-display">
              Legal partner signup is temporarily locked
            </h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              {LEGAL_SIGNUP_LOCK_COPY} This page and the legal desk stay in the product.
            </p>
            <a
              href="/signup?role=seeker"
              className="inline-flex items-center justify-center px-5 py-2.5 bg-[#0F2934] text-white font-semibold rounded-xl text-xs"
            >
              Create a seeker account instead
            </a>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
