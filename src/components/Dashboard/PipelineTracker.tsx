import React from 'react';
import { motion } from 'motion/react';
import { 
  CheckCircle2, 
  Circle, 
  Clock, 
  ArrowRight, 
  ShieldCheck, 
  FileText, 
  Briefcase, 
  Plane, 
  UserCheck, 
  Scale 
} from 'lucide-react';
import { PipelineStageType, PipelineItem } from '../../types';

const STAGES: { type: PipelineStageType; label: string; desc: string }[] = [
  { type: 'matched', label: 'Matched', desc: 'Corridor Earner & Lawyer assigned' },
  { type: 'first_call_scheduled', label: '1-on-1 Call', desc: 'Insider strategy & timeline review' },
  { type: 'blueprint_delivered', label: 'Blueprint Ready', desc: 'Verified CV & portfolio guide' },
  { type: 'application_submitted', label: 'App Submitted', desc: 'Direct employer intake filing' },
  { type: 'interview', label: 'Interviewing', desc: 'Mock interview & prep sessions' },
  { type: 'offer', label: 'Offer Received', desc: 'Sponsorship offer confirmation' },
  { type: 'visa_filed', label: 'Visa Filed', desc: 'Legal partner submits visa paperwork' },
  { type: 'visa_approved', label: 'Visa Approved', desc: 'Overseas relocation & onboarding' },
];

interface PipelineTrackerProps {
  currentStage?: PipelineStageType;
  corridorName?: string;
  visaRoute?: string;
  earnerName?: string;
  lawyerName?: string;
}

export function PipelineTracker({
  currentStage = 'application_submitted',
  corridorName = 'Nigeria / Kenya → United Kingdom',
  visaRoute = 'UK Skilled Worker Visa',
  earnerName = 'Sarah J. (Senior Accountant @ Deloitte)',
  lawyerName = 'Jenkins & Partners LLP (SRA Verified)'
}: PipelineTrackerProps) {
  const currentIndex = STAGES.findIndex(s => s.type === currentStage);
  const safeCurrentIndex = currentIndex === -1 ? 3 : currentIndex;

  return (
    <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-sm space-y-6">
      
      {/* Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-2.5 py-1 bg-[#107A65]/10 text-[#107A65] rounded-full uppercase tracking-wider">
              Active Tracked Pipeline
            </span>
            <span className="text-xs font-semibold text-gray-500">{corridorName}</span>
          </div>
          <h3 className="text-lg font-bold text-[#0F2934] mt-1">{visaRoute} Route</h3>
        </div>

        <div className="flex items-center gap-3 text-xs text-gray-600">
          <div className="flex items-center gap-1.5 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200/60">
            <UserCheck className="w-3.5 h-3.5 text-[#107A65]" />
            <span>Earner: <strong className="text-gray-900">{earnerName}</strong></span>
          </div>
          <div className="flex items-center gap-1.5 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200/60">
            <Scale className="w-3.5 h-3.5 text-[#107A65]" />
            <span>Counsel: <strong className="text-gray-900">{lawyerName}</strong></span>
          </div>
        </div>
      </div>

      {/* Stepper Progress Bar */}
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
          <span>Overall Route Progress</span>
          <span className="text-[#107A65] font-bold">
            Stage {safeCurrentIndex + 1} of {STAGES.length} ({Math.round(((safeCurrentIndex + 1) / STAGES.length) * 100)}%)
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 relative">
          {STAGES.map((s, idx) => {
            const isCompleted = idx < safeCurrentIndex;
            const isCurrent = idx === safeCurrentIndex;
            const isUpcoming = idx > safeCurrentIndex;

            return (
              <div 
                key={s.type}
                className={`p-3 rounded-xl border flex flex-col justify-between space-y-2 transition-all ${
                  isCompleted 
                    ? 'bg-emerald-50/60 border-emerald-200 text-emerald-950' 
                    : isCurrent 
                    ? 'bg-[#107A65] text-white border-[#107A65] shadow-md ring-2 ring-[#107A65]/30' 
                    : 'bg-gray-50/50 border-gray-200/60 text-gray-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${isCurrent ? 'text-white/80' : 'text-gray-400'}`}>
                    0{idx + 1}
                  </span>
                  {isCompleted ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : isCurrent ? (
                    <Clock className="w-4 h-4 text-white animate-pulse" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-gray-300" />
                  )}
                </div>

                <div>
                  <h4 className={`text-xs font-bold ${isCurrent ? 'text-white' : isCompleted ? 'text-gray-900' : 'text-gray-400'}`}>
                    {s.label}
                  </h4>
                  <p className={`text-[10px] leading-tight mt-0.5 ${isCurrent ? 'text-white/80' : 'text-gray-500'}`}>
                    {s.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Verification Milestone Note */}
      <div className="p-4 bg-gray-50 rounded-xl border border-gray-200/60 flex items-center justify-between text-xs text-gray-600">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#107A65] shrink-0" />
          <span>Milestone Release Safeguard: Payments to Earners and Legal Counsel are released incrementally as verified pipeline milestones are completed.</span>
        </div>
      </div>
    </div>
  );
}
