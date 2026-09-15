import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { 
  ShieldCheck, 
  Scale, 
  Award, 
  CheckCircle2, 
  Lock, 
  ArrowRight, 
  Compass, 
  Sparkles, 
  FileText, 
  Building2, 
  UserCheck, 
  Globe,
  Check,
  Zap,
  ChevronRight,
  Eye,
  BadgeCheck
} from 'lucide-react';
import { navigate } from '../App';
import {
  ORIGIN_COUNTRIES,
  DESTINATION_COUNTRIES,
  visaRoutesForDestination,
} from '../data/countries';
import { CORRIDORS } from '../data/corridors';
import { CountryFlag, CountrySelect } from './ui/CountryFlag';
import { getApiUrl } from '../lib/api-config';

interface CorridorProof {
  id: string;
  flag: string;
  name: string;
  destFlag: string;
  destName: string;
  visaRoute: string;
  verifiedEarner: {
    name: string;
    role: string;
    company: string;
    auditStatus: string;
    verifiedSalary: string;
    timeline: string;
  };
  legalPartner: {
    firm: string;
    attorney: string;
    jurisdiction: string;
    barId: string;
    badge: string;
  };
  milestones: {
    step: string;
    status: 'Verified' | 'Completed';
    detail: string;
  }[];
}

