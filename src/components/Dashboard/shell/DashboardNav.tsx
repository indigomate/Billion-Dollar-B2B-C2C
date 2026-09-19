import React from "react";
import { NavLink } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import { isAdminEmail } from "../../../lib/admin";
import { navigate } from "../../../App";
import { HidiLogo } from "../../ui/HidiLogo";
import { prefetchOnIntent } from "../../../lib/dashboard-prefetch";
import { groupsForRole, type DashboardRole, type NavItem } from "./nav-config";

export type { DashboardRole };

function NavRows({ items }: { items: NavItem[] }) {
  return (
    <>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            {...prefetchOnIntent(item.to)}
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
    </>
  );
}

export function DashboardNav({
  role,
  userProfile,
}: {
  role: DashboardRole;
  userProfile?: { email?: string; fullName?: string } | null;
}) {
  const { signOut } = useAuth();
  const isAdmin = isAdminEmail(userProfile?.email);
  const groups = groupsForRole(role, isAdmin);

  const roleLabel =
    role === "earner" ? "Corridor earner" : role === "legal_partner" ? "Legal partner" : "Your corridor";

  return (
    <aside className="hidi-app-shell__sidebar hidi-app-shell__sidebar--desktop max-lg:hidden lg:flex relative w-[248px] shrink-0 bg-white border-r border-[var(--hidi-border)] lg:h-full">
      <div className="hidi-chrome-row flex items-center px-5 border-b border-[var(--hidi-border)]">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="flex flex-col items-start gap-0.5 cursor-pointer"
        >
          <HidiLogo size="md" />
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--hidi-teal)] pl-0.5">
            {roleLabel}
          </span>
        </button>
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-3">
        {groups.map((group, groupIdx) => (
          <div key={group.label || `ungrouped-${groupIdx}`} className={groupIdx === 0 ? "" : "mt-3"}>
            {group.label ? (
              <p className="px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-gray-400">
                {group.label}
              </p>
            ) : (
              <div className="mx-3 my-2 border-t border-[var(--hidi-border)]" />
            )}
            <div className="space-y-0.5">
              <NavRows items={group.items} />
            </div>
          </div>
        ))}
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
          onClick={() => void signOut()}
          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
