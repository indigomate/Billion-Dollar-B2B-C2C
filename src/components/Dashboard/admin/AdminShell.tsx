import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  Compass,
  CreditCard,
  DollarSign,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  UserCircle,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { navigate } from '../../../App';
import { HidiLogo } from '../../ui/HidiLogo';

const NAV_ITEMS = [
  { to: '/admin', end: true, label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/waitlist', label: 'Waitlist', icon: Users },
  { to: '/admin/blueprints', label: 'Blueprint review', icon: Compass },
  { to: '/admin/verification', label: 'Verification', icon: ShieldCheck },
  { to: '/admin/payouts', label: 'Payouts', icon: Wallet },
  { to: '/admin/revenue', label: 'Revenue', icon: DollarSign },
  { to: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/admin/users', label: 'Users', icon: UserCircle },
  { to: '/admin/engagements', label: 'Engagements', icon: Activity },
] as const;

export function AdminShell() {
  const { signOut } = useAuth();
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="hidi-app-shell bg-[var(--hidi-surface)] text-[var(--hidi-slate)] font-sans">
      {navOpen ? (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 bg-black/40 z-40 lg:hidden cursor-pointer"
          onClick={() => setNavOpen(false)}
        />
      ) : null}

      <aside
        className={`hidi-app-shell__sidebar flex flex-col fixed inset-y-0 left-0 z-50 lg:relative lg:z-10 w-64 bg-white border-r border-[var(--hidi-border)] transition-transform lg:translate-x-0 lg:shrink-0 lg:h-full ${
          navOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="hidi-chrome-row px-5 flex items-center justify-between border-b border-[var(--hidi-border)]">
          <div className="flex items-center gap-2">
            <HidiLogo size="sm" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--hidi-teal)]">
              Admin
            </span>
          </div>
          <button
            type="button"
            className="lg:hidden p-1 text-gray-500 cursor-pointer"
            onClick={() => setNavOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, ...rest }) => (
            <NavLink
              key={to}
              to={to}
              end={'end' in rest ? rest.end : false}
              onClick={() => setNavOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-[var(--hidi-slate)] text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-[var(--hidi-border)] space-y-1 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-gray-500 hover:bg-gray-100 cursor-pointer"
          >
            Back to dashboard
          </button>
          <button
            type="button"
            onClick={() => signOut()}
            className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="hidi-app-shell__main">
        <header className="hidi-chrome-row flex items-center gap-3 px-4 border-b border-[var(--hidi-border)] bg-white/90 backdrop-blur z-20">
          <button
            type="button"
            className="lg:hidden p-2 rounded-lg border border-[var(--hidi-border)] cursor-pointer"
            onClick={() => setNavOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Platform operations
          </span>
        </header>
        <main className="hidi-app-shell__scroll p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl w-full mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
