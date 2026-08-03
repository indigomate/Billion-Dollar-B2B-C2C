import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Scale, 
  ShieldCheck, 
  CheckCircle2, 
  Globe, 
  FileText, 
  ArrowRight, 
  Briefcase, 
  Lock, 
  UserCheck, 
  Sparkles,
  Building,
  AlertCircle
} from 'lucide-react';
import { Header } from './Header';
import { Footer } from './Footer';
import { Helmet } from './Helmet';
import { CORRIDORS, LEGAL_COMPLIANCE_NOTICE } from '../data/corridors';
import { joinWaitlist } from '../lib/db-service';
import { navigate } from '../App';
import { CountryFlag } from './ui/CountryFlag';

export function ForLawyers() {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [firmName, setFirmName] = useState('');
  const [barNumber, setBarNumber] = useState('');
  const [jurisdiction, setJurisdiction] = useState('UK');
  const [selectedCorridors, setSelectedCorridors] = useState<string[]>(['ng-ke-uk']);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleCorridorToggle = (id: string) => {
    if (selectedCorridors.includes(id)) {
      if (selectedCorridors.length > 1) {
        setSelectedCorridors(selectedCorridors.filter(c => c !== id));
      }
    } else {
      setSelectedCorridors([...selectedCorridors, id]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !fullName || !barNumber || !firmName) {
      setError('Please complete all required fields including Bar License Number.');
      return;
    }
    setError('');
    setIsSubmitting(true);

    try {
      await joinWaitlist({
        email,
        full_name: fullName,
        role: 'legal_partner',
        firm_name: firmName,
        bar_number: barNumber,
        jurisdiction: jurisdiction,
        corridor_id: selectedCorridors.join(',')
      });
      setIsSuccess(true);
    } catch (err) {
      console.error(err);
      setError('Registration failed. Please check your network and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] font-sans text-[#0F2934]">
      <Helmet 
        title="Legal Partners Directory | HIDI Immigration Counsel Platform"
        description="Connect with pre-qualified African professionals seeking visa filings and legal immigration counsel across UK, Canada, and Germany corridors."
      />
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
              <a 
                href="#register-partner"
                className="shrink-0 px-6 py-3.5 bg-[#107A65] hover:bg-[#107A65]/90 text-white font-semibold rounded-xl text-sm transition-all shadow-md flex items-center gap-2"
              >
                Apply as Legal Partner <ArrowRight className="w-4 h-4" />
              </a>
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
                  <span className="text-4xl font-extrabold text-[#0F2934] font-display">$149</span>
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
                  <span className="text-4xl font-extrabold text-[#0F2934] font-display">$349</span>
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
          <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-md space-y-6">
            <div className="text-center space-y-2">
              <h3 className="text-2xl font-bold text-[#0F2934] font-display">
                Apply to Join the Legal Partner Network
              </h3>
              <p className="text-xs text-gray-500">
                Complete your firm details below for priority onboarding and verification.
              </p>
            </div>

            {isSuccess ? (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-6 bg-emerald-50 rounded-xl border border-emerald-200 text-center space-y-4"
              >
                <div className="w-12 h-12 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-lg font-bold text-emerald-950">Application Received</h4>
                <p className="text-xs text-emerald-800 leading-relaxed max-w-md mx-auto">
                  Thank you, <strong>{fullName}</strong>. Our legal compliance team will verify your bar registration details (<strong>{barNumber}</strong>) and email you at <strong>{email}</strong> within 24 hours.
                </p>
                <button
                  onClick={() => navigate('/waitlist')}
                  className="px-5 py-2.5 bg-[#107A65] text-white font-semibold rounded-xl text-xs hover:bg-[#107A65]/90 transition-all shadow-sm"
                >
                  View General Waitlist
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Full Name / Managing Attorney *
                    </label>
                    <input 
                      type="text" 
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Attorney Sarah Jenkins"
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#107A65]/20 focus:border-[#107A65]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Professional Work Email *
                    </label>
                    <input 
                      type="email" 
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="sjenkins@jenkinsimmigration.com"
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#107A65]/20 focus:border-[#107A65]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Law Firm Name *
                    </label>
                    <input 
                      type="text" 
                      required
                      value={firmName}
                      onChange={(e) => setFirmName(e.target.value)}
                      placeholder="e.g. Jenkins & Partners Legal LLP"
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#107A65]/20 focus:border-[#107A65]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Bar License / Registration No. *
                    </label>
                    <input 
                      type="text" 
                      required
                      value={barNumber}
                      onChange={(e) => setBarNumber(e.target.value)}
                      placeholder="e.g. SRA-628491 or NYBAR-49102"
                      className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#107A65]/20 focus:border-[#107A65]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Primary Jurisdiction Standing *
                  </label>
                  <select
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#107A65]/20 focus:border-[#107A65]"
                  >
                    <option value="UK (Solicitor / Barrister - SRA / BSB)">United Kingdom (SRA / BSB)</option>
                    <option value="Canada (Law Society / ICCRC / CICC)">Canada (Law Society / CICC)</option>
                    <option value="United States (State Bar)">United States (State Bar)</option>
                    <option value="Germany (Rechtsanwalt / RAK)">Germany (Rechtsanwaltskammer)</option>
                    <option value="Nigeria (Nigerian Bar Association)">Nigeria (NBA)</option>
                    <option value="Kenya (Law Society of Kenya)">Kenya (LSK)</option>
                    <option value="Ghana (Ghana Bar Association)">Ghana (GBA)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-2">
                    Target Immigration Corridors Covered *
                  </label>
                  <div className="space-y-2">
                    {CORRIDORS.map(c => (
                      <label 
                        key={c.id} 
                        className={`flex items-center justify-between p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                          selectedCorridors.includes(c.id) 
                            ? 'bg-[#107A65]/5 border-[#107A65] text-[#0F2934]' 
                            : 'bg-gray-50 border-gray-200 text-gray-600'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input 
                            type="checkbox"
                            checked={selectedCorridors.includes(c.id)}
                            onChange={() => handleCorridorToggle(c.id)}
                            className="rounded text-[#107A65] focus:ring-[#107A65] shrink-0"
                          />
                          <CountryFlag isoOrName={c.originIso || c.origin} size="xs" />
                          <span className="font-semibold truncate">{c.origin} → {c.destination}</span>
                          <CountryFlag isoOrName={c.destinationIso || c.destination} size="xs" />
                        </div>
                        <span className="text-[10px] text-gray-400 font-medium">{c.visaRoute}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 bg-[#107A65] hover:bg-[#107A65]/90 text-white font-semibold rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <span>Verifying Bar Data...</span>
                    ) : (
                      <>
                        <span>Submit Legal Partner Application</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>

                <p className="text-[10px] text-gray-400 text-center leading-relaxed">
                  By submitting, you confirm that you are authorized to practice law in your claimed jurisdiction and agree to HIDI's Flat Subscription Partner Terms.
                </p>
              </form>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
