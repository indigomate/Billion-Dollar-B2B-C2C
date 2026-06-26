import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  CheckCircle2, 
  Sparkles, 
  ArrowRight, 
  Copy, 
  Check, 
  DollarSign, 
  Briefcase, 
  Compass, 
  Users, 
  ShieldCheck, 
  Send,
  Layers,
  Award,
  Code,
  Zap,
  BarChart2,
  Calculator,
  Truck,
  Scale
} from 'lucide-react';
import { navigate } from '../App';

interface BlueprintTemplate {
  company: string;
  role: string;
  tag: string;
  salary: string;
  timeline: string;
  matchScore: number;
  steps: {
    title: string;
    badge: string;
    description: string;
    interactiveLabel: string;
    interactiveContent: React.ReactNode;
  }[];
}

export function InteractiveSandbox() {
  // Simulator state
  const [selectedTrack, setSelectedTrack] = useState<'Accounting' | 'Logistics' | 'Legal' | 'Engineering'>('Accounting');
  const [experience, setExperience] = useState<number>(5);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    setTimeout(() => setCopiedText(null), 2000);
  };

  // Data for the Interactive Timelines per track
  const tracksData: Record<'Accounting' | 'Logistics' | 'Legal' | 'Engineering', BlueprintTemplate> = {
    Accounting: {
      company: 'Deloitte',
      role: 'Senior Audit & Advisory Lead',
      tag: 'Finance & Compliance',
      salary: '$165,000 + Bonus',
      timeline: '21 Days (Sponsor Approved)',
      matchScore: 97,
      steps: [
        {
          title: 'The SOX-Compliance CV Alignment',
          badge: 'AUDIT BLUEPRINT',
          description: 'A structural revision highlighting Sarbanes-Oxley (SOX) audits and automated ledger reconciliation workflows instead of generic bookkeeping.',
          interactiveLabel: 'View Audit Keyword Pivot Map',
          interactiveContent: (
            <div className="space-y-3 font-mono text-[11px] text-gray-500 bg-gray-50 p-4 rounded-xl border border-gray-100">
              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-semibold text-gray-400">Standard Bookkeeper Phrase</span>
                <span className="font-semibold text-[#107A65]">HIDI Audit Pivot</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="line-through text-gray-400">"Did daily bank reconciliation..."</span>
                <span className="text-[#107A65] font-semibold">"Automated high-frequency ledger controls, reducing period-end close times by 35%..."</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="line-through text-gray-400">"Prepared client tax filings..."</span>
                <span className="text-[#107A65] font-semibold">"Structured multi-jurisdictional tax advisory templates for 14 enterprise clients..."</span>
              </div>
              <div className="text-[10px] text-gray-400 mt-2 italic">* This single audit-rigor alignment increased HR outreach rates by 4.1x.</div>
            </div>
          )
        },
        {
          title: 'Partner-Level Outreach Pitch',
          badge: 'NETWORKING',
          description: 'The cold message strategy used to connect directly with international tax and audit partners for priority referrals.',
          interactiveLabel: 'Copy Audit Pitch Template',
          interactiveContent: (
            <div className="relative bg-gray-900 text-gray-100 p-4 rounded-xl border border-gray-800 font-mono text-[11px] leading-relaxed">
              <div className="absolute right-3 top-3">
                <button 
                  onClick={() => handleCopy(
                    "Dear [Partner Name], I followed your recent thought leadership on ESG accounting disclosure hurdles. I recently led an automation project mapping statutory-to-GAAP ledger feeds for a $500M portfolio, cutting disclosure errors to zero. I've prepared a brief comparison outline of statutory compliance discrepancies and would love to share it with your team.",
                    'pitch_act'
                  )}
                  className="p-1.5 rounded-md hover:bg-gray-800 transition-colors text-gray-400 hover:text-white"
                >
                  {copiedText === 'pitch_act' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[#107A65] font-semibold mb-2">// Direct Value Advisory Pitch</p>
              <p className="text-gray-300">
                "Dear [Partner Name], I followed your ESG accounting writeup... I recently led statutory-to-GAAP ledger automation... [Click Copy to grab full sequence]"
              </p>
            </div>
          )
        },
        {
          title: 'Corporate Audit Case Review',
          badge: 'TECHNICAL INTERVIEW',
          description: 'Anonymized statutory reconciliation model blueprint shared during the final interview rounds.',
          interactiveLabel: 'Inspect Auditing Model',
          interactiveContent: (
            <div className="p-4 bg-white border border-gray-100 rounded-xl space-y-2">
              <span className="text-xs font-bold text-gray-900 block">The Audit Risk Verification Framework</span>
              <ul className="text-[11px] text-gray-500 list-disc list-inside space-y-1 font-medium">
                <li><span className="text-gray-900 font-semibold">Rigor:</span> Multi-entity GAAP-to-IFRS ledger consolidation maps.</li>
                <li><span className="text-gray-900 font-semibold">Control Spotting:</span> Checking segregation of duties (SoD) in high-risk journals.</li>
                <li><span className="text-gray-900 font-semibold">Variance Check:</span> Analytical procedures for quarterly variances &gt; 5%.</li>
              </ul>
            </div>
          )
        }
      ]
    },
    Logistics: {
      company: 'DHL Global',
      role: 'Supply Chain Operations Director',
      tag: 'Logistics & Fleet',
      salary: '$180,000 + Incentive',
      timeline: '15 Days (Direct Sponsor)',
      matchScore: 95,
      steps: [
        {
          title: 'The Multi-Modal Route CV Mod',
          badge: 'LOGISTICS CV',
          description: 'A resume transformation mapping customs clearance acceleration, terminal container metrics, and hub capacity limits.',
          interactiveLabel: 'Inspect Logistics Pivot Map',
          interactiveContent: (
            <div className="space-y-3 font-mono text-[11px] text-gray-500 bg-gray-50 p-4 rounded-xl border border-gray-100">
              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-semibold text-gray-400">Standard Fleet Manager</span>
                <span className="font-semibold text-[#107A65]">HIDI Logistics Pivot</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="line-through text-gray-400">"Managed warehouse deliveries..."</span>
                <span className="text-[#107A65] font-semibold">"Optimized multi-modal hub throughput by 22%, saving $1.4M in terminal demurrage..."</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="line-through text-gray-400">"Supervised freight dispatch..."</span>
                <span className="text-[#107A65] font-semibold">"Re-engineered cold-chain tracking SLA compliance from 91% to 99.4%..."</span>
              </div>
            </div>
          )
        },
        {
          title: 'Hub Operations Pitch',
          badge: 'NETWORKING',
          description: 'Proven cold pitch utilized to schedule informational calls with Regional Operations Directors.',
          interactiveLabel: 'Copy Logistics Pitch Template',
          interactiveContent: (
            <div className="relative bg-gray-900 text-gray-100 p-4 rounded-xl border border-gray-800 font-mono text-[11px] leading-relaxed">
              <div className="absolute right-3 top-3">
                <button 
                  onClick={() => handleCopy(
                    "Hi [Name], loved your regional terminal optimization metrics. I recently overhauled a container routing grid facing similar port congestion bottlenecks, reducing transit delay by 18 hours. I put together a brief outline detailing these cross-border customs mitigation protocols and would love to get your thoughts.",
                    'pitch_log'
                  )}
                  className="p-1.5 rounded-md hover:bg-gray-800 transition-colors text-gray-400 hover:text-white"
                >
                  {copiedText === 'pitch_log' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[#107A65] font-semibold mb-2">// High-Efficiency Fleet Pitch</p>
              <p className="text-gray-300">
                "Hi [Name], loved your regional terminal optimization metrics... Overhauled container routing under congestion... [Click Copy]"
              </p>
            </div>
          )
        },
        {
          title: 'Hub Capacity Optimization Case',
          badge: 'OPERATIONS SIM',
          description: 'Anonymized blueprint and metrics layout used to pass the distribution density case assessment.',
          interactiveLabel: 'View Capacity Framework',
          interactiveContent: (
            <div className="p-4 bg-white border border-gray-100 rounded-xl space-y-2">
              <span className="text-xs font-bold text-gray-900 block">The Demurrage & Bottleneck Strategy</span>
              <ul className="text-[11px] text-gray-500 list-disc list-inside space-y-1 font-medium">
                <li><span className="text-gray-900 font-semibold">Line Balancing:</span> Dynamic container staging rules to prevent forklift queuing.</li>
                <li><span className="text-gray-900 font-semibold">Cross-Docking:</span> Reducing terminal storage dwell times from 48 hours to 4 hours.</li>
                <li><span className="text-gray-900 font-semibold">Customs Queue:</span> Direct digital customs manifest pre-clearance loops.</li>
              </ul>
            </div>
          )
        }
      ]
    },
    Legal: {
      company: 'Clifford Chance',
      role: 'Senior Corporate Attorney',
      tag: 'M&A & Regulatory Advisory',
      salary: '$240,000 + Partner Track',
      timeline: '30 Days (Exceptional Endorsement)',
      matchScore: 96,
      steps: [
        {
          title: 'The Transactional Deal Sheet Mod',
          badge: 'LEGAL CV & PORTFOLIO',
          description: 'A resume transformation detailing cross-border transaction sizes, regulatory filings, and complex litigation outlines.',
          interactiveLabel: 'Inspect Deal Sheet Pivot',
          interactiveContent: (
            <div className="space-y-3 font-mono text-[11px] text-gray-500 bg-gray-50 p-4 rounded-xl border border-gray-100">
              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-semibold text-gray-400">Standard Associate CV</span>
                <span className="font-semibold text-[#107A65]">HIDI Legal Deal Pivot</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="line-through text-gray-400">"Wrote corporate contracts..."</span>
                <span className="text-[#107A65] font-semibold">"Drafted prospectus filings and merger clearances for three cross-border transactions exceeding $450M..."</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="line-through text-gray-400">"Conducted legal research..."</span>
                <span className="text-[#107A65] font-semibold">"Formulated antitrust defense briefs for major SEC investigations, securing zero-penalty compliance..."</span>
              </div>
            </div>
          )
        },
        {
          title: 'Managing Partner Referral Pitch',
          badge: 'NETWORKING',
          description: 'The cold outreach sequence sent directly to Senior Partners in target international practice groups.',
          interactiveLabel: 'Copy Legal Pitch Template',
          interactiveContent: (
            <div className="relative bg-gray-900 text-gray-100 p-4 rounded-xl border border-gray-800 font-mono text-[11px] leading-relaxed">
              <div className="absolute right-3 top-3">
                <button 
                  onClick={() => handleCopy(
                    "Dear [Partner Name], I read your analysis on cross-border merger clearance bottlenecks under recent FTC revisions. I recently compiled the antitrust prospectus guidelines for a $450M chemical merger and ran similar structural modeling. I've prepared a clean, 2-page briefing summarizing antitrust compliance steps and would appreciate sharing it with your team.",
                    'pitch_law'
                  )}
                  className="p-1.5 rounded-md hover:bg-gray-800 transition-colors text-gray-400 hover:text-white"
                >
                  {copiedText === 'pitch_law' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[#107A65] font-semibold mb-2">// Expert Legal Advisory Pitch</p>
              <p className="text-gray-300">
                "Dear [Partner Name], read your analysis on M&A clearance bottlenecks... I recently compiled prospectus compliance steps... [Click Copy]"
              </p>
            </div>
          )
        },
        {
          title: 'Antitrust Advisory Advisory Case',
          badge: 'PARTNER INTERVIEW',
          description: 'Structural regulatory assessment checklist utilized during Clifford Chance final board reviews.',
          interactiveLabel: 'View Advisory Framework',
          interactiveContent: (
            <div className="p-4 bg-white border border-gray-100 rounded-xl space-y-2">
              <span className="text-xs font-bold text-gray-900 block">The Multi-Jurisdictional Clearance Strategy</span>
              <ul className="text-[11px] text-gray-500 list-disc list-inside space-y-1 font-medium">
                <li><span className="text-gray-900 font-semibold">Filings Mapping:</span> Coordination of simultaneous HSR, EU Merger Control, and SAMR filings.</li>
                <li><span className="text-gray-900 font-semibold">Red-Flag Spotting:</span> Checking vertical integration conflicts and product overlap risks.</li>
                <li><span className="text-gray-900 font-semibold">Remedy Structuring:</span> Preparing carve-out asset disposal options.</li>
              </ul>
            </div>
          )
        }
      ]
    },
    Engineering: {
      company: 'Stripe',
      role: 'Staff Systems Architect',
      tag: 'Scale & Systems',
      salary: '$385,000 + Equity',
      timeline: '18 Days (Fast-Tracked)',
      matchScore: 98,
      steps: [
        {
          title: 'The ATS-Bypass CV Layout',
          badge: 'CV BLUEPRINT',
          description: 'Custom structural revision that highlighted distributed database migrations instead of generic engineering tasks.',
          interactiveLabel: 'View CV Keyword Alignment Map',
          interactiveContent: (
            <div className="space-y-3 font-mono text-[11px] text-gray-500 bg-gray-50 p-4 rounded-xl border border-gray-100">
              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-semibold text-gray-400">Standard Generic Phrase</span>
                <span className="font-semibold text-[#107A65]">HIDI Blueprint Pivot</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="line-through text-gray-400">"Managed database scaling..."</span>
                <span className="text-[#107A65] font-semibold">"Re-architected cross-sharded Postgres clusters (2.4M writes/sec)..."</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="line-through text-gray-400">"Wrote internal API endpoints..."</span>
                <span className="text-[#107A65] font-semibold">"Engineered idempotency-guaranteed event loops for checkout pipelines..."</span>
              </div>
              <div className="text-[10px] text-gray-400 mt-2 italic">* This single wording shift increased initial call rates by 3.2x.</div>
            </div>
          )
        },
        {
          title: 'The Outbound Referral Pitch',
          badge: 'NETWORKING',
          description: 'The precise cold outreach message sent to senior engineering partners that converted to immediate internal sponsorship.',
          interactiveLabel: 'Copy Proven Pitch Template',
          interactiveContent: (
            <div className="relative bg-gray-900 text-gray-100 p-4 rounded-xl border border-gray-800 font-mono text-[11px] leading-relaxed">
              <div className="absolute right-3 top-3">
                <button 
                  onClick={() => handleCopy(
                    "Hey [Name], loved your writeup on Stripe's ledger migration. I recently led a zero-downtime Postgres shard splitting project that handled 2.4M peak writes/sec, and observed similar synchronization trade-offs. Would love to share our short slide deck and discuss how your current infrastructure handles event consistency.",
                    'pitch_eng'
                  )}
                  className="p-1.5 rounded-md hover:bg-gray-800 transition-colors text-gray-400 hover:text-white"
                >
                  {copiedText === 'pitch_eng' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[#107A65] font-semibold mb-2">// Direct Cold Value Loop</p>
              <p className="text-gray-300">
                "Hey [Name], loved your writeup on Stripe's ledger migration. I recently led a zero-downtime Postgres shard splitting project... [Click Copy to grab full sequence]"
              </p>
            </div>
          )
        },
        {
          title: 'System Design Case Prep',
          badge: 'SCREENING',
          description: 'Anonymized schematics of the distributed consensus diagram shared during the 2nd stage panel review.',
          interactiveLabel: 'Inspect Technical Schematics',
          interactiveContent: (
            <div className="p-4 bg-white border border-gray-100 rounded-xl space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-xs font-bold text-gray-900 uppercase">Interactive Architectural Blueprint</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center text-xs sm:text-[10px] font-mono">
                <div className="p-3 sm:p-2.5 bg-gray-50 border border-gray-100 rounded-lg flex sm:flex-col items-center sm:justify-center justify-between px-4 sm:px-2">
                  <span className="font-semibold text-gray-800">Edge Proxy</span>
                  <span className="text-gray-400 sm:mt-1 font-medium">Nginx + L4</span>
                </div>
                <div className="p-3 sm:p-2.5 bg-[#107A65]/10 border border-[#107A65]/20 rounded-lg text-[#107A65] font-semibold flex sm:flex-col items-center sm:justify-center justify-between px-4 sm:px-2">
                  <span>Consensus</span>
                  <span className="text-[#107A65]/80 sm:mt-1 font-medium">Raft Engine</span>
                </div>
                <div className="p-3 sm:p-2.5 bg-gray-50 border border-gray-100 rounded-lg flex sm:flex-col items-center sm:justify-center justify-between px-4 sm:px-2">
                  <span className="font-semibold text-gray-800">Write-Log</span>
                  <span className="text-gray-400 sm:mt-1 font-medium">RocksDB SSD</span>
                </div>
              </div>
              <p className="text-[11px] text-gray-500 leading-relaxed font-medium">
                Insiders recommend leading with <span className="text-gray-900 font-semibold">stateful log consensus details</span> to skip generic system-design checklists.
              </p>
            </div>
          )
        }
      ]
    }
  };

  const currentTemplate = tracksData[selectedTrack];

  // Live Match Engine math
  const calculatedSalary = selectedTrack === 'Engineering' 
    ? 150000 + experience * 30000 
    : selectedTrack === 'Accounting' 
    ? 100000 + experience * 16000 
    : selectedTrack === 'Logistics' 
    ? 110000 + experience * 18000 
    : 130000 + experience * 25000;

  const calculatedRating = Math.min(99, 70 + (experience * 3) + (selectedTrack === 'Engineering' ? 5 : 2));

  return (
    <section className="py-20 md:py-28 px-4 sm:px-6 lg:px-8 bg-white border-b border-gray-100 relative overflow-hidden">
      {/* Editorial subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:40px_40px]" />
      
      <div className="max-w-7xl mx-auto relative z-10">
        
        {/* Header section */}
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#107A65]/10 border border-[#107A65]/20 mb-4">
            <Sparkles className="w-3.5 h-3.5 text-[#107A65]" />
            <span className="text-[11px] font-bold tracking-wider text-[#107A65] uppercase">Interactive Blueprint Simulator</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-gray-900 font-display mb-5 leading-tight">
            How Insiders Win. <br /> Test Your Pathway Instantly.
          </h2>
          <p className="text-base sm:text-lg text-gray-500 font-medium">
            Unlike static job boards, HIDI connects you directly to the concrete blueprint that secured the placement. Simulate your track below to see live evidence.
          </p>
        </div>

        {/* Multi-column dashboard-style panel */}
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          
          {/* LEFT: Pathway Calculator / Controller (Lg: 4cols) */}
          <div className="lg:col-span-4 space-y-6">
            <div className="flex flex-col justify-between bg-white rounded-3xl border border-gray-100 p-6 sm:p-8 hover:shadow-2xl transition-all duration-500 relative group overflow-hidden">
              {/* Ambient subtle glow on hover */}
              <div className="absolute -inset-px bg-gradient-to-br from-[#107A65]/10 via-transparent to-emerald-500/5 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
              
              <div className="relative z-10">
                <div className="flex items-center gap-4 mb-10">
                  <div className="w-11 h-11 rounded-2xl bg-[#107A65]/10 text-[#107A65] flex items-center justify-center font-bold shadow-inner">
                    <Compass className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-[10px] font-bold text-[#107A65] uppercase tracking-[0.2em] leading-none mb-1.5">Interactive Match Engine</h3>
                    <h4 className="text-lg font-bold text-gray-900 tracking-tight">Pathway Configurator</h4>
                  </div>
                </div>

                {/* Grid of tracks - More character */}
                <div className="space-y-4 mb-10">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">1. Target Specialization</label>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {([
                      { id: 'Accounting', label: 'Accounting & Finance', subtitle: 'Audit & Advisory', icon: Calculator },
                      { id: 'Logistics', label: 'Logistics & Ops', subtitle: 'Supply Chain', icon: Truck },
                      { id: 'Legal', label: 'Corporate Law', subtitle: 'M&A & Compliance', icon: Scale },
                      { id: 'Engineering', label: 'Engineering & Tech', subtitle: 'Systems Architect', icon: Code }
                    ] as const).map((track) => {
                      const TrackIcon = track.icon;
                      const isSelected = selectedTrack === track.id;
                      return (
                        <button
                          key={track.id}
                          onClick={() => {
                            setSelectedTrack(track.id);
                            setActiveStepIdx(0);
                          }}
                          className={`p-4 rounded-2xl text-left transition-all duration-300 border cursor-pointer flex flex-col justify-between relative overflow-hidden group/btn ${
                            isSelected 
                              ? 'bg-gray-900 border-gray-900 text-white shadow-xl shadow-gray-900/20' 
                              : 'bg-gray-50 border-transparent hover:border-gray-200 hover:bg-white text-gray-700'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full mb-3">
                            <div className={`p-2 rounded-xl transition-colors ${
                              isSelected ? 'bg-white/10 text-emerald-400' : 'bg-gray-200/50 text-gray-500 group-hover/btn:text-gray-900'
                            }`}>
                              <TrackIcon className="w-4 h-4" />
                            </div>
                            {isSelected && (
                              <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_10px_#107A65]" />
                            )}
                          </div>
                          
                          <div>
                            <h5 className="text-xs font-bold tracking-tight block">{track.label}</h5>
                            <span className={`text-[10px] block mt-0.5 font-medium ${
                              isSelected ? 'text-gray-400' : 'text-gray-400 group-hover/btn:text-gray-500'
                            }`}>
                              {track.subtitle}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Experience Slider */}
                <div className="space-y-5 mb-4">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">2. Seniority Level</label>
                    <span className="text-xs font-bold text-white bg-emerald-600 px-3 py-1 rounded-lg shadow-lg shadow-emerald-600/20">
                      {experience} {experience === 1 ? 'Year' : 'Years'}
                    </span>
                  </div>
                  
                  <div className="relative pt-2">
                    <input 
                      type="range" 
                      min="1" 
                      max="12" 
                      value={experience} 
                      onChange={(e) => setExperience(parseInt(e.target.value))}
                      className="w-full h-2 bg-gray-100 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                    />
                    <div className="flex justify-between text-[9px] font-bold text-gray-400 mt-3 tracking-widest uppercase opacity-60">
                      <span>Junior</span>
                      <span>Mid-Level</span>
                      <span>Staff+</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Simulated Live Output card - Redesigned to look extremely high-fidelity */}
            <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 space-y-6 relative overflow-hidden shadow-2xl">
              <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
              
              <div className="flex justify-between items-center border-b border-white/5 pb-4">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-emerald-500" />
                  Live Valuation
                </span>
                <span className="inline-flex items-center gap-2 text-[9px] font-bold text-emerald-400 bg-emerald-400/10 border border-emerald-400/20 px-2.5 py-1 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  MATCH VERIFIED
                </span>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="border-b sm:border-b-0 sm:border-r border-white/5 pb-4 sm:pb-0 sm:pr-4">
                  <span className="text-[10px] font-bold text-gray-500 block uppercase tracking-widest mb-2">Est. Package</span>
                  <span className="text-xl lg:text-2xl font-bold text-white font-display flex items-baseline tracking-tight">
                    <DollarSign className="w-4 lg:w-5 h-4 lg:h-5 text-emerald-500 shrink-0 mr-0.5" />
                    {calculatedSalary.toLocaleString()}<span className="text-[10px] lg:text-xs text-gray-500 font-normal ml-1">/yr</span>
                  </span>
                </div>
                <div className="sm:pl-2">
                  <span className="text-[10px] font-bold text-gray-500 block uppercase tracking-widest mb-2">Confidence</span>
                  <span className="text-xl lg:text-2xl font-bold text-emerald-500 font-display tracking-tight">
                    {calculatedRating}%
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <button 
                  onClick={() => navigate(`/signup?role=seeker&track=${selectedTrack.toLowerCase()}&exp=${experience}`)}
                  className="w-full bg-white text-gray-900 py-4 px-6 rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-emerald-400 hover:text-white transition-all duration-300 flex items-center justify-center gap-3 shadow-xl group cursor-pointer"
                >
                  Acquire Matching Blueprints
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Live Timeline & Blueprint Inspector (Lg: 8cols) */}
          <div className="lg:col-span-8 bg-gray-900 text-white rounded-3xl border border-gray-800 p-6 sm:p-10 flex flex-col justify-between hover:shadow-2xl transition-all duration-500 relative group/blueprint">
            {/* Background design accents for desktop character */}
            <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none hidden lg:block">
              <Layers className="w-64 h-64 rotate-12" />
            </div>

            <div className="relative z-10">
              {/* Header */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between border-b border-white/5 pb-8 mb-8 gap-6">
                <div className="flex items-center gap-5">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shadow-inner">
                    <Layers className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="text-[10px] font-bold text-emerald-400 uppercase tracking-[0.2em]">{currentTemplate.company} Blueprint</h4>
                      <span className="text-[10px] font-mono text-gray-500 bg-white/5 px-2 py-0.5 rounded border border-white/5">BP-{selectedTrack.substring(0,3).toUpperCase()}-{(experience * 100).toString().padStart(4, '0')}</span>
                    </div>
                    <p className="text-xl font-bold text-white tracking-tight">{currentTemplate.role}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="bg-white/5 border border-white/10 p-3 rounded-2xl min-w-[120px]">
                    <span className="text-[9px] font-bold text-gray-500 block uppercase tracking-widest mb-1">Total Result</span>
                    <span className="text-sm font-bold text-white block">
                      {currentTemplate.salary}
                    </span>
                  </div>
                  <div className="hidden sm:block bg-white/5 border border-white/10 p-3 rounded-2xl min-w-[120px]">
                    <span className="text-[9px] font-bold text-gray-500 block uppercase tracking-widest mb-1">Timeline</span>
                    <span className="text-sm font-bold text-white block">
                      {currentTemplate.timeline}
                    </span>
                  </div>
                </div>
              </div>

              <p className="text-xs text-gray-400 font-medium leading-relaxed mb-6">
                Click on the chronological nodes below to inspect the exact materials, pitches, and frameworks used during this placement.
              </p>

              {/* Horizontal / Vertical Timeline Nodes */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                {currentTemplate.steps.map((step, idx) => {
                  const isActive = activeStepIdx === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => setActiveStepIdx(idx)}
                      className={`relative py-3.5 px-4 rounded-xl border text-left cursor-pointer transition-all duration-200 group flex sm:flex-col justify-between items-center sm:items-start gap-3 sm:gap-2 ${
                        isActive 
                          ? 'bg-white/[0.08] border-[#1ABC9C] text-white shadow-md' 
                          : 'bg-white/[0.02] border-white/5 hover:bg-white/5 text-gray-400 hover:text-gray-100 hover:border-white/10'
                      }`}
                    >
                      {/* Left side / Top side info */}
                      <div className="flex flex-row sm:items-center sm:justify-between w-full gap-1.5 justify-between">
                        <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                          isActive 
                            ? 'bg-[#1ABC9C]/10 text-[#1ABC9C]' 
                            : 'bg-white/5 text-gray-400'
                        }`}>
                          {step.badge}
                        </span>
                        
                        {/* Interactive Dot or Check */}
                        <div className="hidden sm:flex items-center justify-center">
                          {isActive ? (
                            <div className="w-4 h-4 rounded-full bg-[#1ABC9C]/10 flex items-center justify-center">
                              <div className="w-1.5 h-1.5 rounded-full bg-[#1ABC9C]" />
                            </div>
                          ) : (
                            <div className="w-1.5 h-1.5 rounded-full bg-white/20 group-hover:bg-white/40 transition-colors" />
                          )}
                        </div>
                      </div>

                      {/* Title */}
                      <div className="flex-1 w-full text-left">
                        <h5 className="text-[12px] sm:text-[11px] font-bold tracking-tight leading-snug sm:truncate text-white">
                          {step.title}
                        </h5>
                      </div>

                      {/* Active Indicator Arrow on mobile only */}
                      <div className="sm:hidden shrink-0">
                        {isActive ? (
                          <div className="w-5 h-5 rounded-full bg-[#1ABC9C]/10 flex items-center justify-center text-[#1ABC9C]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </div>
                        ) : (
                          <div className="w-5 h-5 rounded-full bg-white/5 flex items-center justify-center text-gray-500">
                            <ArrowRight className="w-3 h-3" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Dynamic step content details */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-6">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStepIdx}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <div>
                      <span className="text-[9px] font-bold text-[#1ABC9C] uppercase tracking-widest">{currentTemplate.steps[activeStepIdx].badge} Details</span>
                      <h4 className="text-sm font-bold text-white mt-1">{currentTemplate.steps[activeStepIdx].title}</h4>
                      <p className="text-xs text-gray-400 mt-1.5 leading-relaxed font-medium">
                        {currentTemplate.steps[activeStepIdx].description}
                      </p>
                    </div>

                    <div className="border-t border-white/5 pt-3">
                      {currentTemplate.steps[activeStepIdx].interactiveContent}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            {/* Simulated Live Rating */}
            <div className="flex items-center justify-between bg-white/[0.02] border border-white/5 rounded-xl px-4 py-3 text-xs text-gray-400">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#1ABC9C]" />
                <span>Success Rating: <strong className="text-white">{currentTemplate.matchScore}% Perfect Score</strong></span>
              </div>
              <button 
                onClick={() => navigate('/signup?role=seeker')}
                className="text-[#1ABC9C] hover:text-white font-semibold flex items-center gap-1 hover:translate-x-1 transition-all"
              >
                Inspect Full Pathway <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

        </div>

        {/* Feature Highlights beneath Sandbox */}
        <div className="grid md:grid-cols-3 gap-10 mt-20 pt-20 border-t border-gray-100">
          <div className="flex gap-6 items-start group">
            <div className="w-14 h-14 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0 group-hover:bg-white group-hover:shadow-lg group-hover:shadow-gray-900/5 transition-all duration-300">
              <Award className="w-6 h-6 text-gray-900" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-gray-900 uppercase tracking-[0.15em] mb-2">Insiders Verified</h4>
              <p className="text-sm text-gray-500 font-medium leading-relaxed">
                Every blueprint matches a real-world placement backed by vetted employment and contract proofs.
              </p>
            </div>
          </div>
          <div className="flex gap-6 items-start group">
            <div className="w-14 h-14 rounded-2xl bg-[#107A65]/5 border border-[#107A65]/10 flex items-center justify-center shrink-0 group-hover:bg-white group-hover:shadow-lg group-hover:shadow-[#107A65]/10 transition-all duration-300">
              <Send className="w-6 h-6 text-[#107A65]" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-gray-900 uppercase tracking-[0.15em] mb-2">Direct Outbound Outlines</h4>
              <p className="text-sm text-gray-500 font-medium leading-relaxed">
                Stop submitting to cold portals. Use exact messaging frameworks proven with technical decision makers.
              </p>
            </div>
          </div>
          <div className="flex gap-6 items-start group">
            <div className="w-14 h-14 rounded-2xl bg-[#0F2934]/5 border border-[#0F2934]/10 flex items-center justify-center shrink-0 group-hover:bg-white group-hover:shadow-lg group-hover:shadow-[#0F2934]/10 transition-all duration-300">
              <Layers className="w-6 h-6 text-[#0F2934]" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-gray-900 uppercase tracking-[0.15em] mb-2">Adaptive Vectors</h4>
              <p className="text-sm text-gray-500 font-medium leading-relaxed">
                Filter by geolocation, sponsor requirements, and years of experience to isolate your exact path.
              </p>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
