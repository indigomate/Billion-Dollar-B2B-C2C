import React, { useEffect, useState } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { Helmet } from "./Helmet";
import { 
  ShieldCheck, 
  ArrowLeft, 
  Lock, 
  FileText, 
  EyeOff, 
  Coins, 
  Scale, 
  DollarSign, 
  AlertCircle, 
  UserPlus, 
  BookOpen, 
  CheckCircle2, 
  CreditCard, 
  RotateCcw,
  Sparkles
} from "lucide-react";

export interface InfoSection {
  id: string;
  category: string;
  title: string;
  shortDesc: string;
  icon: React.ComponentType<any>;
  content: React.ReactNode;
}

export function InfoPage() {
  const [currentId, setCurrentId] = useState("");

  // Determine current active page category based on path
  const pathname = window.location.pathname;
  let activeCategory: "privacy" | "terms" | "support" | "security" = "privacy";
  if (pathname.includes("/terms")) {
    activeCategory = "terms";
  } else if (pathname.includes("/support")) {
    activeCategory = "support";
  } else if (pathname.includes("/security")) {
    activeCategory = "security";
  } else if (pathname.includes("/privacy")) {
    activeCategory = "privacy";
  }

  const getDefaultId = (category: string) => {
    switch (category) {
      case "terms": return "token-non-expiration";
      case "support": return "escrow-dispute-resolution";
      case "security": return "verified-insider-credentials";
      default: return "anonymized-asset-protocol";
    }
  };

  // Parse path to set initial selected ID
  useEffect(() => {
    const parts = window.location.pathname.split('/');
    const lastPart = parts[parts.length - 1];
    
    // Check if lastPart is actually one of the sub-ids, otherwise set default for the page
    const validIds = [
      "anonymized-asset-protocol", "enterprise-leak-guarantee", "data-retention-limits",
      "token-non-expiration", "escrow-release-rules", "marketplace-take-rate",
      "escrow-dispute-resolution", "guide-match-assistance", "knowledge-base",
      "verified-insider-credentials", "pci-compliance", "accomplishment-loop-audit"
    ];
    
    if (validIds.includes(lastPart)) {
      setCurrentId(lastPart);
    } else {
      setCurrentId(getDefaultId(activeCategory));
    }
    
    // Smooth scroll to top when changing info pages
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [window.location.pathname, activeCategory]);

  const handleSelectSection = (id: string) => {
    window.history.pushState({}, '', `/${activeCategory}/${id}`);
    window.dispatchEvent(new Event('pushstate'));
  };

  const menuSections = [
    {
      groupName: "Privacy & Data Masking",
      items: [
        {
          id: "anonymized-asset-protocol",
          title: "Anonymized Asset Protocol",
          icon: EyeOff,
          category: "Privacy",
          shortDesc: "PII scrubbing procedures for seeker blueprints.",
        },
        {
          id: "enterprise-leak-guarantee",
          title: "Enterprise Zero-Leak",
          icon: Lock,
          category: "Privacy",
          shortDesc: "Securing candidate identities from current employers.",
        },
        {
          id: "data-retention-limits",
          title: "Data Retention Limits",
          icon: FileText,
          category: "Privacy",
          shortDesc: "End-to-end encryption & instant purging protocols.",
        }
      ]
    },
    {
      groupName: "Terms & Platform Agreement",
      items: [
        {
          id: "token-non-expiration",
          title: "Token Non-Expiration",
          icon: Coins,
          category: "Terms",
          shortDesc: "Perpetual lifetime rollover for HIDI seeker tokens.",
        },
        {
          id: "escrow-release-rules",
          title: "Escrow Release Rules",
          icon: Scale,
          category: "Terms",
          shortDesc: "Milestone validation & security holding standards.",
        },
        {
          id: "marketplace-take-rate",
          title: "Marketplace Take-Rate",
          icon: DollarSign,
          category: "Terms",
          shortDesc: "Clear transparent splits and operations breakdown.",
        }
      ]
    },
    {
      groupName: "Help & Escalation Center",
      items: [
        {
          id: "escrow-dispute-resolution",
          title: "Escrow Dispute Resolution",
          icon: AlertCircle,
          category: "Support",
          shortDesc: "Immediate arbitration for missed consultations.",
        },
        {
          id: "guide-match-assistance",
          title: "Guide Match Assistance",
          icon: UserPlus,
          category: "Support",
          shortDesc: "Requesting custom insider searches for exotic paths.",
        },
        {
          id: "knowledge-base",
          title: "Knowledge Base",
          icon: BookOpen,
          category: "Support",
          shortDesc: "Configuring webhooks, Stripe connect, and auth APIs.",
        }
      ]
    },
    {
      groupName: "Vetting & Security Integrity",
      items: [
        {
          id: "verified-insider-credentials",
          title: "Verified Insider Credentials",
          icon: ShieldCheck,
          category: "Security",
          shortDesc: "LinkedIn OAuth & corporate domain validation.",
        },
        {
          id: "pci-compliance",
          title: "Secure Ledger Compliance",
          icon: CreditCard,
          category: "Security",
          shortDesc: "PCI-DSS compliance and multi-country payouts.",
        },
        {
          id: "accomplishment-loop-audit",
          title: "Accomplishment Loop Audit",
          icon: RotateCcw,
          category: "Security",
          shortDesc: "Double-spend mitigation & audit review ledger.",
        }
      ]
    }
  ];

  const getSectionContent = (id: string): InfoSection => {
    switch (id) {
      case "anonymized-asset-protocol":
        return {
          id: "anonymized-asset-protocol",
          category: "Privacy & Data Masking",
          title: "Anonymized Asset Protocol",
          shortDesc: "PII Security Blueprint Standard v4.1",
          icon: EyeOff,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-medium">
                The **Anonymized Asset Protocol** is HIDI's core proprietary engineering framework designed to protect job placement whistleblowers and active employees. Before any Senior Guide's career blueprint, resume narrative, visa application record, or checklist can be listed on our job placement marketplace, it is forced through a strict three-tier sanitization procedure to eliminate all Personal Identifiable Information (PII).
              </p>
              
              <div className="bg-gray-50 p-6 rounded-2xl border border-gray-200 space-y-4">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gray-100" />
                  Protocol Phase 1: Direct PII Elimination
                </h4>
                <p className="text-xs font-semibold text-gray-900/70 leading-relaxed">
                  Our system parses every uploaded PDF and document using natural language processors to classify names, phone numbers, home physical addresses, exact personal social usernames, email combinations, and government registry numbers. These metadata blocks are structurally replaced with cryptographic tokens.
                </p>
              </div>

              <div className="bg-gray-50 p-6 rounded-2xl border border-gray-200 space-y-4">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gray-100" />
                  Protocol Phase 2: Chronological & Project Obfuscation
                </h4>
                <p className="text-xs font-semibold text-gray-900/70 leading-relaxed">
                  To safeguard candidates working in niche departments where timeline matches may expose original users, all start and end dates are rounded to general seasonal indicators, and precise ultra-specific code names of internal corporate tools are converted to universal industry terminology (e.g., swapping a private custom API name with 'Internal Distributed Query Engine').
                </p>
              </div>

              <div className="bg-gray-50 p-6 rounded-2xl border border-gray-200 space-y-4">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-gray-100" />
                  Protocol Phase 3: Final Vetting Clearance
                </h4>
                <p className="text-xs font-semibold text-gray-900/70 leading-relaxed">
                  Before a document goes live, a HIDI internal security compliance officer does a sequential read to verify absolutely that the text reads fluidly and preserves maximum technical instructional value while rendering the original creator fully untraceable.
                </p>
              </div>

              <div className="p-4 bg-emerald-50 text-gray-900 rounded-2xl border border-emerald-100/50 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-gray-600 shrink-0 mt-0.5" />
                <div className="text-xs font-medium leading-relaxed">
                  HIDI represents that zero original data leaks can originate from compiled blueprints. Safe, secure, and fully peer-reviewed job placement guides.
                </div>
              </div>
            </div>
          )
        };

      case "enterprise-leak-guarantee":
        return {
          id: "enterprise-leak-guarantee",
          category: "Privacy & Data Masking",
          title: "Enterprise Zero-Leak Guarantee",
          shortDesc: "Employer Security Safeguards & Firewalling",
          icon: Lock,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-medium">
                The biggest barrier preventing highly paid technology leaders, researchers, and principal operators from mentoring others is the risk of current employment leakage. The **HIDI Enterprise Zero-Leak Guarantee** is an immutable engineering defense that shields your private career job placement intent.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-gray-200 p-5 rounded-2xl space-y-2">
                  <h5 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal">🔒 Current Employer Firewalling</h5>
                  <p className="text-xs text-gray-900/75 leading-relaxed font-semibold">
                    We proactively block email lookups, credential authentication, and document previews for any domain matching your designated current workplace. Colleagues or managers from your firm can never find or identify your job placement guides.
                  </p>
                </div>
                <div className="border border-gray-200 p-5 rounded-2xl space-y-2">
                  <h5 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal">🧑‍💻 Complete Invisible Search</h5>
                  <p className="text-xs text-gray-900/75 leading-relaxed font-semibold">
                    General public search engines are strictly barred from indexing insider listings, guides, or profile handles. All browsing is kept secure within our encapsulated applet workspace.
                  </p>
                </div>
              </div>

              <div className="space-y-4 pt-4">
                <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Securing Recruiting Ingress</h4>
                <p className="text-xs text-gray-900/70 leading-relaxed font-semibold">
                  Every seeker registering on our marketplace represents a verified talent source seeking global clearance. We monitor and track search patterns in the database. Any automated scraper or suspicious recruiter seeking bulk file outputs is immediately quarantined and blocked from the workspace, ensuring that your secret plan to relocate from London, Lagos, or Bangalore remains entirely your private asset.
                </p>
              </div>
            </div>
          )
        };

      case "data-retention-limits":
        return {
          id: "data-retention-limits",
          category: "Privacy & Data Masking",
          title: "Data Retention Limits Policy",
          shortDesc: "Secure Cryptographic Storage and Purge Controls",
          icon: FileText,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-medium">
                HIDI believes in complete ownership over data. All files uploaded to your Secure Vault—including CVs, visa case templates, cover letters, and payout information—are held to the highest military-grade standards and governed by our strict retention limits.
              </p>

              <div className="border-l-4 border-gray-200 pl-6 py-2 space-y-2">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal">Permanent Deletion Guarantee</h4>
                <p className="text-xs font-semibold text-gray-900/70 leading-relaxed">
                  When you request file removal or complete account deletion, our background cleanup processes instantly run an overwrite cycle on our active storage. All trace of your profile, unlocked assets, logs, and communication histories are fundamentally wiped within 24 hours. No shadow databases are kept.
                </p>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Encrypted Transit & Storage Guidelines</h4>
                <p className="text-xs text-gray-900/70 leading-relaxed font-semibold">
                  - **In-Flight Encription**: SSL/TLS encryption for all document submissions.
                  - **Static Encryption**: Data blocks on disk utilize strong AES-256 protocols.
                  - **Decentralized Storage**: Documents stored securely in Firebase and associated Google Drive assets are only accessible via authenticated micro-session tokens.
                </p>
              </div>
            </div>
          )
        };

      case "token-non-expiration":
        return {
          id: "token-non-expiration",
          category: "Terms & Platform Agreement",
          title: "The Token Non-Expiration Guarantee",
          shortDesc: "Immutable Store of Value for Career Placements",
          icon: Coins,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-medium">
                Seeker tokens are the native utility standard on HIDI, supporting secure blueprint unlocks and personal 1-on-1 expert consultation bookings. We believe career job placement is of fluid duration and happens over many months. We do not punish candidates with monthly expiration loops.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200">
                  <p className="text-2xl font-semibold text-gray-900">∞</p>
                  <p className="text-xs uppercase font-semibold text-gray-900 tracking-normal mt-1">Never Expires</p>
                  <p className="text-xs font-medium text-gray-500 mt-2">Tokens remain valid forever until consumed.</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200">
                  <p className="text-2xl font-semibold text-gray-900">100%</p>
                  <p className="text-xs uppercase font-semibold text-gray-900 tracking-normal mt-1">Full Roll Over</p>
                  <p className="text-xs font-medium text-gray-500 mt-2">Any unused balance moves forward indefinitely.</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200">
                  <p className="text-2xl font-semibold text-gray-900">Flex</p>
                  <p className="text-xs uppercase font-semibold text-gray-900 tracking-normal mt-1">Convertible</p>
                  <p className="text-xs font-medium text-gray-500 mt-2">Re-allocate tokens to other guides or templates.</p>
                </div>
              </div>

              <div className="pt-4 space-y-3">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal">Purchase Integrity & Guarantee</h4>
                <p className="text-xs text-gray-900/70 font-semibold leading-relaxed">
                  Unlike corporate SaaS platforms designed to bleed monthly unused budgets, HIDI tokens represent hard assets. Whether your job placement plan proceeds immediately or you choose to pause for six months to prepare your algorithm vetting sheets, your tokens will remain in your secure dashboard ledger, fully protected.
                </p>
              </div>
            </div>
          )
        };

      case "escrow-release-rules":
        return {
          id: "escrow-release-rules",
          category: "Terms & Platform Agreement",
          title: "Escrow Release Rules",
          shortDesc: "Payment Escrow Security and Consultation Protections",
          icon: Scale,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-medium">
                To construct a system of trust between job placement seekers and high-profile insider experts, we refuse direct upfront unchecked transfer models. All consultation fees and booking tokens are governed strictly by the **HIDI Escrow protocol**.
              </p>

              <div className="bg-white border text-left border-gray-200 rounded-xl overflow-hidden shadow-xs">
                <div className="bg-gray-900 p-4 text-white">
                  <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wide text-gray-600">Escrow Pipeline Lifecycle</h4>
                </div>
                <div className="p-6 space-y-4 text-xs font-semibold text-gray-900/75">
                  <div className="flex gap-4 items-start">
                    <span className="bg-gray-900 text-white w-5 h-5 rounded-full flex items-center justify-center shrink-0 font-medium">1</span>
                    <p className="leading-relaxed">**Booking Lock**: When a Consultation Prep slot is confirmed with a Guide, the necessary tokens are locked into the transaction escrow vault. The Seeker's available balance is temporarily debited.</p>
                  </div>
                  <div className="flex gap-4 items-start">
                    <span className="bg-gray-900 text-white w-5 h-5 rounded-full flex items-center justify-center shrink-0 font-medium">2</span>
                    <p className="leading-relaxed">**Event Validation**: The session occurs. Our sync systems tracking Google Calendar, Stripe, or Calendly webhooks verify attendance and capture consultation duration markers.</p>
                  </div>
                  <div className="flex gap-4 items-start">
                    <span className="bg-gray-900 text-white w-5 h-5 rounded-full flex items-center justify-center shrink-0 font-medium">3</span>
                    <p className="leading-relaxed">**Clearance & Authorized Payout**: Within 24 hours post-event, the token assets are formally authorized, converted to local cash pools, and pushed to the Earner's connected Stripe wallet. If a dispute is raised, escrow is frozen immediately for human arbitration.</p>
                  </div>
                </div>
              </div>
            </div>
          )
        };

      case "marketplace-take-rate":
        return {
          id: "marketplace-take-rate",
          category: "Terms & Platform Agreement",
          title: "Marketplace Take-Rate Agreement",
          shortDesc: "Transparent Platform Splitting Structure",
          icon: DollarSign,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-medium">
                HIDI maintains real, structural transparency about our operational fee matrices. We operate a highly optimized peer marketplace to protect both experts who prepare highly custom file content and candidates preparing active job placement files.
              </p>

              <div className="border border-gray-200 rounded-2xl p-6 bg-gray-50 space-y-4">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal">Take-Rate Tier Matrix</h4>
                <div className="space-y-2 text-xs font-medium font-mono">
                  <div className="flex justify-between py-1.5 border-b border-gray-200">
                    <span className="text-gray-500">INSIDER BLUEPRINT SALES</span>
                    <span className="text-gray-900">15% Platform / 85% Expert Split</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-gray-200">
                    <span className="text-gray-500">CONSULTATION PREPARATION CALLS</span>
                    <span className="text-gray-900">20% Platform / 80% Expert Split</span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-gray-500">ENTERPRISE CUSTOM OUTREACH</span>
                    <span className="text-gray-900">Fixed Service Surcharge applies</span>
                  </div>
                </div>
              </div>

              <div className="text-xs leading-relaxed text-gray-900/70 font-semibold space-y-2">
                <p>**Why we collect a take-rate:**</p>
                <p>- Supporting our extensive Google OAuth, Drive, and Gmail synchronizations.</p>
                <p>- Funding manual credentials auditing, passport validation, and LinkedIn verification pipelines.</p>
                <p>- Multi-regional payment gateways protecting you against complex card network conversions and compliance audits.</p>
              </div>
            </div>
          )
        };

      case "escrow-dispute-resolution":
        return {
          id: "escrow-dispute-resolution",
          category: "Help & Escalation Center",
          title: "Escrow Dispute Resolution Policy",
          shortDesc: "Seeker Refund Protections for Missed Sessions",
          icon: AlertCircle,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-medium">
                We believe that honesty and high professional standards are essential for successful mentorship. If an expert advisor fails to respond to calendar bookings, misses a scheduled consultation prep call, or fails to deliver matched materials, we protect your assets with a full financial escrow shield.
              </p>

              <div className="bg-gray-50 border border-gray-200 p-6 rounded-xl space-y-4">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  Arbitration Framework & Time Windows
                </h4>
                <p className="text-xs text-gray-900/70 font-semibold leading-relaxed">
                  - **Dispute Window**: A dispute must be filed via your custom Ledger panel within **48 hours** of the scheduled slot.
                  - **Evidence Collection**: Our backend matches calendar token receipts and API responses from integrated videocall layers immediately.
                  - **Resolution**: If a Guide is verified absent, your locked tokens are immediately returned to your Seeker wallet. 
                </p>
              </div>

              <p className="text-xs text-gray-400 font-medium leading-relaxed ">
                Our support team guarantees response and escrow resolution files audit clearance in under 12 hours.
              </p>
            </div>
          )
        };

      case "guide-match-assistance":
        return {
          id: "guide-match-assistance",
          category: "Help & Escalation Center",
          title: "Custom Guide Match Assistance",
          shortDesc: "Outreach Program for Specific Tech Job Placements",
          icon: UserPlus,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-medium">
                Can't find an industry insider matching your precise career job placement path? (e.g., placing to Japan as a Principal Fintech Quantitative Engineer, or placing to Sweden on the Highly Skilled Route as a Product Systems designer). Our **Guide Match Assistance** program does the headhunting for you.
              </p>

              <div className="border border-gray-200 p-6 rounded-2xl bg-white space-y-4">
                <h4 className="text-sm font-medium text-gray-900">Our Outreach Vectors</h4>
                <p className="text-xs text-gray-900/75 leading-relaxed font-semibold">
                  When you request match assistance, our algorithm-driven outreach systems query LinkedIn directories, engineering networks, and former visa recipients matching your destination specifications. HIDI then invites them to build a vetted anonymized blueprint or list availability for custom vetting sessions.
                </p>
                <div className="pt-2">
                  <button 
                    onClick={() => {
                      window.location.href = "mailto:support@hidijobs.com?subject=Guide%20Match%20Assistance%20Request";
                    }}
                    className="bg-gray-900 hover:bg-gray-900 text-white text-xs font-medium text-xs text-gray-500 uppercase tracking-wide px-4 py-2.5 rounded-xl transition-all shadow-md"
                  >
                    Email Match Assistance
                  </button>
                </div>
              </div>
            </div>
          )
        };

      case "knowledge-base":
        return {
          id: "knowledge-base",
          category: "Help & Escalation Center",
          title: "Technical Knowledge Base",
          shortDesc: "API Integrations, Stripe Connection, and Webhooks",
          icon: BookOpen,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-medium">
                Unlock high-performance utilities and manage connection states across all interconnected services on HIDI. Let's look at setting up expert developer structures.
              </p>

              <div className="space-y-4">
                <div className="border border-gray-200 p-5 rounded-2xl">
                  <h5 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal mb-2">🔗 1. Calendly Webhook Integration</h5>
                  <p className="text-xs text-gray-900/70 leading-relaxed font-semibold">
                    Experts can sync active scheduling with their Calendly accounts. When seekers book a tokenized coaching session, real-time webhooks dispatch slot selection markers and write secure calendar entries.
                  </p>
                </div>

                <div className="border border-gray-200 p-5 rounded-2xl">
                  <h5 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal mb-2">💳 2. Stripe Connect Ledger Sync</h5>
                  <p className="text-xs text-gray-900/70 leading-relaxed font-semibold">
                    Withdrawal cash payments represent instant token balance payouts. Always guarantee and check that your Stripe routing configurations match active credit details in your payout preferences panel.
                  </p>
                </div>
              </div>
            </div>
          )
        };

      case "verified-insider-credentials":
        return {
          id: "verified-insider-credentials",
          category: "Vetting & Security Integrity",
          title: "Verified Insider Credentials Standards",
          shortDesc: "Expert Identity Authentication Guardrails",
          icon: ShieldCheck,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-medium">
                Unlike unverified forums, social landing pages, or generalized mentoring marketplaces where credentials can be easily forged, HIDI runs an active automated and manual **Expert Guardkeeper Pipeline** to protectseeker success scores.
              </p>

              <div className="bg-gray-50 p-6 rounded-xl border border-gray-200 space-y-4">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal text-gray-900">
                  Verification Pipeline Checklist
                </h4>
                <div className="space-y-3.5 text-xs font-semibold text-gray-900/75">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-4 h-4 text-gray-600 shrink-0" />
                    <span>LinkedIn OAuth profile and current/previous employer history matching.</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-4 h-4 text-gray-600 shrink-0" />
                    <span>Verification of active corporate email structure domain keys (e.g., verifying @meta.com / @google.com).</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-4 h-4 text-gray-600 shrink-0" />
                    <span>Government identity passport records screening matching candidate name indicators.</span>
                  </div>
                </div>
              </div>

              <p className="text-xs font-medium text-gray-500 leading-relaxed">
                By maintaining these strict screening pathways, HIDI limits list inclusion exclusively to actual, active staff engineers, VP leaders, and principal product designers who have successfully executed real job placement blueprints.
              </p>
            </div>
          )
        };

      case "pci-compliance":
        return {
          id: "pci-compliance",
          category: "Vetting & Security Integrity",
          title: "Secure Ledger & PCI-DSS Compliance",
          shortDesc: "Secure Payments, Bank Escrows, and Card Handling",
          icon: CreditCard,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-medium">
                Payment security and compliant tokenized ledger logistics represent the backbone of the HIDI ecosystem. We use secure escrow gateways to deliver zero-friction, incredibly safe financial architectures.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 border border-gray-200 rounded-2xl bg-white space-y-2">
                  <h5 className="text-xs font-semibold text-gray-900 uppercase">💳 PCI-DSS LEVEL 1</h5>
                  <p className="text-xs text-gray-900/70 font-semibold leading-relaxed">
                    HIDI never accesses or retains raw card numbers, routing paths, or merchant keys on local servers. All billing is proxy handled directly inside PCI-compliant sandboxed environments.
                  </p>
                </div>
                <div className="p-5 border border-gray-200 rounded-2xl bg-white space-y-2">
                  <h5 className="text-xs font-semibold text-gray-900 uppercase">🌍 Global Payout Network</h5>
                  <p className="text-xs text-gray-900/70 font-semibold leading-relaxed">
                    With standard secure payout integration, independent verified experts can collect payout settlements directly in over 30 countries and local currencies effortlessly.
                  </p>
                </div>
              </div>
            </div>
          )
        };

      case "accomplishment-loop-audit":
        return {
          id: "accomplishment-loop-audit",
          category: "Vetting & Security Integrity",
          title: "The Accomplishment Loop Audit",
          shortDesc: "Anti-Fraud Reviews & Milestone Tracking Checks",
          icon: RotateCcw,
          content: (
            <div className="space-y-6">
              <p className="text-gray-900/80 leading-relaxed font-semibold">
                To prevent simulated praise, manufactured reviews, or malicious reviews common to standard digital marketplaces, HIDI operates the **Accomplishment Loop Audit**.
              </p>

              <div className="border-l-4 border-amber-500 pl-6 py-2 space-y-2 bg-amber-50 rounded-r-2xl border-amber-500/30 p-4">
                <h4 className="text-xs font-medium uppercase tracking-wide text-gray-500 text-gray-900 tracking-normal">Rigorous Double-Spend Protection</h4>
                <p className="text-xs text-gray-900/70 font-semibold leading-relaxed">
                  Only seekers with verified blockchain token debits tied to completed escrow milestones or blueprint purchases can write reviews, grade, or submit success ratings on guide listings. Synthetic ratings are physically impossible.
                </p>
              </div>

              <div className="pt-2 text-xs text-gray-900/75 leading-relaxed font-semibold">
                Our automated auditing tracks the complete candidate journey. If a guide sells a blueprint that fails to match current job placement realities or lacks verified structure, seeker rating declines downscale their internal HIDI marketplace score automatically, prioritizing only the highest converting talent assets.
              </div>
            </div>
          )
        };

      default:
        return {
          id: "default",
          category: "Information",
          title: "Resource Not Found",
          shortDesc: "Error 404",
          icon: AlertCircle,
          content: <p className="text-gray-500 font-semibold">The requested documentation page could not be located on our platform servers.</p>
        };
    }
  };

  const categoryMeta = {
    privacy: {
      subHeader: "Privacy & Data Masking Portal",
      title: "Privacy & Identity Cloaking",
      desc: "Our rigorous PII scrubbing pipeline ensures your anonymity and protects your active employment status.",
      accentBg: "from-[#046A55]/15 to-transparent"
    },
    terms: {
      subHeader: "Terms & Platform Agreement Portal",
      title: "Platform Rules & Governance",
      desc: "Comprehensive escrow mechanics, lifetime token standards, and commercial rate structures.",
      accentBg: "from-emerald-600/15 to-transparent"
    },
    support: {
      subHeader: "Help & Escalation Command Center",
      title: "Arbitration & Assistance Hub",
      desc: "Guaranteed rapid conflict resolution, custom guide outreach, and system hook documentation.",
      accentBg: "from-teal-600/15 to-transparent"
    },
    security: {
      subHeader: "Vetting & Security Integrity",
      title: "Cybersecurity & Trust Ledger",
      desc: "Deep background checks, secure payment integrations, and review loops validated by smart engines.",
      accentBg: "from-cyan-600/15 to-transparent"
    }
  }[activeCategory];

  const filteredMenuSections = menuSections.filter(section => {
    if (activeCategory === "privacy") return section.groupName === "Privacy & Data Masking";
    if (activeCategory === "terms") return section.groupName === "Terms & Platform Agreement";
    if (activeCategory === "support") return section.groupName === "Help & Escalation Center";
    if (activeCategory === "security") return section.groupName === "Vetting & Security Integrity";
    return false;
  });

  const currentSection = getSectionContent(currentId);
  const CurrentIcon = currentSection.icon;

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900" id="info-page-container">
      <Helmet 
        title={`${currentSection.title} | HIDI Documentations`}
        description={currentSection.shortDesc}
        ogTitle={`${currentSection.title} | HIDI Marketplace Documentation`}
        ogDescription={currentSection.shortDesc}
        canonicalUrl={typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined}
      />
      <Header />
      
      {/* Immersive Sub-Header Background Banner */}
      <div className="bg-gray-900 text-white pt-28 pb-14 px-4 sm:px-6 lg:px-8 border-b border-white/10 relative overflow-hidden shrink-0">
        <div className={`absolute inset-0 bg-gradient-to-r ${categoryMeta.accentBg} pointer-events-none`} />
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 relative z-10">
          <div className="space-y-2">
            <span className="text-xs font-medium text-gray-500 text-gray-600 tracking-normal bg-white/5 border border-white/10 px-3 py-1 rounded-full">
              {categoryMeta.subHeader}
            </span>
            <h1 className="text-3xl font-medium uppercase tracking-wide text-gray-500 tracking-tight font-display text-white">
              {categoryMeta.title}
            </h1>
            <p className="text-white/60 text-xs font-semibold ">
              {categoryMeta.desc}
            </p>
          </div>
          <button
            onClick={() => {
              window.history.pushState({}, '', '/');
              window.dispatchEvent(new Event('pushstate'));
            }}
            className="self-start sm:self-auto flex items-center gap-2 bg-white/5 border border-white/10 hover:bg-white/15 px-4 py-2.5 rounded-xl text-xs font-medium  text-white transition-all active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-gray-600" />
            <span>Marketplace Home</span>
          </button>
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12" id="info-page-main-grid">
        <div className="flex flex-col lg:flex-row gap-10">
          
          {/* LEFT COLUMN: AUTO-LAYOUT PERSISTENT NAVIGATION SIDEBAR */}
          <aside className="w-full lg:w-80 shrink-0 space-y-6" id="info-page-sidebar">
            <div className="bg-white p-5 rounded-xl border border-gray-200 space-y-5 sticky top-24 shadow-xs">
              <h3 className="text-xs font-medium text-gray-500 text-gray-400 tracking-normal pl-2">
                Table of Contents
              </h3>
              
              <div className="space-y-6" id="sidebar-groups-list">
                {filteredMenuSections.map((group, gIdx) => (
                  <div key={gIdx} className="space-y-2">
                    <h4 className="text-[9.5px] font-semibold text-gray-900/50  pl-2 font-mono">
                      {group.groupName}
                    </h4>
                    <div className="space-y-1 block">
                      {group.items.map((item) => {
                        const ItemIcon = item.icon;
                        const isSelected = currentId === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => handleSelectSection(item.id)}
                            className={`w-full text-left p-2.5 rounded-xl flex items-center gap-3 transition-all cursor-pointer ${
                              isSelected 
                                ? "bg-gray-900/5 border border-gray-800/10 text-gray-900" 
                                : "hover:bg-gray-50 border border-transparent text-gray-900/75 hover:text-gray-900"
                            }`}
                          >
                            <ItemIcon className={`w-4 h-4 shrink-0 ${isSelected ? "text-gray-600" : "text-gray-900/50"}`} />
                            <div className="space-y-0.5 truncate">
                              <p className="text-[11.5px] font-semibold leading-tight truncate">{item.title}</p>
                              <p className="text-xs font-medium text-gray-400 truncate  font-mono">
                                {item.category}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* RIGHT COLUMN: MAIN CONTENT WELL WITH IMMERSIVE STYLE */}
          <section className="flex-1 bg-white p-6 sm:p-10 rounded-xl border border-gray-200 shadow-2xs text-left" id="info-page-content-well">
            <div className="max-w-2xl space-y-8" id="content-well-wrapper">
              
              {/* Heading Well */}
              <div className="space-y-3 pb-6 border-b border-gray-200">
                <div className="flex items-center gap-2.5">
                  <span className="p-2.5 rounded-2xl bg-gray-900/5 border border-gray-800/10 inline-flex items-center justify-center">
                    <CurrentIcon className="w-5 h-5 text-gray-600" />
                  </span>
                  <p className="text-xs font-medium text-gray-500 text-gray-900 tracking-normal">
                    {currentSection.category}
                  </p>
                </div>
                <h2 className="text-2xl sm:text-3xl font-medium uppercase tracking-wide text-gray-500 text-gray-900 font-display leading-tight tracking-tight">
                  {currentSection.title}
                </h2>
                <p className="text-gray-900/50 font-mono text-[10.5px] font-medium text-xs text-gray-500 uppercase tracking-wide">
                  DOCUMENTATION TARGET ID: <span className="text-gray-600">{currentSection.id}</span>
                </p>
              </div>

              {/* Dynamic Rich Text Area */}
              <div className="prose prose-slate max-w-none text-gray-900/85" id="dynamic-content-area">
                {currentSection.content}
              </div>

              {/* Verified Badge / Screen Seal */}
              <div className="pt-8 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gray-100/10 flex items-center justify-center border border-gray-200/20">
                    <ShieldCheck className="w-5 h-5 text-gray-900" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">Standard Job Placement Certificate</p>
                    <p className="text-xs text-gray-400 font-semibold">Active & Approved security guidelines</p>
                  </div>
                </div>

                <div className="p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-2xl inline-flex items-center gap-2 max-w-[280px]">
                  <Sparkles className="w-4 h-4 text-gray-600 shrink-0" />
                  <p className="text-sm font-medium text-gray-900 leading-normal">
                    Figma Vetting Compliant System Security Active
                  </p>
                </div>
              </div>

            </div>
          </section>

        </div>
      </main>

      <Footer />
    </div>
  );
}
