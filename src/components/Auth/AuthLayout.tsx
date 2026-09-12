import React from "react";
import { Briefcase, CheckCircle2 } from "lucide-react";
import { navigate } from "../../App";
import { HidiLogo } from "../ui/HidiLogo";

type AuthLayoutProps = {
  title: string;
  subtitle: string;
  children: React.ReactNode;
};

const HIGHLIGHTS = ["Verified CV blueprints", "Direct 1-on-1 guidance", "Licensed visa partners"] as const;

/** Full-viewport login/signup shell: compact form on mobile, split panel on desktop. */
export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="min-h-dvh bg-[#F7F8F8] flex flex-col md:flex-row md:h-dvh md:overflow-hidden">
      <div className="flex-1 flex flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8 md:px-10 lg:px-14 overflow-y-auto">
        <button
          type="button"
          className="self-start mb-5 md:mb-8 cursor-pointer"
          onClick={() => navigate("/")}
          aria-label="HIDI home"
        >
          <HidiLogo size="md" />
        </button>

        <div className="flex-1 flex flex-col justify-center w-full max-w-[22.5rem] sm:max-w-sm mx-auto md:mx-0 py-1">
          <div className="mb-5 space-y-1">
            <h1 className="text-[1.35rem] sm:text-2xl font-bold text-[#0F2934] font-display leading-tight">
              {title}
            </h1>
            <p className="text-sm text-gray-500 font-medium leading-snug">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>

      <aside className="hidden md:flex w-[44%] lg:w-[48%] bg-[#0F2934] p-10 lg:p-14 flex-col justify-between relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#1ABC9C]/10 rounded-full blur-3xl translate-x-1/3 -translate-y-1/3 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-[#107A65]/20 rounded-full blur-3xl -translate-x-1/3 translate-y-1/3 pointer-events-none" />

        <div className="relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-8">
            <Briefcase className="w-7 h-7 text-[#1ABC9C]" />
          </div>
          <h2 className="text-3xl lg:text-4xl font-display font-semibold text-white tracking-tight leading-tight mb-4">
            Get hired abroad. Get the visa right.
          </h2>
          <p className="text-white/60 font-medium leading-relaxed max-w-sm">
            Skip the guesswork. Copy verified CVs and interview guides from people who already landed the role — then connect with licensed corridor lawyers.
          </p>
        </div>

        <ul className="relative z-10 space-y-3">
          {HIGHLIGHTS.map((feature) => (
            <li key={feature} className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#1ABC9C] shrink-0" />
              <span className="text-white/80 font-medium text-sm">{feature}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
