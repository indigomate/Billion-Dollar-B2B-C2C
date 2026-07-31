import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Scale, 
  ShieldCheck, 
  CheckCircle2, 
  UserCheck, 
  Clock, 
  FileText, 
  Globe, 
  MessageSquare, 
  ExternalLink,
  ChevronRight,
  Sparkles,
  Lock,
  Building,
  Menu
} from 'lucide-react';
import { UserProfile } from '../../types';
import { AccountSettings } from './AccountSettings';
import { CORRIDORS } from '../../data/corridors';

interface LawyerWorkspaceProps {
  profile: UserProfile;
  onMenuClick?: () => void;
  activeTab?: string;
  setActiveTab?: (tab: string) => void;
}

const INBOUND_SEEKER_INQUIRIES = [
  {
    id: 'inq-1',
    seekerName: 'Emmanuel O.',
    origin: '🇳🇬 Nigeria',
    destination: '🇬🇧 United Kingdom',
    visaRoute: 'Skilled Worker Visa (ISL - Healthcare)',
    stage: 'Blueprint Delivered',
    message: 'Looking for a solicitor to review my NHS Trust visa sponsorship documents and dependent visa paperwork.',
    date: 'Today, 10:14 AM'
  },
  {
    id: 'inq-2',
    seekerName: 'Grace A.',
    origin: '🇬🇭 Ghana',
    destination: '🇨🇦 Canada',
    visaRoute: 'Express Entry (STEM Category Draw)',
    stage: 'Application Submitted',
    message: 'Need legal representation for WES credential verification and ITA document submission to IRCC.',
    date: 'Yesterday'
  },
  {
    id: 'inq-3',
    seekerName: 'David K.',
    origin: '🇰🇪 Kenya',
    destination: '🇩🇪 Germany',
    visaRoute: 'EU Blue Card (Senior Developer)',
    stage: 'First Call Completed',
    message: 'Seeking advice on fast-tracked Blue Card processing and Anabin degree equivalence recognition.',
    date: '3 days ago'
  }
];

