import React from "react";
import { motion } from "motion/react";
import { 
  Briefcase, Globe, Lock, Unlock, FileText, Check, X, Award, 
  Map, ShieldCheck, Clock, User, Layers, Sparkles, Download, Bookmark
} from "lucide-react";
import { VerifiedBadge } from "../ui/Library";
import { PlusBadge } from "../ui/PlusBadge";

// Re-using the Blueprint interface definition
export interface Blueprint {
  id: string;
  role: string;
  company: string;
  guide: string;
  guideTitle: string;
  guideMeta: string;
  destination: string;
  origin: string;
  deadline: string;
  logo: string;
  successScore: number;
  downloads: number;
  tokensCost: number;
  description: string;
  visaType: string;
  ratingCount: number;
  bullets: string[];
  career_track: "local_remote" | "global_job placement";
  job_category: string;
  target_company: string;
  experience_level: string;
  work_mode: "remote" | "hybrid" | "onsite";
  destination_country: string;
  sponsorship_status: "Sponsored" | "Not Required";
  subscription_status?: "free" | "plus_subscriber";
}

interface BlueprintPreviewProps {
  blueprint: Blueprint;
  isUnlocked: boolean;
  onClose: () => void;
  onUnlock: () => void;
  isBookmarked?: boolean;
  onToggleBookmark?: () => void;
}

