import React, { useState, useMemo, useEffect } from 'react';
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
  Scale,
  Search,
  X,
  Sliders,
  ArrowUpRight,
  Info
} from 'lucide-react';
import { navigate } from '../App';
import { fetchAllActiveBlueprints, IntakeBlueprint } from '../lib/db-service';

export interface Blueprint {
  id: string;
  company: string;
  role: string;
  category: 'Tech' | 'Finance' | 'Ops' | 'Law' | 'Product' | string;
  tag: string;
  baseSalary: number; // to adjust dynamically based on experience
  timeline: string;
  matchScore: number;
  experienceMin?: number;
  experienceMax?: number;
  steps: {
    title: string;
    badge: string;
    description: string;
    interactiveLabel: string;
    interactiveContent: React.ReactNode;
  }[];
}

function mapCategory(raw?: string): Blueprint['category'] {
  const value = (raw || '').toLowerCase();
  if (value.includes('finance') || value.includes('account')) return 'Finance';
  if (value.includes('law') || value.includes('legal')) return 'Law';
  if (value.includes('ops') || value.includes('logistic') || value.includes('consult')) return 'Ops';
  if (value.includes('product')) return 'Product';
  if (value.includes('tech') || value.includes('engineer') || value.includes('software')) return 'Tech';
  return raw || 'Tech';
}

function liveBlueprintToSandbox(b: IntakeBlueprint): Blueprint {
  const min = b.experience_min ?? 0;
  const max = b.experience_max ?? 20;
  return {
    id: b.blueprint_id,
    company: b.company_name || 'Insider Company',
    role: b.role_title,
    category: mapCategory(b.category),
    tag: b.destination_country ? `${b.destination_country} Track` : 'Live Marketplace',
    baseSalary: 90000 + (b.token_price || 15) * 4000,
    timeline: 'Marketplace Match',
    matchScore: Math.min(99, 78 + Math.round((max - min) / 2)),
    experienceMin: min,
    experienceMax: max,
    steps: [
      {
        title: 'Verified Career Blueprint',
        badge: 'LIVE ASSET',
        description: `Insider pathway materials for ${b.role_title}${b.company_name ? ` at ${b.company_name}` : ''}.`,
        interactiveLabel: 'Open Blueprint Preview',
        interactiveContent: (
          <div className="space-y-2 text-xs text-gray-600 bg-gray-50 p-4 rounded-xl border border-gray-100">
            <p className="font-semibold text-gray-900">{b.role_title}</p>
            <p>Company: {b.company_name || 'Redacted / Anonymized'}</p>
            <p>Destination: {b.destination_country || 'Global'}</p>
            <p>Experience band: {min}–{max} years</p>
            {b.blueprint_document_url ? (
              <a href={b.blueprint_document_url} target="_blank" rel="noreferrer" className="text-[#107A65] font-bold underline">
                View uploaded document
              </a>
            ) : (
              <p className="text-gray-400">Document unlocks after purchase.</p>
            )}
          </div>
        ),
      },
    ],
  };
}

