import React from 'react';
import { LogoLoop } from './ui/LogoLoop';
import { Globe, Plane, ArrowRight, ShieldCheck, Scale } from 'lucide-react';
import { CORRIDORS } from '../data/corridors';

const corridorNodes = CORRIDORS.map(c => ({
  node: (
    <div className="flex items-center gap-2 px-3 py-1 bg-white border border-gray-200 rounded-lg shadow-xs text-xs font-semibold text-gray-800 shrink-0">
      <span className="text-base leading-none" aria-hidden>{c.originFlags}</span>
      <span className="text-gray-900">{c.origin}</span>
      <ArrowRight className="w-3 h-3 text-gray-400" />
      <span className="text-base leading-none" aria-hidden>{c.destinationFlag}</span>
      <span className="text-gray-900">{c.destination}</span>
      <span className="text-[11px] text-[#107A65] font-medium border-l border-gray-150 pl-2">
        {c.visaRoute}
      </span>
    </div>
  ),
  title: `${c.origin} to ${c.destination}`
}));

export function PartnerLogos() {
  return (
    <div className="py-8 border-y border-gray-200/60 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-4">
        <p className="text-center text-xs text-gray-500 font-medium">
          Supported career migration corridors & official visa pathways
        </p>
      </div>
      <div className="relative h-10">
        <LogoLoop
          logos={corridorNodes}
          speed={35}
          direction="left"
          logoHeight={32}
          gap={48}
          fadeOut
          fadeOutColor="#FFFFFF"
          className="text-gray-800"
        />
      </div>
    </div>
  );
}