export function BlueprintPreview({
  blueprint,
  isUnlocked,
  onClose,
  onUnlock,
  isBookmarked = false,
  onToggleBookmark
}: BlueprintPreviewProps) {
  // Truncate snippet of description to 110 characters for a brief summary if needed
  const truncatedDescription = blueprint.description.length > 115 
    ? `${blueprint.description.slice(0, 115)}...` 
    : blueprint.description;

  return (
    <div className="fixed inset-0 bg-gray-950/40 backdrop-blur-sm flex items-center justify-center z-[120] p-4 text-left">
      <motion.div 
        initial={{ scale: 0.95, opacity: 0, y: 15 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 15 }}
        transition={{ type: "spring", damping: 25, stiffness: 350 }}
        className="bg-white rounded-2xl border border-gray-100 w-full max-w-2xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
        id={`blueprint-preview-${blueprint.id}`}
      >
        {/* Dynamic Header Banner with Industry Vibe */}
        <div className="bg-gradient-to-r from-gray-900 via-gray-800 to-slate-900 text-white p-6 sm:p-8 shrink-0 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl -mr-16 -mt-16"></div>
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl -ml-16 -mb-16"></div>

          <div className="flex items-start justify-between gap-4 relative z-10">
            <div className="space-y-3">
              {/* Industry Tag & Track */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                  <Layers className="w-2.5 h-2.5" />
                  {blueprint.job_category || "General Industry"}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded-full">
                  {blueprint.career_track === "global_job placement" ? "Global Transition" : "Local Remote"}
                </span>
              </div>
              
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-tight">
                {blueprint.role}
              </h3>
              
              <div className="flex items-center gap-2 text-gray-300 text-sm">
                <span className="font-semibold text-white">{blueprint.company}</span>
                <span>•</span>
                <span className="text-xs">{blueprint.experience_level} Experience</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-xs">
                  <Clock className="w-3 h-3" />
                  {blueprint.work_mode === "onsite" ? "On-site" : blueprint.work_mode.charAt(0).toUpperCase() + blueprint.work_mode.slice(1)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onToggleBookmark && (
                <button
                  onClick={onToggleBookmark}
                  className="p-2 text-gray-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors bg-white/5 border border-white/10"
                  title="Bookmark blueprint"
                  id={`bookmark-preview-btn-${blueprint.id}`}
                >
                  <Bookmark className={`w-4 h-4 ${isBookmarked ? "fill-red-500 text-red-500 border-none" : ""}`} />
                </button>
              )}
              <button 
                onClick={onClose}
                className="p-2 text-gray-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors bg-white/5 border border-white/10"
                id="close-blueprint-preview-btn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Scroll Container with Detailed Metadata & Truncated Gated Document Snippet */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 space-y-6">
          
          {/* Section 1: Expert Metadata Credentials Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500/10 to-indigo-50 border border-emerald-100 flex items-center justify-center text-xs font-bold text-gray-900 shrink-0">
                {blueprint.guide.split(' ').map(n => n[0]).join('')}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-gray-900 flex items-center gap-1">
                  <span className="truncate">{blueprint.guideTitle}</span>
                  <VerifiedBadge size="xs" showTooltip={true} />
                </div>
                <p className="text-[10px] font-medium text-gray-500 truncate">
                  Successfully migrated: {blueprint.origin} → {blueprint.destination}
                </p>
              </div>
            </div>

            <div className="bg-emerald-50/40 p-4 rounded-xl border border-emerald-100/50 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Placement Score</p>
                <div className="flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <span className="text-sm font-bold text-gray-900">{blueprint.successScore}% Success Rate</span>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Downloads</p>
                <span className="text-xs font-semibold text-gray-700">{blueprint.downloads} verified uses</span>
              </div>
            </div>
          </div>

          {/* Section 2: Relocation & Visa Pathway Card */}
          {blueprint.career_track === "global_job placement" && (
            <div className="p-4 rounded-xl border border-indigo-100/60 bg-indigo-50/20 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-medium text-gray-700">
              <div className="space-y-1">
                <span className="text-gray-400 text-[10px] font-bold uppercase block tracking-wider">Destination</span>
                <span className="text-gray-900 font-semibold flex items-center gap-1">
                  <Map className="w-3.5 h-3.5 text-indigo-500" /> {blueprint.destination}
                </span>
              </div>
              <div className="space-y-1">
                <span className="text-gray-400 text-[10px] font-bold uppercase block tracking-wider">Visa Category</span>
                <span className="text-gray-900 font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> {blueprint.visaType}
                </span>
              </div>
              <div className="space-y-1">
                <span className="text-gray-400 text-[10px] font-bold uppercase block tracking-wider">Sponsorship</span>
                <span className="text-gray-900 font-semibold flex items-center gap-1">
                  <Briefcase className="w-3.5 h-3.5 text-orange-500" /> {blueprint.sponsorship_status}
                </span>
              </div>
            </div>
          )}

          {/* Section 3: High-Fidelity Gated File Playbook Preview */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-gray-400" />
                Playbook Snippet & Structure
              </h4>
              <span className="text-[10px] text-gray-400 font-mono">hidi-asset-{blueprint.id}.md</span>
            </div>

            {/* Document Mock Panel */}
            <div className="bg-slate-950 text-slate-100 p-5 rounded-xl border border-slate-800 font-mono text-xs relative overflow-hidden shadow-inner leading-relaxed">
              <div className="absolute top-2 right-3 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500/80"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80"></span>
              </div>

              {/* Snippet Header */}
              <div className="text-slate-500 border-b border-slate-900 pb-3 mb-3 flex items-center justify-between">
                <span>// TITLE: {blueprint.role.toUpperCase()}</span>
                <span>v2.1_vetted</span>
              </div>

              {/* Sub-Header info */}
              <div className="text-emerald-400 font-semibold mb-2"># Executive Summary & Operational Strategy</div>
              
              {/* Content Truncation snippet */}
              <p className="text-slate-300 text-xs mb-4 leading-relaxed font-sans font-medium">
                {truncatedDescription}
              </p>

              <div className="text-indigo-400 font-semibold mb-2"># Actionable Milestones & Verification Checklist</div>

              {/* Bullets mapping */}
              <div className="space-y-3">
                {blueprint.bullets.map((bullet, idx) => {
                  const isBulletLocked = idx >= 2 && !isUnlocked;
                  return (
                    <div key={idx} className="flex gap-2.5 items-start">
                      <span className="text-slate-500 shrink-0 font-bold select-none">
                        {idx + 1}.
                      </span>
                      
                      <div className="flex-1 font-sans font-medium text-xs">
                        {isBulletLocked ? (
                          <div className="relative select-none pointer-events-none">
                            {/* Blurred mock placeholder content to look extremely professional and realistic */}
                            <span className="filter blur-[3.5px] opacity-35 text-slate-400 select-none">
                              🔒 Highly confidential referral request template and recommendation phrasing structure that successfully clears background talent operations.
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-200">{bullet}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Beautiful Gated Blur Overlay for Visual Cue of Unlocked vs Locked */}
              {!isUnlocked && (
                <div className="absolute bottom-0 left-0 right-0 h-28 bg-gradient-to-t from-slate-950 via-slate-950/90 to-transparent flex flex-col items-center justify-end pb-4 px-4 text-center">
                  <div className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full px-3 py-1 font-sans font-semibold text-[10px] flex items-center gap-1.5 shadow-sm mb-1">
                    <Lock className="w-3 h-3" />
                    Premium Content Gated ({blueprint.bullets.length - 2} additional sections hidden)
                  </div>
                  <p className="text-[10px] text-slate-400 font-sans">
                    Use {blueprint.tokensCost} Lifetime Tokens to permanently sync and download the complete repository assets.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Secure Marketplace Guarantee */}
          {!isUnlocked && (
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/60 flex items-start gap-2.5">
              <span className="text-base shrink-0">🛎️</span>
              <div className="space-y-0.5">
                <h5 className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">HIDI Verified Guarantee</h5>
                <p className="text-[10px] font-medium text-amber-900/70 leading-relaxed">
                  All templates are fully sanitized of PII under the Anonymized Asset Protocol. In the rare event of inaccurate checklist requirements, our smart escrow program triggers an immediate token reversal.
                </p>
              </div>
            </div>
          )}

        </div>

        {/* Fixed Footer with Dynamic Pricing/Download Call-to-Action */}
        <div className="p-5 bg-gray-50 border-t border-gray-100 shrink-0 flex items-center justify-between gap-4">
          <div className="text-left">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Required Cost</p>
            <span className="text-base font-bold text-gray-900 font-mono">
              {isUnlocked ? "0 Tokens (Unlocked)" : `${blueprint.tokensCost} Tokens`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isUnlocked ? (
              <a 
                href={blueprint.logo} // Temporary stand-in link
                download={`hidi-blueprint-${blueprint.id}.pdf`}
                onClick={(e) => {
                  e.preventDefault();
                  alert(`📥 Downloading assets package for ${blueprint.role}...`);
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download Complete Files
              </a>
            ) : (
              <>
                <button 
                  onClick={onClose}
                  className="bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-xs"
                >
                  Back to Hub
                </button>
                <button 
                  onClick={() => {
                    onUnlock();
                    onClose();
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <Unlock className="w-4 h-4" />
                  Unlock Full Playbook
                </button>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