export function InteractiveSandbox() {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [experience, setExperience] = useState<number>(5);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string>('stripe-staff');
  const [liveBlueprints, setLiveBlueprints] = useState<Blueprint[]>([]);
  const [liveStatus, setLiveStatus] = useState<'idle' | 'loading' | 'ready' | 'fallback'>('idle');

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    setTimeout(() => setCopiedText(null), 2000);
  };

  useEffect(() => {
    let cancelled = false;
    setLiveStatus('loading');
    fetchAllActiveBlueprints()
      .then((rows) => {
        if (cancelled) return;
        const mapped = rows.map(liveBlueprintToSandbox);
        setLiveBlueprints(mapped);
        setLiveStatus(mapped.length ? 'ready' : 'fallback');
        if (mapped.length && !mapped.some(b => b.id === selectedBlueprintId)) {
          setSelectedBlueprintId(mapped[0].id);
        }
      })
      .catch(() => {
        if (!cancelled) setLiveStatus('fallback');
      });
    return () => { cancelled = true; };
  }, []);

  // Preloaded rich high-fidelity blueprint profiles
  const predefinedBlueprints: Blueprint[] = useMemo(() => [
    {
      id: 'stripe-staff',
      company: 'Stripe',
      role: 'Staff Systems Architect',
      category: 'Tech',
      tag: 'Scale & Databases',
      baseSalary: 230000,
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
            <div className="relative bg-gray-50 text-gray-800 p-3.5 rounded-xl border border-gray-200/60 font-mono text-[11px] leading-relaxed">
              <div className="absolute right-3 top-3">
                <button 
                  onClick={() => handleCopy(
                    "Hey [Name], loved your writeup on Stripe's ledger migration. I recently led a zero-downtime Postgres shard splitting project that handled 2.4M peak writes/sec, and observed similar synchronization trade-offs. Would love to share our short slide deck and discuss how your current infrastructure handles event consistency.",
                    'pitch_eng'
                  )}
                  className="p-1.5 rounded-md hover:bg-gray-200/60 transition-colors text-gray-500 hover:text-gray-900 cursor-pointer"
                >
                  {copiedText === 'pitch_eng' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-emerald-700 font-semibold mb-1">// Direct Cold Value Loop</p>
              <p className="text-gray-600">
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
    },
    {
      id: 'deloitte-audit',
      company: 'Deloitte',
      role: 'Senior Audit & Advisory Lead',
      category: 'Finance',
      tag: 'Finance & Compliance',
      baseSalary: 110000,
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
            <div className="relative bg-gray-50 text-gray-800 p-3.5 rounded-xl border border-gray-200/60 font-mono text-[11px] leading-relaxed">
              <div className="absolute right-3 top-3">
                <button 
                  onClick={() => handleCopy(
                    "Dear [Partner Name], I followed your recent thought leadership on ESG accounting disclosure hurdles. I recently led an automation project mapping statutory-to-GAAP ledger feeds for a $500M portfolio, cutting disclosure errors to zero. I've prepared a brief comparison outline of statutory compliance discrepancies and would love to share it with your team.",
                    'pitch_act'
                  )}
                  className="p-1.5 rounded-md hover:bg-gray-200/60 transition-colors text-gray-500 hover:text-gray-900 cursor-pointer"
                >
                  {copiedText === 'pitch_act' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-emerald-700 font-semibold mb-1">// Direct Value Advisory Pitch</p>
              <p className="text-gray-600">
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
    {
      id: 'dhl-logistics',
      company: 'DHL Global',
      role: 'Supply Chain Operations Director',
      category: 'Ops',
      tag: 'Logistics & Fleet',
      baseSalary: 120000,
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
            <div className="relative bg-gray-50 text-gray-800 p-3.5 rounded-xl border border-gray-200/60 font-mono text-[11px] leading-relaxed">
              <div className="absolute right-3 top-3">
                <button 
                  onClick={() => handleCopy(
                    "Hi [Name], loved your regional terminal optimization metrics. I recently overhauled a container routing grid facing similar port congestion bottlenecks, reducing transit delay by 18 hours. I put together a brief outline detailing these cross-border customs mitigation protocols and would love to get your thoughts.",
                    'pitch_log'
                  )}
                  className="p-1.5 rounded-md hover:bg-gray-200/60 transition-colors text-gray-500 hover:text-gray-900 cursor-pointer"
                >
                  {copiedText === 'pitch_log' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-emerald-700 font-semibold mb-1">// High-Efficiency Fleet Pitch</p>
              <p className="text-gray-600">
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
    {
      id: 'clifford-legal',
      company: 'Clifford Chance',
      role: 'Senior Corporate Attorney',
      category: 'Law',
      tag: 'M&A & Regulatory',
      baseSalary: 160000,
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
            <div className="relative bg-gray-50 text-gray-800 p-3.5 rounded-xl border border-gray-200/60 font-mono text-[11px] leading-relaxed">
              <div className="absolute right-3 top-3">
                <button 
                  onClick={() => handleCopy(
                    "Dear [Partner Name], I read your analysis on cross-border merger clearance bottlenecks under recent FTC revisions. I recently compiled the antitrust prospectus guidelines for a $450M chemical merger and ran similar structural modeling. I've prepared a clean, 2-page briefing summarizing antitrust compliance steps and would appreciate sharing it with your team.",
                    'pitch_law'
                  )}
                  className="p-1.5 rounded-md hover:bg-gray-200/60 transition-colors text-gray-500 hover:text-gray-900 cursor-pointer"
                >
                  {copiedText === 'pitch_law' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-emerald-700 font-semibold mb-1">// Expert Legal Advisory Pitch</p>
              <p className="text-gray-600">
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
    {
      id: 'google-ai',
      company: 'Google',
      role: 'Staff Software Engineer (AI Systems)',
      category: 'Tech',
      tag: 'AI TPU Infrastructure',
      baseSalary: 250000,
      timeline: '14 Days (Fast-Tracked)',
      matchScore: 99,
      steps: [
        {
          title: 'The L8 AI Systems Architecture CV',
          badge: 'AI CV BLUEPRINT',
          description: 'Structuring experience around TPU pipeline scaling, high-frequency GPU layout optimizations, and parameter-efficient fine-tuning.',
          interactiveLabel: 'View AI CV Alignment Map',
          interactiveContent: (
            <div className="space-y-3 font-mono text-[11px] text-gray-500 bg-gray-50 p-4 rounded-xl border border-gray-100">
              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-semibold text-gray-400">Traditional ML Phrase</span>
                <span className="font-semibold text-[#107A65]">HIDI TPU Scale Pivot</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="line-through text-gray-400">"Wrote deep learning code..."</span>
                <span className="text-[#107A65] font-semibold">"Re-architected distributed training feeds on TPU v5p clusters, accelerating throughput by 2.4x..."</span>
              </div>
            </div>
          )
        },
        {
          title: 'Director-Level Mutual Value Pitch',
          badge: 'NETWORKING',
          description: 'Bypassing recruiters by sharing a concise structural breakdown of speculative TPU serving bottlenecks directly with engineering directors.',
          interactiveLabel: 'Copy Speculative Serving Pitch',
          interactiveContent: (
            <div className="relative bg-gray-50 text-gray-800 p-3.5 rounded-xl border border-gray-200/60 font-mono text-[11px] leading-relaxed">
              <div className="absolute right-3 top-3">
                <button 
                  onClick={() => handleCopy(
                    "Dear [Director Name], loved your team's analysis on flash-attention memory efficiency. I recently implemented a zero-overhead speculative decoding loop which cut model serving latency by 18% on equivalent H100 hosts. I compiled our operational metrics and memory profiling cards and would love to share them.",
                    'pitch_google'
                  )}
                  className="p-1.5 rounded-md hover:bg-gray-200/60 transition-colors text-gray-500 hover:text-gray-900 cursor-pointer"
                >
                  {copiedText === 'pitch_google' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-emerald-700 font-semibold mb-1">// Speculative TPU Serving Pitch</p>
              <p className="text-gray-600">
                "Dear [Director Name], loved your flash-attention analysis... speculative decoding loop cut latency by 18%... [Click Copy]"
              </p>
            </div>
          )
        },
        {
          title: 'Model-Parallelism Case Review',
          badge: 'SYSTEMS PANEL',
          description: 'Passing the Google systems panel by detailing megatron-style tensor slicing and host-to-device memory pipelines.',
          interactiveLabel: 'View Model Topology Map',
          interactiveContent: (
            <div className="p-4 bg-white border border-gray-100 rounded-xl space-y-2 text-gray-700">
              <span className="text-xs font-bold text-gray-900 block">TPU Ring-AllReduce Pipeline</span>
              <ul className="text-[11px] text-gray-500 list-disc list-inside space-y-1 font-medium">
                <li><span className="text-gray-900 font-semibold">Megatron Style:</span> Parallelizing feedforward weights via row-parallel blocks.</li>
                <li><span className="text-gray-900 font-semibold">Memory:</span> Bypassing PCIe host lanes using direct high-bandwidth memory (HBM3).</li>
              </ul>
            </div>
          )
        }
      ]
    },
    {
      id: 'amazon-pm',
      company: 'Amazon',
      role: 'Senior Product Manager (Growth)',
      category: 'Product',
      tag: 'Growth Funnels',
      baseSalary: 135000,
      timeline: '24 Days (Sponsor Approved)',
      matchScore: 96,
      steps: [
        {
          title: 'The Customer-Centric Resume Mod',
          badge: 'PRODUCT BLUEPRINT',
          description: 'Pivoting standard feature lists to highlight ownership metrics, PR/FAQ drafting, and funnel growth models.',
          interactiveLabel: 'Inspect PM Pivot Map',
          interactiveContent: (
            <div className="space-y-3 font-mono text-[11px] text-gray-500 bg-gray-50 p-4 rounded-xl border border-gray-100">
              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-semibold text-gray-400">Standard PM Phrase</span>
                <span className="font-semibold text-[#107A65]">HIDI Customer Obsession Pivot</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="line-through text-gray-400">"Wrote product specifications..."</span>
                <span className="text-[#107A65] font-semibold">"Authored the customer-centric PR/FAQ for the growth engine, generating $14M incremental pipeline..."</span>
              </div>
            </div>
          )
        },
        {
          title: 'STAR Leadership Principles Prep',
          badge: 'BEHAVIORAL CASE',
          description: 'Mapping specific metrics accomplishments to ownership, customer obsession, and dive deep guidelines.',
          interactiveLabel: 'Inspect Amazon Case Map',
          interactiveContent: (
            <div className="p-4 bg-white border border-gray-100 rounded-xl text-xs text-gray-600 space-y-2">
              <span className="font-bold text-gray-900 block">The Amazon Bar-Raiser Response Matrix</span>
              <p>Prepare stories strictly reflecting the customer working-backwards framework. Focus on raw data and metrics ownership over team-level credit.</p>
            </div>
          )
        }
      ]
    }
  ], [copiedText]);

  // Generative fallback function when user enters a custom query
  const generatedCustomBlueprint = useMemo(() => {
    if (!searchQuery) return null;
    
    // Check if searchQuery matches any of our preloaded items
    const query = searchQuery.toLowerCase().trim();
    const hasMatch = predefinedBlueprints.some(b => 
      b.role.toLowerCase().includes(query) || 
      b.company.toLowerCase().includes(query) || 
      b.category.toLowerCase().includes(query)
    );
    if (hasMatch) return null; // Let standard filters handle it

    // Format query nicely
    const capitalizedRole = query
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    const categories: Array<Blueprint['category']> = ['Tech', 'Finance', 'Ops', 'Law', 'Product'];
    const chosenCategory = categories[Math.abs(capitalizedRole.charCodeAt(0) || 0) % categories.length];
    const computedBase = 120000 + (experience * 15000);
    const score = Math.min(99, 75 + (experience * 2) + (capitalizedRole.length % 5));

    return {
      id: 'custom-generated',
      company: 'Top-Tier Venture',
      role: capitalizedRole,
      category: chosenCategory,
      tag: 'AI Custom Match',
      baseSalary: 120000,
      timeline: '14-21 Days (Priority)',
      matchScore: score,
      experienceMin: Math.max(1, experience - 2),
      experienceMax: Math.min(12, experience + 3),
      steps: [
        {
          title: `The ${capitalizedRole} CV Precision Pivot`,
          badge: 'RESUME BLUEPRINT',
          description: `A complete structural rewrite mapping your previous records into the exact high-value wording sequences demanded by recruiters hiring ${capitalizedRole} roles.`,
          interactiveLabel: 'Inspect CV Keyword Shift',
          interactiveContent: (
            <div className="space-y-3 font-mono text-[11px] text-gray-500 bg-gray-50 p-4 rounded-xl border border-gray-100">
              <div className="flex justify-between border-b border-gray-100 pb-2">
                <span className="font-semibold text-gray-400">Standard Generalist Line</span>
                <span className="font-semibold text-[#107A65]">HIDI Expert Wording</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="line-through text-gray-400">"Handled daily tasks and team alignment..."</span>
                <span className="text-[#107A65] font-semibold">"Re-engineered core performance metrics, securing a 34% drop in operational bottlenecks..."</span>
              </div>
            </div>
          )
        },
        {
          title: `Direct Outbound Referral Pitch`,
          badge: 'NETWORKING',
          description: `The precise cold outreach and value-proposition templates configured to connect directly with decision makers for senior ${capitalizedRole} openings.`,
          interactiveLabel: 'Copy Outbound Pitch Template',
          interactiveContent: (
            <div className="relative bg-gray-50 text-gray-800 p-3.5 rounded-xl border border-gray-200/60 font-mono text-[11px] leading-relaxed">
              <p className="text-emerald-700 font-semibold mb-1">// Value-First Partnership Loop</p>
              <p className="text-gray-600">
                "Dear [Name], loved your recent article on target sector scaling obstacles. I recently built an optimization blueprint mapping these exact variables for a similar enterprise, cutting failure rates by 24%. I've compiled these steps and would love to share it with your team."
              </p>
            </div>
          )
        },
        {
          title: `The ${capitalizedRole} Case Study Challenge`,
          badge: 'INTERVIEW PREP',
          description: 'A structural, high-conviction framework shared during board reviews to prove strategic competency and skip generic checksheets.',
          interactiveLabel: 'Inspect Case Model',
          interactiveContent: (
            <div className="p-4 bg-white border border-gray-100 rounded-xl space-y-2 text-gray-700">
              <span className="text-xs font-bold text-gray-900 block">The Operational Value Loop</span>
              <ul className="text-[11px] text-gray-500 list-disc list-inside space-y-1 font-medium">
                <li><span className="text-gray-900 font-semibold">Rigor:</span> Map complex workflows back to bottom-line profitability.</li>
                <li><span className="text-gray-900 font-semibold">Evidence:</span> Prove past scale accomplishments through anonymized blueprints.</li>
              </ul>
            </div>
          )
        }
      ]
    } as Blueprint;
  }, [searchQuery, experience]);

  // Combined list of blueprints including the generative custom fallback
  const catalogBlueprints = useMemo(() => {
    const withBands = predefinedBlueprints.map((b, i) => {
      if (b.experienceMin != null && b.experienceMax != null) return b;
      // Curated demos get seniority bands so the experience slider produces live filtering
      const band = i % 3;
      return {
        ...b,
        experienceMin: band === 0 ? 1 : band === 1 ? 4 : 8,
        experienceMax: band === 0 ? 5 : band === 1 ? 9 : 12,
      };
    });

    if (liveStatus === 'ready' && liveBlueprints.length > 0) {
      const keys = new Set(liveBlueprints.map(b => `${b.company}|${b.role}`.toLowerCase()));
      const demos = withBands.filter(
        b => !keys.has(`${b.company}|${b.role}`.toLowerCase())
      );
      return [...liveBlueprints, ...demos];
    }
    return withBands;
  }, [liveBlueprints, liveStatus, predefinedBlueprints]);

  const filteredBlueprints = useMemo(() => {
    let result = [...catalogBlueprints];

    // Filter by selected category tag
    if (selectedCategory !== 'All') {
      result = result.filter(b => b.category === selectedCategory);
    }

    // Filter by query (company / role / tag)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      result = result.filter(b => 
        b.role.toLowerCase().includes(query) || 
        b.company.toLowerCase().includes(query) || 
        b.tag.toLowerCase().includes(query)
      );
    }

    // Live experience-band filtering (years of experience slider)
    result = result.filter((b) => {
      const min = b.experienceMin ?? 0;
      const max = b.experienceMax ?? 20;
      return experience >= min && experience <= max;
    });

    // Append custom generated blueprint if available and query is typed
    if (generatedCustomBlueprint) {
      const min = generatedCustomBlueprint.experienceMin ?? 0;
      const max = generatedCustomBlueprint.experienceMax ?? 20;
      if (experience >= min && experience <= max) {
        result.unshift(generatedCustomBlueprint);
      }
    }

    return result;
  }, [catalogBlueprints, selectedCategory, searchQuery, generatedCustomBlueprint, experience]);

  // Current active blueprint template
  const currentBlueprint = useMemo(() => {
    // If we've selected the custom generated one
    if (selectedBlueprintId === 'custom-generated' && generatedCustomBlueprint) {
      return generatedCustomBlueprint;
    }
    // Find in catalog (live + curated)
    const found = catalogBlueprints.find(b => b.id === selectedBlueprintId);
    if (found) return found;
    // Fallback to first filtered or first preloaded
    return filteredBlueprints[0] || catalogBlueprints[0] || predefinedBlueprints[0];
  }, [selectedBlueprintId, catalogBlueprints, filteredBlueprints, generatedCustomBlueprint, predefinedBlueprints]);

  // Ensure activeStepIdx is within bounds when switching blueprints
  React.useEffect(() => {
    setActiveStepIdx(0);
  }, [currentBlueprint.id]);

  // Sync selection state to sessionStorage for PLG seamless onboarding
  React.useEffect(() => {
    if (currentBlueprint) {
      sessionStorage.setItem('hidi_sandbox_active_blueprint', JSON.stringify({
        id: currentBlueprint.id,
        role: currentBlueprint.role,
        company: currentBlueprint.company,
        category: currentBlueprint.category,
        tag: currentBlueprint.tag,
        baseSalary: Math.round(currentBlueprint.baseSalary * (1.0 + experience * 0.08)),
        experience: experience
      }));
    }
  }, [currentBlueprint, experience]);

  // Dynamically calculated financial metrics for the active blueprint
  const calculatedSalary = useMemo(() => {
    const scaleFactor = 1.0 + (experience * 0.08); // +8% per year
    return Math.round(currentBlueprint.baseSalary * scaleFactor);
  }, [currentBlueprint, experience]);

  const calculatedRating = useMemo(() => {
    return Math.min(99, currentBlueprint.matchScore + Math.floor(experience * 0.5));
  }, [currentBlueprint, experience]);

  return (
    <section className="py-20 md:py-28 px-4 sm:px-6 lg:px-8 bg-white border-b border-gray-100 relative overflow-hidden">
      {/* Editorial subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:40px_40px]" />
      
      <div className="max-w-7xl mx-auto relative z-10">
        
        {/* Header Section */}
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#107A65]/10 border border-[#107A65]/20 mb-4">
            <Sparkles className="w-3.5 h-3.5 text-[#107A65]" />
            <span className="text-[11px] font-bold tracking-wider text-[#107A65] uppercase">HIDI INTELLIGENT SEARCH HUB</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-gray-900 font-display mb-5 leading-tight">
            Find the Exact Blueprint. <br /> Copy the Insider Pathway.
          </h2>
          <p className="text-base sm:text-lg text-gray-500 font-medium">
            Stop guessing or applying to cold portals. Use our search tool to isolate the proven pathways, verified materials, and outreach templates that won real offers.
          </p>
        </div>

        {/* Dashboard Bento Board Layout - Static, No Unnecessary Animations, Clean and Minimalist */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT: Pathway search controller (Lg: 5cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div 
              className="bg-white rounded-3xl border border-gray-100 p-5 sm:p-6 shadow-[0_12px_40px_-15px_rgba(0,0,0,0.03)] relative overflow-hidden flex flex-col gap-5"
            >
              
              <div className="relative z-10">
                <div className="flex items-center gap-3.5 mb-5">
                  <div className="w-9 h-9 rounded-xl bg-[#107A65]/10 text-[#107A65] flex items-center justify-center font-bold">
                    <Compass className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-[9px] font-bold text-[#107A65] uppercase tracking-[0.2em] leading-none mb-1 shadow-none">Search Engine</h3>
                    <h4 className="text-base font-bold text-gray-900 tracking-tight">Pathway Finder</h4>
                  </div>
                </div>

                {/* Search input with icons */}
                <div className="space-y-2 mb-5">
                  <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block">1. Search Roles or Companies</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Search className="h-4 w-4 text-gray-400" />
                    </div>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        // If query changed and custom is selected, fall back
                        if (e.target.value === '') {
                          setSelectedBlueprintId('stripe-staff');
                        } else {
                          setSelectedBlueprintId('custom-generated');
                        }
                      }}
                      placeholder="Search (e.g., Stripe, Amazon, Deloitte...)"
                      className="w-full pl-10 pr-9 py-2.5 bg-gray-50 border border-gray-200/80 rounded-xl text-xs font-medium text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#107A65]/10 focus:border-[#107A65] transition-all"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedBlueprintId('stripe-staff');
                        }}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Popular / Category tags quick filter */}
                <div className="space-y-2 mb-5">
                  <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block">2. Industry Sector</label>
                  <div className="flex flex-wrap gap-1">
                    {['All', 'Tech', 'Finance', 'Ops', 'Law', 'Product'].map((cat) => {
                      const isActive = selectedCategory === cat;
                      return (
                        <button
                          key={cat}
                          onClick={() => {
                            setSelectedCategory(cat);
                            // Set first item in category as selected
                            const firstInCat = cat === 'All' 
                              ? catalogBlueprints[0]
                              : catalogBlueprints.find(b => b.category === cat);
                            if (firstInCat) {
                              setSelectedBlueprintId(firstInCat.id);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                            isActive 
                              ? 'bg-gray-900 text-white' 
                              : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Scrollable live matches selection */}
                <div className="space-y-2 mb-5">
                  <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block">3. Select Active Blueprint ({filteredBlueprints.length})</label>
                  <div className="space-y-1.5 max-h-[180px] overflow-y-auto pr-1">
                    {filteredBlueprints.map((bp) => {
                      const isSelected = bp.id === currentBlueprint.id;
                      const displaySalary = Math.round(bp.baseSalary * (1.0 + experience * 0.08));
                      return (
                        <button
                          key={bp.id}
                          onClick={() => {
                            setSelectedBlueprintId(bp.id);
                            if (bp.id === 'custom-generated') {
                              setSelectedBlueprintId('custom-generated');
                            }
                          }}
                          className={`w-full p-2.5 rounded-xl text-left border cursor-pointer transition-all flex items-center justify-between gap-2.5 ${
                            isSelected 
                              ? 'bg-gray-900 border-gray-900 text-white shadow-sm' 
                              : 'bg-gray-50 border-transparent hover:border-gray-200 hover:bg-white text-gray-700'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-[9px] shrink-0 ${
                              isSelected ? 'bg-white/10 text-white' : 'bg-gray-200/50 text-gray-600'
                            }`}>
                              {bp.company.substring(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <h5 className="text-[10px] font-bold group-hover:text-black line-clamp-1 flex items-center gap-1 flex-row">
                                <span className={isSelected ? 'text-white font-extrabold' : 'text-gray-900'}>{bp.role}</span>
                              </h5>
                              <span className={`text-[8px] font-bold tracking-tight block ${isSelected ? 'text-white/80' : 'text-[#107A65]'}`}>
                                {bp.company} • {bp.tag}
                              </span>
                            </div>
                          </div>
                          
                          <div className="text-right shrink-0">
                            <span className={`text-[10px] font-mono font-bold block ${isSelected ? 'text-white' : 'text-gray-900'}`}>
                              ${displaySalary.toLocaleString()}
                            </span>
                            <span className={`text-[7px] font-bold tracking-wider block uppercase ${isSelected ? 'text-white/70' : 'text-gray-400'}`}>
                              {bp.matchScore}% Score
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Experience & Seniority Slider */}
                <div className="space-y-3 pt-3 border-t border-gray-100">
                  <div className="flex justify-between items-center">
                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">4. Your Years of Experience</label>
                    <span className="text-[10px] font-bold text-white bg-[#107A65] px-2 py-0.5 rounded-md shadow-sm">
                      {experience} {experience === 1 ? 'Year' : 'Years'}
                    </span>
                  </div>
                  <p className="text-[9px] font-semibold text-gray-400">
                    {liveStatus === 'loading' && 'Syncing live marketplace blueprints…'}
                    {liveStatus === 'ready' && `Live catalog + curated paths · ${filteredBlueprints.length} match${filteredBlueprints.length === 1 ? '' : 'es'} at ${experience} yrs`}
                    {(liveStatus === 'fallback' || liveStatus === 'idle') && `${filteredBlueprints.length} matched blueprint${filteredBlueprints.length === 1 ? '' : 's'} for ${experience} yrs experience`}
                  </p>
                  
                  <div className="relative">
                    <input 
                      type="range" 
                      min="1" 
                      max="12" 
                      value={experience} 
                      onChange={(e) => setExperience(parseInt(e.target.value))}
                      className="w-full h-1.5 bg-gray-100 rounded-lg appearance-none cursor-pointer accent-[#107A65]"
                    />
                    <div className="flex justify-between text-[7px] font-bold text-gray-400 mt-1 tracking-widest uppercase opacity-70">
                      <span>Junior (1-3)</span>
                      <span>Mid-Level (4-7)</span>
                      <span>Staff+ (8-12)</span>
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* Valuation / Financial Math Card - Clean Light Theme */}
            <div 
              className="bg-gray-50 border border-gray-100 rounded-3xl p-5 space-y-4 relative overflow-hidden"
            >
              <div className="flex justify-between items-center border-b border-gray-200/50 pb-2.5">
                <span className="text-[9px] font-bold text-gray-500 uppercase tracking-[0.2em] flex items-center gap-1.5">
                  <BarChart2 className="w-3.5 h-3.5 text-[#107A65]" />
                  Live Estimated Package
                </span>
                <span className="inline-flex items-center gap-1.5 text-[8px] font-bold text-[#107A65] bg-[#107A65]/10 border border-[#107A65]/20 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#107A65]" />
                  CONFIDENCE: {calculatedRating}%
                </span>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="border-r border-gray-200/50 pr-2">
                  <span className="text-[8px] font-bold text-gray-400 block uppercase tracking-widest mb-0.5">Target Package</span>
                  <span className="text-lg font-bold text-gray-900 flex items-baseline tracking-tight">
                    <DollarSign className="w-3 h-3 text-[#107A65] shrink-0 mr-0.5" />
                    {calculatedSalary.toLocaleString()}<span className="text-[9px] text-gray-500 font-normal ml-0.5">/yr</span>
                  </span>
                </div>
                <div className="pl-1">
                  <span className="text-[8px] font-bold text-gray-400 block uppercase tracking-widest mb-0.5">Unlock Cost</span>
                  <span className="text-lg font-bold text-[#107A65] tracking-tight flex items-center">
                    FREE<span className="text-[8px] text-gray-500 font-normal ml-1">Beta Access</span>
                  </span>
                </div>
              </div>

              <div className="pt-0.5">
                <button 
                  onClick={() => navigate(`/signup?role=seeker&track=${currentBlueprint.category.toLowerCase()}&exp=${experience}&role_title=${encodeURIComponent(currentBlueprint.role)}`)}
                  className="w-full bg-[#107A65] text-white py-2.5 px-4 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-[#0c5d4d] transition-all flex items-center justify-center gap-1.5 shadow-sm group cursor-pointer"
                >
                  Acquire Blueprint Bundle
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Live Timeline & Blueprint Inspector (Lg: 7cols) - NEW minimalistic light theme, not too long, mobile-first */}
          <div 
            className="lg:col-span-7 bg-white text-gray-900 rounded-3xl border border-gray-100 p-5 sm:p-6 flex flex-col justify-between relative overflow-hidden shadow-sm"
          >
            <div className="relative z-10">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-100 pb-4 mb-4 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#107A65]/10 border border-[#107A65]/15 flex items-center justify-center text-[#107A65] shrink-0">
                    <Layers className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <h4 className="text-[8px] font-bold text-emerald-700 uppercase tracking-[0.2em] truncate">Verified {currentBlueprint.company} Blueprint</h4>
                      <span className="text-[7px] font-mono text-gray-400 bg-gray-50 px-1 py-0.5 rounded border border-gray-100 shrink-0">
                        BP-{currentBlueprint.category.substring(0,3).toUpperCase()}-{(experience * 100).toString().padStart(4, '0')}
                      </span>
                    </div>
                    <p className="text-base font-extrabold text-gray-900 tracking-tight truncate">{currentBlueprint.role}</p>
                  </div>
                </div>
                <div className="flex items-center shrink-0">
                  <div className="bg-gray-50 border border-gray-100 px-3 py-1.5 rounded-xl text-center">
                    <span className="text-[7px] font-bold text-gray-400 block uppercase tracking-widest leading-none mb-0.5">Timeline</span>
                    <span className="text-[11px] font-bold text-gray-800 block leading-none">
                      {currentBlueprint.timeline}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 mb-4">
                <p className="text-[11px] text-gray-500 font-medium leading-relaxed">
                  Select a step below to inspect verified materials and cold templates proven to win offers.
                </p>
                {currentBlueprint.id === 'custom-generated' && (
                  <span className="bg-[#107A65]/10 border border-[#107A65]/20 text-[#107A65] text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 flex items-center gap-0.5">
                    <Sparkles className="w-2.5 h-2.5" /> AI Custom
                  </span>
                )}
              </div>

              {/* Chronological Step Buttons - Minimalist & Compact */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
                {currentBlueprint.steps.map((step, idx) => {
                  const isActive = activeStepIdx === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => setActiveStepIdx(idx)}
                      className={`relative py-2 px-3 rounded-xl border text-left cursor-pointer transition-all duration-150 group flex sm:flex-col justify-between items-center sm:items-start gap-2 ${
                        isActive 
                          ? 'bg-[#107A65]/5 border-[#107A65] text-[#107A65] shadow-sm' 
                          : 'bg-gray-50/50 border-gray-100 hover:bg-gray-50 text-gray-600 hover:text-gray-900 hover:border-gray-200'
                      }`}
                    >
                      {/* Left / Top Badge */}
                      <div className="flex flex-row sm:items-center sm:justify-between w-full justify-between items-center">
                        <span className={`text-[7px] font-bold uppercase tracking-wider px-1 py-0.5 rounded ${
                          isActive 
                            ? 'bg-[#107A65]/10 text-[#107A65]' 
                            : 'bg-gray-200/50 text-gray-400'
                        }`}>
                          {step.badge}
                        </span>
                        
                        {/* Interactive Node Dot */}
                        <div className="hidden sm:flex items-center justify-center">
                          {isActive ? (
                            <div className="w-2.5 h-2.5 rounded-full bg-[#107A65]/20 flex items-center justify-center">
                              <div className="w-1.5 h-1.5 rounded-full bg-[#107A65]" />
                            </div>
                          ) : (
                            <div className="w-1.5 h-1.5 rounded-full bg-gray-200 group-hover:bg-gray-300 transition-colors" />
                          )}
                        </div>
                      </div>

                      {/* Title */}
                      <div className="flex-1 w-full text-left">
                        <h5 className="text-[10px] font-bold tracking-tight leading-snug sm:truncate text-gray-900">
                          {step.title}
                        </h5>
                      </div>

                      {/* Active Indicator Arrow for mobile */}
                      <div className="sm:hidden shrink-0">
                        {isActive ? (
                          <div className="w-4.5 h-4.5 rounded-full bg-[#107A65]/10 flex items-center justify-center text-[#107A65]">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                          </div>
                        ) : (
                          <div className="w-4.5 h-4.5 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
                            <ArrowRight className="w-2.5 h-2.5" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Dynamic step content details - Minimalist, static rendering */}
              <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 mb-4">
                <div className="space-y-3">
                  <div>
                    <span className="text-[8px] font-bold text-[#107A65] uppercase tracking-widest">{currentBlueprint.steps[activeStepIdx]?.badge} Node Details</span>
                    <h4 className="text-xs font-bold text-gray-900 mt-0.5">{currentBlueprint.steps[activeStepIdx]?.title}</h4>
                    <p className="text-[11px] text-gray-500 mt-1 leading-relaxed font-medium">
                      {currentBlueprint.steps[activeStepIdx]?.description}
                    </p>
                  </div>

                  <div className="border-t border-gray-200/50 pt-3">
                    {currentBlueprint.steps[activeStepIdx]?.interactiveContent}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom metadata verification details */}
            <div className="flex items-center justify-between bg-gray-50/50 border border-gray-100 rounded-xl px-3.5 py-2.5 text-[11px] text-gray-500">
              <div className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#107A65]" />
                <span>Success Rating: <strong className="text-gray-900">{calculatedRating}% Perfect Match</strong></span>
              </div>
              <button 
                onClick={() => navigate('/signup?role=seeker')}
                className="text-[#107A65] hover:text-[#0b5d4c] font-bold flex items-center gap-0.5 hover:translate-x-0.5 transition-all cursor-pointer text-[11px]"
              >
                Inspect Full Pathway <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

        </div>

        {/* Highlight icons beneath Sandbox */}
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
