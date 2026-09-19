import { useState, useEffect } from "react";
import { motion } from "motion/react";
import { navigate } from "../App";
import { StaggeredMenu } from "./ui/StaggeredMenu";
import { destinationAfterAuth, postAuthPath } from "../lib/auth-flow";
import { useAuth } from "../hooks/useAuth";
import { HidiLogo } from "./ui/HidiLogo";

const socialItems = [
  { label: 'Twitter', link: 'https://twitter.com' },
  { label: 'LinkedIn', link: 'https://linkedin.com' }
];

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const { user, profile, signOut } = useAuth();

  const dest = user ? destinationAfterAuth(user, profile) : null;
  const dashboardLink = dest ? postAuthPath(dest) : "/login";
  const dashboardLabel =
    dest?.to === "/confirm-email" ? "Confirm email" : dest?.to === "/dashboard" ? "Dashboard" : "Setup Profile";

  const menuItems = user ? [
    { label: 'Blueprints', link: '/blueprints' },
    { label: 'Guides', link: '/guides' },
    { label: 'Blog', link: '/blog' },
    { label: 'Jobs', link: '/jobs' },
    { label: 'How it Works', link: '#how-it-works' },
    { label: 'Explore Paths', link: '#explore' },
    { label: 'Legal Partners', link: '/for-lawyers' },
    { label: 'Pricing', link: '#pricing' },
    { label: dashboardLabel, link: dashboardLink },
    { label: 'Sign Out', link: 'sign_out' }
  ] : [
    { label: 'Blueprints', link: '/blueprints' },
    { label: 'Guides', link: '/guides' },
    { label: 'Blog', link: '/blog' },
    { label: 'Jobs', link: '/jobs' },
    { label: 'How it Works', link: '#how-it-works' },
    { label: 'Explore Paths', link: '#explore' },
    { label: 'For Lawyers', link: '/for-lawyers' },
    { label: 'Pricing', link: '#pricing' },
    { label: 'Log In', link: '/login' },
    { label: 'Sign Up', link: '/signup' }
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
      className={`fixed top-0 w-full z-50 transition-all duration-500 safe-top safe-x ${
        scrolled 
          ? "bg-white/85 backdrop-blur-xl border-b border-gray-100 shadow-[0_2px_20px_rgba(0,0,0,0.03)] py-0" 
          : "bg-transparent border-b border-transparent py-2"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <a
            href={user ? dashboardLink : "/"}
            id="header-logo-btn"
            onClick={(e) => {
              e.preventDefault();
              navigate(user ? dashboardLink : "/");
            }}
            className="flex items-center gap-2 group transition-transform hover:scale-105 cursor-pointer text-left z-50"
            aria-label="HIDI Homepage"
          >
            <HidiLogo size="md" className="group-hover:opacity-90 transition-opacity" />
          </a>

          {/* Nav Desktop */}
          <nav className="hidden lg:flex items-center gap-8 text-gray-900 font-bold text-[12px] uppercase tracking-widest">
            <a
              href="/blueprints"
              id="nav-link-blueprints"
              onClick={(e) => {
                e.preventDefault();
                navigate("/blueprints");
              }}
              className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px]"
            >
              Blueprints
            </a>
            <a
              href="/guides"
              id="nav-link-guides"
              onClick={(e) => {
                e.preventDefault();
                navigate("/guides");
              }}
              className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px]"
            >
              Guides
            </a>
            <a
              href="/blog"
              id="nav-link-blog"
              onClick={(e) => {
                e.preventDefault();
                navigate("/blog");
              }}
              className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px]"
            >
              Blog
            </a>
            <a
              href="/jobs"
              id="nav-link-jobs"
              onClick={(e) => {
                e.preventDefault();
                navigate("/jobs");
              }}
              className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px]"
            >
              Jobs
            </a>
            <button
              type="button"
              id="nav-link-how-it-works"
              onClick={() => {
                if (window.location.pathname === "/" || window.location.pathname === "") {
                  document.querySelector("#how-it-works")?.scrollIntoView({ behavior: "smooth" });
                } else {
                  navigate("/#how-it-works");
                }
              }}
              className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px] cursor-pointer"
            >
              How it Works
            </button>
            <button
              type="button"
              id="nav-link-explore"
              onClick={() => {
                if (window.location.pathname === "/" || window.location.pathname === "") {
                  document.querySelector("#explore")?.scrollIntoView({ behavior: "smooth" });
                } else {
                  navigate("/#explore");
                }
              }}
              className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px] cursor-pointer"
            >
              Explore Paths
            </button>
            <a
              href="/for-lawyers"
              id="nav-btn-for-lawyers"
              onClick={(e) => {
                e.preventDefault();
                navigate("/for-lawyers");
              }}
              className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px]"
            >
              For Lawyers
            </a>
            <button
              type="button"
              id="nav-link-pricing"
              onClick={() => {
                if (window.location.pathname === "/" || window.location.pathname === "") {
                  document.querySelector("#pricing")?.scrollIntoView({ behavior: "smooth" });
                } else {
                  navigate("/#pricing");
                }
              }}
              className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px] cursor-pointer"
            >
              Pricing
            </button>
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
                  id="header-signup-btn"
                  onClick={() => navigate("/signup")}
                  className="text-gray-900 font-bold text-[12px] uppercase tracking-widest hover:text-[#107A65] transition-colors cursor-pointer"
                >
                  Sign Up
                </button>
                <button 
                  id="header-get-started-btn"
                  onClick={() => navigate("/signup")}
                  className="bg-gray-900 text-white px-7 py-3 rounded-xl font-bold text-[12px] uppercase tracking-widest hover:bg-[#107A65] hover:shadow-2xl hover:shadow-[#107A65]/30 transition-all active:scale-95 cursor-pointer shadow-lg shadow-gray-900/10"
                >
                  Get Started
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
                  if (window.location.pathname === "/" || window.location.pathname === "") {
                    document.querySelector(link)?.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    navigate(`/${link}`);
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

