import React from "react";
import { NavLink } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, LogOut, X } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import { isAdminEmail } from "../../../lib/admin";
import { CountryFlag } from "../../ui/CountryFlag";
import { readCorridorFromOnboarding } from "../../../lib/corridor-profile";
import { PlanChip } from "./PlanChip";
import { prefetchOnIntent } from "../../../lib/dashboard-prefetch";
import { mobileMoreGroups, type DashboardRole, type NavItem } from "./nav-config";

function SheetRows({
  items,
  onNavigate,
}: {
  items: NavItem[];
  onNavigate: () => void;
}) {
  return (
    <>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            {...prefetchOnIntent(item.to)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold ${
                isActive
                  ? "bg-white/10 text-white"
                  : "text-white/80 hover:bg-white/5 hover:text-white"
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {item.label}
          </NavLink>
        );
      })}
    </>
  );
}

export function MobileMoreSheet({
  role,
  isOpen,
  onClose,
}: {
  role: DashboardRole;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { profile, signOut } = useAuth();
  const isAdmin = isAdminEmail(profile?.email);
  const groups = mobileMoreGroups(role, isAdmin);
  const corridor = readCorridorFromOnboarding(profile?.onboardingData, role);

  return (
    <AnimatePresence>
      {isOpen ? (
        <>
          <motion.button
            type="button"
            aria-label="Close menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 z-50 bg-[var(--hidi-slate)]/55 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="More"
            id="hidi-more-sheet"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="lg:hidden fixed inset-x-0 bottom-0 z-50 max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-[var(--hidi-slate)] text-white safe-bottom shadow-[0_-20px_60px_rgba(0,0,0,0.35)]"
          >
            <div className="flex justify-center pt-3">
              <span className="w-10 h-1 rounded-full bg-white/25" />
            </div>

            <div className="px-5 pt-3 pb-4 flex items-start justify-between gap-3 border-b border-white/10">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300 mb-1">
                  Your corridor
                </p>
                {corridor.hasCorridor ? (
                  <p className="text-base font-semibold flex flex-wrap items-center gap-2">
                    <CountryFlag isoOrName={corridor.origin} size="sm" />
                    <span className="truncate">{corridor.origin}</span>
                    <ArrowRight className="w-4 h-4 text-emerald-300 shrink-0" />
                    <CountryFlag isoOrName={corridor.destination} size="sm" />
                    <span className="truncate">{corridor.destination}</span>
                  </p>
                ) : (
                  <p className="text-base font-semibold">Set your corridor</p>
                )}
                <p className="text-xs text-white/60 mt-1 truncate">
                  {corridor.visaRoute || "Jobs, blueprints, and mentors on one path"}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-white/10 cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-4 py-3 flex justify-end">
              <PlanChip role={role} />
            </div>

            <nav className="px-3 pb-2">
              {groups.map((group, groupIdx) => (
                <div key={group.label || `more-${groupIdx}`} className={groupIdx === 0 ? "" : "mt-2"}>
                  {group.label ? (
                    <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/40">
                      {group.label}
                    </p>
                  ) : (
                    <div className="mx-3 my-2 border-t border-white/10" />
                  )}
                  <SheetRows items={group.items} onNavigate={onClose} />
                </div>
              ))}
            </nav>

            <div className="px-4 pt-2 pb-5 border-t border-white/10">
              <p className="px-1 text-sm font-semibold truncate">{profile?.fullName || "HIDI User"}</p>
              <p className="px-1 text-xs text-white/50 truncate mb-3">{profile?.email}</p>
              <button
                type="button"
                onClick={async () => {
                  onClose();
                  await signOut();
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white/10 text-sm font-semibold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}