export function LawyerWorkspace({ profile, onMenuClick, activeTab: controlledTab, setActiveTab }: LawyerWorkspaceProps) {
  const [internalTab, setInternalTab] = useState<'inquiries' | 'corridors' | 'verification' | 'settings'>('inquiries');
  const activeTab = (controlledTab as typeof internalTab) || internalTab;
  const changeTab = (tab: typeof internalTab) => {
    setInternalTab(tab);
    setActiveTab?.(tab);
  };
  const onboarding = profile?.onboardingData || {};

  const barNumber = onboarding.barNumber || 'SRA-628491';
  const firmName = onboarding.firmName || 'Jenkins & Partners LLP';
  const jurisdiction = onboarding.jurisdiction || 'United Kingdom (SRA)';

  return (
    <div className="space-y-6 sm:space-y-8">
      
      {/* Mobile Header Bar */}
      <div className="flex items-center justify-between lg:hidden bg-white border border-gray-200 p-3.5 rounded-2xl shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <button 
            onClick={onMenuClick} 
            className="p-2 text-gray-900 hover:bg-gray-100 rounded-xl transition-colors shrink-0 cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-xs font-bold text-gray-900 truncate">Legal Partner Workspace</h2>
            <p className="text-[10px] text-gray-500 font-medium truncate">{firmName}</p>
          </div>
        </div>
        <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-700 font-bold text-[10px] rounded-full shrink-0">
          SRA Verified
        </span>
      </div>

      {/* Top Banner & Bar Verification Status */}
      <div className="bg-[#0F2934] rounded-2xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#107A65]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              Bar Registry Status: Verified Partner
            </div>
            
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">
              {firmName}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-300 font-medium">
              <span className="flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-emerald-400" />
                {jurisdiction}
              </span>
              <span className="flex items-center gap-1.5 font-mono">
                Bar No: {barNumber}
              </span>
              <span className="px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold uppercase text-[10px]">
                Featured Listing Active
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
            <div className="flex-1 sm:flex-initial p-4 bg-white/10 rounded-xl border border-white/10 text-center">
              <p className="text-2xl font-bold text-white font-display">14</p>
              <p className="text-[10px] text-gray-300 uppercase font-semibold tracking-wider">Active Inquiries</p>
            </div>
            <div className="flex-1 sm:flex-initial p-4 bg-white/10 rounded-xl border border-white/10 text-center">
              <p className="text-2xl font-bold text-emerald-400 font-display">100%</p>
              <p className="text-[10px] text-gray-300 uppercase font-semibold tracking-wider">Ethics Compliance</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 overflow-x-auto no-scrollbar max-w-full pb-0.5">
        <button
          onClick={() => changeTab('inquiries')}
          className={`pb-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'inquiries' 
              ? 'border-[#107A65] text-[#107A65]' 
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Inbound Seeker Inquiries ({INBOUND_SEEKER_INQUIRIES.length})
        </button>
        <button
          onClick={() => changeTab('corridors')}
          className={`pb-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'corridors' 
              ? 'border-[#107A65] text-[#107A65]' 
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Corridors & Visa Routes Covered
        </button>
        <button
          onClick={() => changeTab('verification')}
          className={`pb-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'verification' 
              ? 'border-[#107A65] text-[#107A65]' 
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Bar Ethics & Subscription Terms
        </button>
        <button
          onClick={() => changeTab('settings')}
          className={`pb-3 px-4 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'settings' 
              ? 'border-[#107A65] text-[#107A65]' 
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Account Settings
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'inquiries' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
            <span>Pre-screened candidates from your active immigration corridors</span>
            <span>Refreshed in real-time</span>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {INBOUND_SEEKER_INQUIRIES.map((inq) => (
              <div 
                key={inq.id}
                className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-xs hover:shadow-md transition-all space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#107A65]/10 flex items-center justify-center font-bold text-[#107A65] text-sm">
                      {inq.seekerName.charAt(0)}
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-[#0F2934]">{inq.seekerName}</h4>
                      <p className="text-xs text-gray-500">{inq.origin} → {inq.destination} ({inq.visaRoute})</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-full">
                      Pipeline Stage: {inq.stage}
                    </span>
                    <span className="text-xs text-gray-400 font-medium">{inq.date}</span>
                  </div>
                </div>

                <p className="text-xs text-gray-700 bg-gray-50 p-3.5 rounded-xl border border-gray-100 leading-relaxed font-normal">
                  "{inq.message}"
                </p>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button className="px-4 py-2 bg-[#107A65] hover:bg-[#107A65]/90 text-white font-semibold rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer">
                    <MessageSquare className="w-3.5 h-3.5" />
                    Accept Consultation Request
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'corridors' && (
        <div className="bg-white rounded-2xl p-6 border border-gray-200 space-y-6">
          <h3 className="text-lg font-bold text-[#0F2934] font-display">Active Visa Corridors</h3>
          <p className="text-xs text-gray-600">
            Your firm is currently listed and receiving consultation inquiries across these priority corridors:
          </p>

          <div className="space-y-3">
            {CORRIDORS.map((c) => (
              <div key={c.id} className="p-4 bg-gray-50 rounded-xl border border-gray-200 flex items-center justify-between text-xs gap-3">
                <div>
                  <p className="font-bold text-[#0F2934]">
                    <span className="mr-1">{c.originFlags}</span>
                    {c.origin}
                    <span className="mx-1 text-gray-400">→</span>
                    <span className="mr-1">{c.destinationFlag}</span>
                    {c.destination}
                  </p>
                  <p className="text-gray-500 mt-0.5">{c.visaRoute}</p>
                </div>
                <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded font-bold text-[10px] shrink-0">ACTIVE</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'verification' && (
        <div className="bg-white rounded-2xl p-6 border border-gray-200 space-y-6">
          <div className="flex items-center gap-3">
            <Lock className="w-6 h-6 text-[#107A65]" />
            <h3 className="text-lg font-bold text-[#0F2934] font-display">Flat Subscription & Bar Ethics Rules</h3>
          </div>

          <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-950 space-y-2">
            <p className="font-bold">Compliance Assurance:</p>
            <p className="leading-relaxed">
              HIDI strictly adheres to jurisdiction bar ethics guidelines. Your firm pays a predictable flat monthly subscription fee ($149/mo Basic or $349/mo Featured). HIDI never takes per-referral commissions, referral fees, or percentage fee splits.
            </p>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="bg-white rounded-2xl p-6 border border-gray-200">
          <AccountSettings userProfile={profile} />
        </div>
      )}

    </div>
  );
}
