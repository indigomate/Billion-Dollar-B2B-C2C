import React from "react";
import { NavLink } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  LayoutGrid,
  Compass,
  ShieldCheck,
  Users,
  Bookmark,
  Wallet,
  Settings,
  DollarSign,
  Calendar,
  Inbox,
  Scale,
  X,
  LogOut,
  MessageSquare,
  Briefcase,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import { isAdminEmail } from "../../../lib/admin";
import { navigate } from "../../../App";
import { HidiLogo } from "../../ui/HidiLogo";

export type DashboardRole = "seeker" | "earner" | "legal_partner";

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean };

function navForRole(role: DashboardRole, isAdmin: boolean): NavItem[] {
  const adminExtra: NavItem[] = isAdmin
    ? [
        { to: "/admin/waitlist", label: "Waitlist Registry", icon: Users },
        { to: "/admin/verification", label: "Verification Queue", icon: ShieldCheck },
        { to: "/admin/payouts", label: "Admin Payouts", icon: DollarSign },
      ]
    : [];

  const messages: NavItem = { to: "/dashboard/messages", label: "Messages", icon: MessageSquare };

  if (role === "earner") {
    return [
      { to: "/dashboard", label: "Overview", icon: LayoutGrid, end: true },
      { to: "/dashboard/blueprints", label: "My Blueprints", icon: Compass },
      { to: "/dashboard/seekers", label: "Guide Seekers", icon: Users },
      { to: "/dashboard/queue", label: "Consultations", icon: Calendar },
      messages,
      { to: "/dashboard/payouts", label: "Payouts", icon: DollarSign },
      { to: "/dashboard/verification", label: "Verification", icon: ShieldCheck },
      ...adminExtra,
      { to: "/dashboard/settings", label: "Settings", icon: Settings },
    ];
  }

  if (role === "legal_partner") {
    return [
      { to: "/dashboard", label: "Overview", icon: LayoutGrid, end: true },
      { to: "/dashboard/inquiries", label: "Inquiries", icon: Inbox },
      messages,
      { to: "/dashboard/corridors", label: "Corridors", icon: Compass },
      { to: "/dashboard/compliance", label: "Compliance", icon: Scale },
      ...adminExtra,
      { to: "/dashboard/settings", label: "Settings", icon: Settings },
    ];
  }

  return [
    { to: "/dashboard", label: "Overview", icon: LayoutGrid, end: true },
    { to: "/dashboard/opportunities", label: "Opportunities", icon: Briefcase },
    { to: "/dashboard/marketplace", label: "Blueprints", icon: Compass },
    { to: "/dashboard/pipeline", label: "Pipeline", icon: ShieldCheck },
    { to: "/dashboard/consultations", label: "Consultations", icon: Users },
    messages,
    { to: "/dashboard/library", label: "Library", icon: Bookmark },
    { to: "/dashboard/wallet", label: "Wallet", icon: Wallet },
    ...adminExtra,
    { to: "/dashboard/settings", label: "Settings", icon: Settings },
  ];
}

export function DashboardNav({
  role,
  userProfile,
  isOpen,
  onClose,
}: {
  role: DashboardRole;
  userProfile?: { email?: string; fullName?: string } | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { signOut } = useAuth();
  const isAdmin = isAdminEmail(userProfile?.email);
  const items = navForRole(role, isAdmin);

  const roleLabel =
    role === "earner"
      ? "Corridor Earner"
      : role === "legal_partner"
        ? "Legal Partner"
        : "Seeker";

  const navBody = (
    <>
      <div className="h-16 flex items-center justify-between px-5 border-b border-[var(--hidi-border)] shrink-0">
        <button
          type="button"
          onClick={() => {
            navigate("/dashboard");
            onClose();
          }}
          className="flex flex-col items-start gap-0.5 cursor-pointer"
        >
          <HidiLogo size="md" />
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--hidi-teal)] pl-0.5">
            {roleLabel}
          </span>
        </button>
        <button
          type="button"
          className="lg:hidden p-2 rounded-lg hover:bg-gray-100 cursor-pointer"
          onClick={onClose}
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[var(--hidi-teal)]/10 text-[var(--hidi-teal)]"
                    : "text-gray-600 hover:bg-gray-100 hover:text-[var(--hidi-slate)]"
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[var(--hidi-border)] shrink-0">
        <div className="mb-3 px-1">
          <p className="text-sm font-semibold text-[var(--hidi-slate)] truncate">
            {userProfile?.fullName || "HIDI User"}
          </p>
          <p className="text-xs text-gray-500 truncate">{userProfile?.email}</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            onClose();
            await signOut();
          }}
          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </>
  );

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[var(--hidi-slate)]/40 backdrop-blur-sm z-40 lg:hidden"
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      <aside
        className={`
          fixed inset-y-0 left-0 z-50 w-[85vw] max-w-[280px] bg-white border-r border-[var(--hidi-border)]
          flex flex-col transition-transform duration-300 ease-in-out safe-top safe-bottom
          lg:relative lg:translate-x-0 lg:w-[240px] lg:shrink-0
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {navBody}
      </aside>
    </>
  );
}