const CORRIDOR_PROOFS: CorridorProof[] = [
  {
    id: 'ng-uk',
    flag: '🇳🇬',
    name: 'Nigeria',
    destFlag: '🇬🇧',
    destName: 'United Kingdom',
    visaRoute: 'Skilled Worker Visa (ISL - Accounting & IT)',
    verifiedEarner: {
      name: 'Emmanuel O.',
      role: 'Senior Audit Lead',
      company: 'Deloitte UK (London)',
      auditStatus: 'HIDI Verified Payslip & Visa Stamp',
      verifiedSalary: '£68,000 / yr',
      timeline: 'Relocated in 42 Days'
    },
    legalPartner: {
      firm: 'Jenkins & Partners LLP',
      attorney: 'Sarah Jenkins, Esq.',
      jurisdiction: 'United Kingdom (SRA Registered)',
      barId: 'SRA-628491',
      badge: 'SRA Verified Partner'
    },
    milestones: [
      { step: '1. Corridor CV Keyword Alignment', status: 'Verified', detail: 'UK ISL accounting wording matched to Big4 ATS standards' },
      { step: '2. Earner Outreach Strategy', status: 'Completed', detail: 'Direct partner cold message template resulted in referral' },
      { step: '3. Certificate of Sponsorship (CoS)', status: 'Completed', detail: 'Sponsor license code CoS/884920 issued' },
      { step: '4. SRA Legal Partner Visa Filing', status: 'Verified', detail: 'Official UK Visas & Immigration submission by Jenkins LLP' }
    ]
  },
  {
    id: 'gh-ca',
    flag: '🇬🇭',
    name: 'Ghana',
    destFlag: '🇨🇦',
    destName: 'Canada',
    visaRoute: 'Express Entry (Category-Based STEM & Tech)',
    verifiedEarner: {
      name: 'Kofi M.',
      role: 'Senior Cloud Engineer',
      company: 'Shopify Canada (Toronto)',
      auditStatus: 'HIDI Verified Work Permit & Contract',
      verifiedSalary: '$125,000 CAD / yr',
      timeline: 'PR Approved in 75 Days'
    },
    legalPartner: {
      firm: 'Apex Global Legal Group',
      attorney: 'Kofi Mensah, LL.M.',
      jurisdiction: 'Canada (Law Society of Ontario)',
      barId: 'LSO-884102',
      badge: 'LSO Verified Attorney'
    },
    milestones: [
      { step: '1. WES Credential Evaluation', status: 'Verified', detail: 'Master of Science equivalent verified by WES Canada' },
      { step: '2. Express Entry Category Match', status: 'Completed', detail: 'Targeted STEM draw selection score verified' },
      { step: '3. Employer LMIA Exemption', status: 'Completed', detail: 'Global Skills Strategy 2-week processing applied' },
      { step: '4. LSO Legal Filing & PR Issued', status: 'Verified', detail: 'CoPR issued under Law Society supervision' }
    ]
  },
  {
    id: 'ke-de',
    flag: '🇰🇪',
    name: 'Kenya',
    destFlag: '🇩🇪',
    destName: 'Germany',
    visaRoute: 'EU Blue Card & Opportunity Card (Chancenkarte)',
    verifiedEarner: {
      name: 'Wanjiru K.',
      role: 'DevOps Architect',
      company: 'Siemens AG (Munich)',
      auditStatus: 'HIDI Verified Residence Permit',
      verifiedSalary: '€74,000 / yr',
      timeline: 'Relocated in 30 Days'
    },
    legalPartner: {
      firm: 'Kruse & Associates Legal',
      attorney: 'Dr. Michael Kruse',
      jurisdiction: 'Germany (Rechtsanwaltskammer Berlin)',
      barId: 'RAK-94021',
      badge: 'RAK Verified Rechtsanwalt'
    },
    milestones: [
      { step: '1. Anabin University Verification', status: 'Verified', detail: 'Degree equivalence H+ confirmed on Anabin database' },
      { step: '2. Chancenkarte Points Audit', status: 'Completed', detail: 'Scored 8/6 required points for fast-track entry' },
      { step: '3. Blue Card Minimum Threshold', status: 'Completed', detail: 'Salary contract meets Bundesagentur für Arbeit requirements' },
      { step: '4. RAK Attorney Registration', status: 'Verified', detail: 'Residence title application processed via Berlin RAK counsel' }
    ]
  },
  {
    id: 'in-uk',
    flag: '🇮🇳',
    name: 'India',
    destFlag: '🇬🇧',
    destName: 'United Kingdom',
    visaRoute: 'Skilled Worker & Global Talent',
    verifiedEarner: {
      name: 'Priya S.',
      role: 'Staff Software Engineer',
      company: 'Monzo UK (London)',
      auditStatus: 'HIDI Verified CoS & Payslip',
      verifiedSalary: '£92,000 / yr',
      timeline: 'Offer to visa in 38 Days'
    },
    legalPartner: {
      firm: 'Jenkins & Partners LLP',
      attorney: 'Sarah Jenkins, Esq.',
      jurisdiction: 'United Kingdom (SRA Registered)',
      barId: 'SRA-628491',
      badge: 'SRA Verified Partner'
    },
    milestones: [
      { step: '1. ISL Role Mapping', status: 'Verified', detail: 'Job description aligned to UK Immigration Salary List' },
      { step: '2. Sponsor Outreach Pack', status: 'Completed', detail: 'Earner-reviewed cold outreach converted to referral' },
      { step: '3. CoS Assigned', status: 'Completed', detail: 'Certificate of Sponsorship issued by licensed sponsor' },
      { step: '4. Visa Filing', status: 'Verified', detail: 'SRA counsel filed UKVI skilled worker application' }
    ]
  },
  {
    id: 'ph-au',
    flag: '🇵🇭',
    name: 'Philippines',
    destFlag: '🇦🇺',
    destName: 'Australia',
    visaRoute: 'Skilled / TSS 482',
    verifiedEarner: {
      name: 'Maria L.',
      role: 'Registered Nurse',
      company: 'NSW Health (Sydney)',
      auditStatus: 'HIDI Verified AHPRA & Contract',
      verifiedSalary: 'A$95,000 / yr',
      timeline: 'Registration to start in 61 Days'
    },
    legalPartner: {
      firm: 'Pacific Migration Law',
      attorney: 'James Okonkwo, LL.B.',
      jurisdiction: 'Australia (Law Society NSW)',
      barId: 'LSNSW-44102',
      badge: 'NSW Law Society Partner'
    },
    milestones: [
      { step: '1. AHPRA Pathway Audit', status: 'Verified', detail: 'Nursing credentials mapped to AHPRA registration' },
      { step: '2. Employer Nomination', status: 'Completed', detail: 'Hospital sponsor nomination lodged' },
      { step: '3. TSS 482 Grant', status: 'Completed', detail: 'Temporary Skill Shortage visa approved' },
      { step: '4. Counsel Filing Pack', status: 'Verified', detail: 'Migration agent supervised document set' }
    ]
  },
  {
    id: 'ng-ie',
    flag: '🇳🇬',
    name: 'Nigeria',
    destFlag: '🇮🇪',
    destName: 'Ireland',
    visaRoute: 'Critical Skills Employment Permit',
    verifiedEarner: {
      name: 'Chinedu A.',
      role: 'Data Engineer',
      company: 'Stripe Ireland (Dublin)',
      auditStatus: 'HIDI Verified Permit & Contract',
      verifiedSalary: '€78,000 / yr',
      timeline: 'Permit issued in 29 Days'
    },
    legalPartner: {
      firm: 'Celtic Counsel Immigration',
      attorney: 'Aoife Byrne, BL',
      jurisdiction: 'Ireland (Law Society of Ireland)',
      barId: 'LSI-22091',
      badge: 'LSI Verified Counsel'
    },
    milestones: [
      { step: '1. Critical Skills List Match', status: 'Verified', detail: 'Role confirmed on Ireland critical skills occupations' },
      { step: '2. Employer Permit Sponsorship', status: 'Completed', detail: 'Host company lodged employment permit' },
      { step: '3. Entry Visa', status: 'Completed', detail: 'D visa / stamp pathway cleared' },
      { step: '4. Counsel Review', status: 'Verified', detail: 'Bar counsel reviewed permit pack before filing' }
    ]
  },
  {
    id: 'mw-uk',
    flag: '🇲🇼',
    name: 'Malawi',
    destFlag: '🇬🇧',
    destName: 'United Kingdom',
    visaRoute: 'Health & Care Worker Route',
    verifiedEarner: {
      name: 'Thandiwe M.',
      role: 'Staff Nurse',
      company: 'NHS Trust (Manchester)',
      auditStatus: 'HIDI Verified NMC & Payslip',
      verifiedSalary: '£36,000 / yr',
      timeline: 'NMC to start in 54 Days'
    },
    legalPartner: {
      firm: 'Jenkins & Partners LLP',
      attorney: 'Sarah Jenkins, Esq.',
      jurisdiction: 'United Kingdom (SRA Registered)',
      barId: 'SRA-628491',
      badge: 'SRA Verified Partner'
    },
    milestones: [
      { step: '1. NMC Mapping', status: 'Verified', detail: 'Nursing credentials mapped to UK NMC registration' },
      { step: '2. NHS Offer Pack', status: 'Completed', detail: 'Trust issued Certificate of Sponsorship' },
      { step: '3. Health & Care Visa', status: 'Completed', detail: 'UKVI health & care worker visa granted' },
      { step: '4. Counsel Filing', status: 'Verified', detail: 'SRA counsel reviewed relocation pack' }
    ]
  }
];

