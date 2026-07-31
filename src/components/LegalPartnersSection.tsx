import React from 'react';
import { motion } from 'motion/react';
import { Scale, ShieldCheck, CheckCircle2, ArrowRight, Building, Lock } from 'lucide-react';
import { navigate } from '../App';
import { LEGAL_COMPLIANCE_NOTICE } from '../data/corridors';

const SAMPLE_LAWYER_PARTNERS = [
  {
    name: 'Jenkins & Partners LLP',
    managingAttorney: 'Sarah Jenkins, Esq.',
    jurisdiction: 'United Kingdom (SRA Registered)',
    barNumber: 'SRA-628491',
    corridors: ['🇳🇬 🇰🇪 Nigeria / Kenya → 🇬🇧 UK'],
    visaRoutes: ['Skilled Worker Visa', 'Health & Care Worker Route'],
    badge: 'Verified SRA Solicitor'
  },
  {
    name: 'Apex Global Legal Group',
    managingAttorney: 'Kofi Mensah, LL.M.',
    jurisdiction: 'Canada (Law Society of Ontario)',
    barNumber: 'LSO-884102',
    corridors: ['🇳🇬 🇬🇭 Nigeria / Ghana → 🇨🇦 Canada'],
    visaRoutes: ['Express Entry (Healthcare/Tech)', 'Provincial Nominee (PNP)'],
    badge: 'Verified LSO Attorney'
  },
  {
    name: 'Kruse & Associates Legal',
    managingAttorney: 'Dr. Michael Kruse',
    jurisdiction: 'Germany (Rechtsanwaltskammer Berlin)',
    barNumber: 'RAK-94021',
    corridors: ['🇰🇪 🇬🇭 Kenya / Ghana → 🇩🇪 Germany'],
    visaRoutes: ['EU Blue Card', 'Chancenkarte (Opportunity Card)'],
    badge: 'Verified RAK Rechtsanwalt'
  }
];

export function LegalPartnersSection() {
  return (
    <section className="py-20 bg-white border-y border-gray-100 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F2934] font-display">
              Get your visa filed correctly with licensed immigration counsel.
            </h2>
            
            <p className="text-base text-gray-500 font-normal leading-relaxed">
              We enforce a strict boundary: Earner mentors share personal relocation experience, while licensed Legal Partners handle legal advice and official visa filings across your corridor.
            </p>
          </div>

          <div className="shrink-0">
            <button
              onClick={() => navigate('/for-lawyers')}
              className="px-5 py-2.5 bg-gray-900 hover:bg-gray-800 text-white font-semibold rounded-xl text-xs transition-all flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <span>Join as Legal Partner</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Lawyer Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {SAMPLE_LAWYER_PARTNERS.map((partner) => (
            <div
              key={partner.name}
              className="bg-white rounded-2xl p-6 border border-gray-200 flex flex-col justify-between hover:border-gray-300 transition-all space-y-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <span className="text-xs font-semibold text-[#107A65]">
                    {partner.badge}
                  </span>
                  <span className="text-xs font-mono text-gray-500 font-medium">
                    {partner.barNumber}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-[#0F2934] font-display">{partner.name}</h3>
                  <p className="text-xs font-medium text-gray-600 mt-0.5">{partner.managingAttorney}</p>
                  <p className="text-xs text-gray-500 font-normal mt-0.5">{partner.jurisdiction}</p>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-gray-100">
                  <p className="text-[11px] font-semibold text-gray-400">Corridors Covered</p>
                  {partner.corridors.map(c => (
                    <p key={c} className="text-xs font-medium text-gray-800">
                      {c}
                    </p>
                  ))}
                </div>

                <div className="space-y-1">
                  <p className="text-[11px] font-semibold text-gray-400">Visa Routes</p>
                  <p className="text-xs text-gray-700 font-medium leading-relaxed">
                    {partner.visaRoutes.join(" · ")}
                  </p>
                </div>
              </div>

              <button
                onClick={() => navigate('/waitlist?role=legal_partner')}
                className="w-full py-2 bg-gray-50 hover:bg-gray-100 text-[#0F2934] border border-gray-200 font-semibold rounded-lg text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Consult Partner Directory</span>
                <ArrowRight className="w-3.5 h-3.5 text-gray-400" />
              </button>
            </div>
          ))}
        </div>

        {/* Regulatory Banner */}
        <div className="bg-[#0F2934] rounded-2xl p-6 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#107A65]/20 flex items-center justify-center text-emerald-400 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-white">Bar Ethics Compliant Platform</p>
              <p className="text-xs text-gray-300">
                HIDI operates strictly on a flat-fee subscription model for Legal Partners. We never charge per-referral commissions or engage in fee-splitting.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/for-lawyers')}
            className="shrink-0 text-xs font-bold text-emerald-300 hover:text-emerald-200 underline cursor-pointer"
          >
            Read Lawyer Compliance Terms →
          </button>
        </div>

      </div>
    </section>
  );
}
