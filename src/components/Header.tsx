import { useState, useEffect } from "react";
import { motion } from "motion/react";
import { navigate } from "../App";
import { StaggeredMenu } from "./ui/StaggeredMenu";
import { useAuth } from "../hooks/useAuth";

const socialItems = [
  { label: 'Twitter', link: 'https://twitter.com' },
  { label: 'LinkedIn', link: 'https://linkedin.com' }
];

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const { user, profile, signOut } = useAuth();

  const hasCompletedOnboarding = user && profile && profile.isFirstTimeOnboarding === false;
  const dashboardLink = hasCompletedOnboarding ? '/dashboard' : '/onboarding';
  const dashboardLabel = hasCompletedOnboarding ? 'Dashboard' : 'Setup Profile';

  const menuItems = user ? [
    { label: 'How it Works', link: '#how-it-works' },
    { label: 'Explore Paths', link: '#explore' },
    { label: 'Legal Partners', link: '/for-lawyers' },
    { label: 'Pricing', link: '#pricing' },
    { label: dashboardLabel, link: dashboardLink },
    { label: 'Sign Out', link: 'sign_out' }
  ] : [
    { label: 'How it Works', link: '#how-it-works' },
    { label: 'Explore Paths', link: '#explore' },
    { label: 'For Lawyers', link: '/for-lawyers' },
    { label: 'Pricing', link: '#pricing' },
    { label: 'Join Waitlist', link: '/waitlist' },
    { label: 'Log In', link: '/login' }
  ];

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header 
      className={`fixed top-0 w-full z-50 transition-all duration-500 ${
        scrolled 
          ? "bg-white/80 backdrop-blur-xl border-b border-gray-100 shadow-[0_2px_20px_rgba(0,0,0,0.03)] py-0" 
          : "bg-transparent border-b border-transparent py-2"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <button 
            id="header-logo-btn"
            onClick={() => navigate(user ? dashboardLink : "/")} 
            className="flex items-center gap-2 group transition-transform hover:scale-105 cursor-pointer text-left z-50"
            aria-label="HIDI Homepage"
          >
            <div className="flex flex-col gap-0.5">
              <div className="w-5 h-1 bg-gray-900"></div>
              <div className="w-4 h-1 bg-gray-100"></div>
              <div className="w-3 h-1 bg-gray-900"></div>
            </div>
            <span className="text-gray-900 font-extrabold uppercase tracking-widest text-xl">HIDI</span>
          </button>

          {/* Nav Desktop */}
          <nav className="hidden lg:flex items-center gap-8 text-gray-900 font-bold text-[12px] uppercase tracking-widest">
            <a id="nav-link-how-it-works" href="#how-it-works" className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px]">How it Works</a>
            <a id="nav-link-explore" href="#explore" className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px]">Explore Paths</a>
            <button id="nav-btn-for-lawyers" onClick={() => navigate('/for-lawyers')} className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px] cursor-pointer">For Lawyers</button>
            <a id="nav-link-pricing" href="#pricing" className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px]">Pricing</a>
          </nav>

          {/* CTA Desktop */}
          <div className="hidden lg:flex items-center gap-8">
            {user ? (
              <>
                <button 
                  id="header-dashboard-btn"
                  onClick={() => navigate(dashboardLink)} 
                  className="text-gray-900 font-bold text-[12px] uppercase tracking-widest hover:text-[#107A65] transition-colors cursor-pointer"
                >
                  {dashboardLabel}
                </button>
                <button 
                  id="header-signout-btn"
                  onClick={() => signOut()}
                  className="bg-gray-900 text-white px-7 py-3 rounded-xl font-bold text-[12px] uppercase tracking-widest hover:bg-[#107A65] hover:shadow-2xl hover:shadow-[#107A65]/30 transition-all active:scale-95 cursor-pointer shadow-lg shadow-gray-900/10"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <button 
                  id="header-login-btn"
                  onClick={() => navigate("/login")} 
                  className="text-gray-900 font-bold text-[12px] uppercase tracking-widest hover:text-[#107A65] transition-colors cursor-pointer"
                >
                  Log In
                </button>
                <button 
                  id="header-waitlist-btn"
                  onClick={() => navigate("/waitlist")}
                  className="bg-gray-900 text-white px-7 py-3 rounded-xl font-bold text-[12px] uppercase tracking-widest hover:bg-[#107A65] hover:shadow-2xl hover:shadow-[#107A65]/30 transition-all active:scale-95 cursor-pointer shadow-lg shadow-gray-900/10"
                >
                  Join the Waitlist
                </button>
              </>
            )}
          </div>

          {/* Mobile Staggered Menu */}
          <div className="lg:hidden flex items-center pr-2">
            <StaggeredMenu
              position="right"
              items={menuItems}
              socialItems={socialItems}
              displaySocials={true}
              displayItemNumbering={true}
              menuButtonColor="#111827"
              openMenuButtonColor="#FFFFFF"
              colors={['#107A65', '#0F2934', '#081C25']}
              accentColor="#34D399"
              isFixed={true}
              onItemClick={(link) => {
                if (link === 'sign_out') {
                  signOut();
                } else if (link.startsWith('#')) {
                  const target = document.querySelector(link);
                  if (target) {
                    target.scrollIntoView({ behavior: 'smooth' });
                  }
                } else {
                  navigate(link);
                }
              }}
            />
          </div>
        </div>
      </div>
    </header>
  );
}