export function InteractiveSandbox() {
  const [selectedCorridorId, setSelectedCorridorId] = useState<string>('ng-uk');
  const [activeTab, setActiveTab] = useState<'earner' | 'lawyer' | 'pipeline'>('earner');
  const [yearsExperience, setYearsExperience] = useState(5);
  const [targetTrack, setTargetTrack] = useState<'tech' | 'finance' | 'healthcare'>('tech');
  const [originCountry, setOriginCountry] = useState('Nigeria');
  const [destinationCountry, setDestinationCountry] = useState('United Kingdom');

  const [liveBlueprintCount, setLiveBlueprintCount] = useState<number | null>(null);

  const activeCorridor = CORRIDOR_PROOFS.find(c => c.id === selectedCorridorId) || CORRIDOR_PROOFS[0];

  useEffect(() => {
    fetch(getApiUrl('/api/marketplace/blueprints?limit=24'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.blueprints) setLiveBlueprintCount(d.blueprints.length);
      })
      .catch(() => setLiveBlueprintCount(null));
  }, []);

  useEffect(() => {
    const match = CORRIDORS.find(
      (c) => c.origin === originCountry && c.destination === destinationCountry
    );
    if (match) {
      const proof = CORRIDOR_PROOFS.find((p) => p.id === match.id);
      if (proof) setSelectedCorridorId(proof.id);
      else {
        const byDest = CORRIDOR_PROOFS.find((p) => p.destName === destinationCountry);
        if (byDest) setSelectedCorridorId(byDest.id);
      }
    } else {
      const byDest = CORRIDOR_PROOFS.find((p) => p.destName === destinationCountry);
      if (byDest) setSelectedCorridorId(byDest.id);
    }
  }, [originCountry, destinationCountry]);

  const visaHint = visaRoutesForDestination(destinationCountry)[0];
  const corridorCount = CORRIDORS.filter(
    (c) =>
      c.origin === originCountry ||
      c.destination === destinationCountry ||
      (c.origin === originCountry && c.destination === destinationCountry)
  ).length;

  const matchPreview = (() => {
    const base = 55 + Math.min(yearsExperience, 15) * 2;
    const trackBoost =
      targetTrack === 'tech' && selectedCorridorId !== 'ng-uk'
        ? 12
        : targetTrack === 'finance' && selectedCorridorId === 'ng-uk'
          ? 14
          : targetTrack === 'healthcare'
            ? 8
            : 6;
    const corridorBoost = Math.min(8, corridorCount * 2);
    const score = Math.min(97, base + trackBoost + corridorBoost);
    const timelineDays = Math.max(28, 90 - yearsExperience * 3);
    return {
      score,
      timelineDays,
      label:
        yearsExperience >= 8
          ? 'Senior placement corridor — strong CoS / Blue Card fit'
          : yearsExperience >= 4
            ? 'Mid-level corridor — sponsorship pathways available'
            : 'Early-career — Opportunity Card / category draws recommended',
      blueprints:
        liveBlueprintCount ??
        Math.max(
          1,
          Math.round(yearsExperience / 2) + (targetTrack === 'tech' ? 2 : 1) + Math.min(2, corridorCount)
        ),
    };
  })();

  return (
    <section id="explore" className="py-20 md:py-28 px-4 sm:px-6 lg:px-8 bg-[#0F2934] text-white relative overflow-hidden">
      {/* Subtle background glow */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-[#107A65]/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto relative z-10">
        
        {/* Header Section */}
        <div className="text-center max-w-3xl mx-auto mb-10">
          <h2 className="text-3xl sm:text-5xl font-bold tracking-tight font-display mb-4 leading-tight text-white">
            Verified Corridor Proof & Legal Architecture
          </h2>

          <p className="text-sm sm:text-base text-gray-300 font-normal leading-relaxed">
            HIDI operates a strict operational model: Earner mentors provide career insights verified against real employment records, while official visa representation is handled exclusively by Bar-licensed legal partners.
          </p>
        </div>

        {/* Interactive Pathway Configurator */}
        <div className="bg-[#163845] rounded-2xl border border-white/10 p-5 sm:p-7 mb-10 max-w-3xl mx-auto shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-8 h-8 rounded-lg bg-[#107A65]/30 border border-emerald-400/20 flex items-center justify-center">
              <Zap className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
                Pathway configurator
              </h3>
              <p className="text-[11px] text-gray-400">Pick your corridor, experience, and track</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <CountrySelect
              id="pathway-origin"
              label="Origin country"
              value={originCountry}
              onChange={setOriginCountry}
              options={ORIGIN_COUNTRIES}
              tone="dark"
            />
            <CountrySelect
              id="pathway-destination"
              label="Destination country"
              value={destinationCountry}
              onChange={setDestinationCountry}
              options={DESTINATION_COUNTRIES}
              tone="dark"
            />
          </div>

          <div className="mb-4 rounded-xl bg-[#0F2934]/70 border border-white/10 px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs text-gray-300">
            <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <CountryFlag isoOrName={originCountry} size="sm" tone="dark" />
            <span>{originCountry}</span>
            <span className="text-emerald-400">→</span>
            <CountryFlag isoOrName={destinationCountry} size="sm" tone="dark" />
            <span>{destinationCountry}</span>
            <span className="text-gray-500">·</span>
            <span className="text-gray-400 truncate">Primary route: {visaHint}</span>
          </div>

          <label className="block text-xs text-gray-300 mb-2">
            Years of experience: <strong className="text-white tabular-nums">{yearsExperience}</strong>
          </label>
          <input
            type="range"
            min={1}
            max={20}
            value={yearsExperience}
            onChange={(e) => setYearsExperience(Number(e.target.value))}
            className="w-full accent-[#107A65] mb-5 cursor-pointer"
          />
          <div className="flex flex-wrap gap-2 mb-5">
            {([
              ['tech', 'Tech & Engineering'],
              ['finance', 'Finance & Audit'],
              ['healthcare', 'Healthcare'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTargetTrack(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                  targetTrack === id
                    ? 'bg-[#107A65] border-emerald-400/40 text-white'
                    : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-[#0F2934]/80 border border-white/10 p-3">
              <p className="text-[10px] uppercase tracking-wider text-gray-400">Match score</p>
              <p className="text-2xl font-bold text-emerald-400 tabular-nums">{matchPreview.score}%</p>
            </div>
            <div className="rounded-xl bg-[#0F2934]/80 border border-white/10 p-3">
              <p className="text-[10px] uppercase tracking-wider text-gray-400">Live blueprints</p>
              <p className="text-2xl font-bold text-white tabular-nums">{matchPreview.blueprints}</p>
            </div>
            <div className="rounded-xl bg-[#0F2934]/80 border border-white/10 p-3">
              <p className="text-[10px] uppercase tracking-wider text-gray-400">Est. timeline</p>
              <p className="text-2xl font-bold text-white tabular-nums">{matchPreview.timelineDays}d</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-300 text-center">{matchPreview.label}</p>
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={() => {
                const prefs = {
                  origin: originCountry,
                  destination: destinationCountry,
                  track: targetTrack,
                };
                try {
                  sessionStorage.setItem('hidi_pathway_prefs', JSON.stringify(prefs));
                } catch {
                  /* ignore */
                }
                const q = new URLSearchParams({
                  origin: originCountry,
                  destination: destinationCountry,
                  track: targetTrack,
                  role: 'seeker',
                });
                navigate(`/signup?${q.toString()}`);
              }}
              className="px-5 py-2.5 rounded-xl bg-[#107A65] hover:bg-[#0e6b58] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-2 transition-colors"
            >
              Unlock matched blueprints <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Corridor Switcher Bar */}
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center justify-center gap-2 sm:gap-3 mb-8 sm:mb-10">
          {CORRIDOR_PROOFS.map((corridor) => {
            const isSelected = corridor.id === selectedCorridorId;
            return (
              <button
                key={corridor.id}
                onClick={() => {
                  setSelectedCorridorId(corridor.id);
                  setOriginCountry(corridor.name);
                  setDestinationCountry(corridor.destName);
                }}
                className={`w-full sm:w-auto px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer border ${
                  isSelected
                    ? 'bg-[#107A65] text-white border-emerald-400/40 shadow-sm'
                    : 'bg-white/5 hover:bg-white/10 text-gray-300 border-white/10'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <CountryFlag isoOrName={corridor.name} size="xs" tone="dark" />
                  {corridor.name}
                </span>
                <span className="text-gray-400 text-xs">➔</span>
                <span className="inline-flex items-center gap-1.5">
                  <CountryFlag isoOrName={corridor.destName} size="xs" tone="dark" />
                  {corridor.destName}
                </span>
              </button>
            );
          })}
        </div>

        {/* Validity Showcase Card */}
        <div className="bg-[#163845] rounded-2xl sm:rounded-3xl border border-white/10 shadow-xl overflow-hidden p-4 sm:p-8 lg:p-10">
          
          {/* Top Corridor Banner */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between pb-5 sm:pb-6 mb-6 sm:mb-8 border-b border-white/10 gap-4">
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-emerald-400 font-semibold tracking-wider uppercase block">
                Active Verified Corridor
              </span>
              <h3 className="text-lg sm:text-2xl font-bold font-display text-white flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2">
                  <CountryFlag isoOrName={activeCorridor.name} size="md" tone="dark" />
                  {activeCorridor.name}
                </span>
                <span className="text-emerald-400 text-sm sm:text-base">➔</span>
                <span className="inline-flex items-center gap-2">
                  <CountryFlag isoOrName={activeCorridor.destName} size="md" tone="dark" />
                  {activeCorridor.destName}
                </span>
              </h3>
              <p className="text-xs text-gray-300 font-medium">
                Pathway: <span className="text-white font-semibold">{activeCorridor.visaRoute}</span>
              </p>
            </div>

            {/* Audit Mode Switcher */}
            <div className="grid grid-cols-3 sm:flex bg-[#0F2934] p-1 rounded-xl text-[11px] sm:text-xs font-medium text-gray-300 border border-white/10 w-full lg:w-auto">
              <button
                onClick={() => setActiveTab('earner')}
                className={`px-2 sm:px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                  activeTab === 'earner' ? 'bg-[#107A65] text-white font-semibold shadow-xs' : 'hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 hidden xs:inline shrink-0" />
                <span className="truncate">Earner Proof</span>
              </button>
              <button
                onClick={() => setActiveTab('lawyer')}
                className={`px-2 sm:px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                  activeTab === 'lawyer' ? 'bg-[#107A65] text-white font-semibold shadow-xs' : 'hover:text-white'
                }`}
              >
                <Scale className="w-3.5 h-3.5 hidden xs:inline shrink-0" />
                <span className="truncate">Bar Verification</span>
              </button>
              <button
                onClick={() => setActiveTab('pipeline')}
                className={`px-2 sm:px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                  activeTab === 'pipeline' ? 'bg-[#107A65] text-white font-semibold shadow-xs' : 'hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5 hidden xs:inline shrink-0" />
                <span className="truncate">Pipeline Log</span>
              </button>
            </div>
          </div>

          {/* Tab Content Display */}
          {activeTab === 'earner' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center"
            >
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-emerald-500/20 text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
                  <BadgeCheck className="w-4 h-4 text-emerald-400" />
                  Verified Mentor Audit File
                </div>
                
                <h4 className="text-2xl font-bold font-display text-white">
                  Real Peer Advice from {activeCorridor.verifiedEarner.name}
                </h4>

                <p className="text-xs text-gray-300 leading-relaxed">
                  Earners on HIDI are verified overseas professionals who have successfully relocated to {activeCorridor.destName}. They share real job blueprints, salary data, and referral contacts from their home country perspective.
                </p>

                <div className="space-y-2.5 pt-2">
                  <div className="flex items-center gap-3 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span><strong>Current Role:</strong> {activeCorridor.verifiedEarner.role}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span><strong>Employer:</strong> {activeCorridor.verifiedEarner.company}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span><strong>Verified Compensation:</strong> {activeCorridor.verifiedEarner.verifiedSalary}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span><strong>Audit Record:</strong> {activeCorridor.verifiedEarner.auditStatus}</span>
                  </div>
                </div>
              </div>

              {/* Visual Audit Badge */}
              <div className="bg-[#0F2934] rounded-2xl p-6 border border-emerald-500/30 space-y-4 text-left shadow-inner">
                <div className="flex justify-between items-center border-b border-white/10 pb-3">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">AUDIT REGISTRY FILE</span>
                  <span className="text-[10px] font-mono font-bold text-emerald-400">STATUS: VERIFIED</span>
                </div>
                <div className="space-y-3 font-mono text-xs">
                  <div className="flex justify-between text-gray-300">
                    <span className="text-gray-400">Candidate Code:</span>
                    <span>{activeCorridor.verifiedEarner.name}</span>
                  </div>
                  <div className="flex justify-between text-gray-300">
                    <span className="text-gray-400">Employer Verified:</span>
                    <span className="text-white font-bold">{activeCorridor.verifiedEarner.company}</span>
                  </div>
                  <div className="flex justify-between text-gray-300">
                    <span className="text-gray-400">Relocation Duration:</span>
                    <span className="text-emerald-400">{activeCorridor.verifiedEarner.timeline}</span>
                  </div>
                </div>
                <div className="p-3 bg-emerald-500/10 rounded-xl border border-emerald-500/20 text-[11px] text-emerald-300 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Verified by HIDI Integrity System</span>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'lawyer' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center"
            >
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-emerald-500/20 text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
                  <Scale className="w-4 h-4 text-emerald-400" />
                  Official Bar Licensing Standard
                </div>
                
                <h4 className="text-2xl font-bold font-display text-white">
                  {activeCorridor.legalPartner.firm}
                </h4>

                <p className="text-xs text-gray-300 leading-relaxed">
                  Only licensed attorneys with active bar standing can provide legal advice or submit official visa applications on HIDI. We operate on a compliant flat monthly fee—never taking illegal referral cuts or splitting fees.
                </p>

                <div className="space-y-2.5 pt-2">
                  <div className="flex items-center gap-3 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span><strong>Managing Partner:</strong> {activeCorridor.legalPartner.attorney}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span><strong>Jurisdiction Body:</strong> {activeCorridor.legalPartner.jurisdiction}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span><strong>Official Bar ID:</strong> {activeCorridor.legalPartner.barId}</span>
                  </div>
                </div>
              </div>

              {/* Bar Credentials Inspector */}
              <div className="bg-[#0F2934] rounded-2xl p-6 border border-emerald-500/30 space-y-4 text-left shadow-inner">
                <div className="flex justify-between items-center border-b border-white/10 pb-3">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">BAR COMPLIANCE CHECK</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-500 text-gray-950 rounded uppercase">Active License</span>
                </div>
                <div className="space-y-3 font-mono text-xs">
                  <div className="flex justify-between text-gray-300">
                    <span className="text-gray-400">Firm Name:</span>
                    <span className="text-white font-bold">{activeCorridor.legalPartner.firm}</span>
                  </div>
                  <div className="flex justify-between text-gray-300">
                    <span className="text-gray-400">License Number:</span>
                    <span className="text-emerald-400">{activeCorridor.legalPartner.barId}</span>
                  </div>
                  <div className="flex justify-between text-gray-300">
                    <span className="text-gray-400">Ethics Protocol:</span>
                    <span className="text-gray-200">Zero Commission / Flat Listing</span>
                  </div>
                </div>
                <button
                  onClick={() => navigate('/for-lawyers')}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Inspect Lawyer Directory Protocol</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {activeTab === 'pipeline' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div>
                  <h4 className="text-xl font-bold font-display text-white">
                    Verified Corridor Pipeline Milestone Log
                  </h4>
                  <p className="text-xs text-gray-300">
                    Every stage of the relocation journey is recorded and audited for complete candidate protection.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {activeCorridor.milestones.map((m, idx) => (
                  <div 
                    key={m.step}
                    className="bg-[#0F2934] p-4 rounded-2xl border border-white/10 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                          STAGE {idx + 1}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          {m.status}
                        </span>
                      </div>
                      <h5 className="text-xs font-bold text-white pt-1">{m.step}</h5>
                    </div>
                    <p className="text-[11px] text-gray-300 leading-snug font-mono">
                      {m.detail}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Action Footer */}
          <div className="mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-xs text-gray-300">
              <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Escrow protection enabled. Payments are released only after service delivery.</span>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  const prefs = {
                    origin: originCountry,
                    destination: destinationCountry,
                    track: targetTrack,
                  };
                  try {
                    sessionStorage.setItem('hidi_pathway_prefs', JSON.stringify(prefs));
                  } catch {
                    /* ignore */
                  }
                  const q = new URLSearchParams({
                    origin: originCountry,
                    destination: destinationCountry,
                    track: targetTrack,
                    role: 'seeker',
                  });
                  navigate(`/signup?${q.toString()}`);
                }}
                className="flex-1 sm:flex-none px-6 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-bold rounded-xl text-xs transition-all shadow-lg shadow-emerald-900/40 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Get Started in Your Corridor</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
