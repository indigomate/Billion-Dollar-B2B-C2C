import React, { useState } from "react";
import { Outlet } from "react-router-dom";
import { motion } from "motion/react";
import { Menu } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import { DashboardNav, DashboardRole } from "./DashboardNav";

export function DashboardShell() {
  const { profile } = useAuth();
  const [navOpen, setNavOpen] = useState(false);

  const role: DashboardRole =
    profile?.role === "earner" || profile?.role === "legal_partner"
      ? profile.role
      : "seeker";

  return (
    <div className="min-h-[100dvh] flex bg-[var(--hidi-surface)] text-[var(--hidi-slate)] font-sans">
      <DashboardNav
        role={role}
        userProfile={profile}
        isOpen={navOpen}
        onClose={() => setNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-[100dvh]">
        <header className="h-14 lg:h-16 flex items-center gap-3 px-4 sm:px-6 border-b border-[var(--hidi-border)] bg-white/80 backdrop-blur-sm sticky top-0 z-30 safe-top safe-x">
          <button
            type="button"
            className="lg:hidden p-2.5 rounded-lg hover:bg-gray-100 cursor-pointer min-h-11 min-w-11 flex items-center justify-center"
            onClick={() => setNavOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex-1" />
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 hidden sm:inline">
            {role === "earner"
              ? "Earner workspace"
              : role === "legal_partner"
                ? "Partner workspace"
                : "Seeker workspace"}
          </span>
        </header>

        <main className="flex-1 overflow-y-auto safe-bottom">
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 lg:pb-8"
          >
            <Outlet context={{ role, profile }} />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
