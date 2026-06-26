import { useState, useEffect } from "react";
import { motion } from "motion/react";
import { navigate } from "../App";
import { StaggeredMenu } from "./ui/StaggeredMenu";

const menuItems = [
  { label: 'How it Works', link: '#how-it-works' },
  { label: 'Explore Paths', link: '#explore' },
  { label: 'Pricing', link: '#pricing' },
  { label: 'Become a Guide', link: '/signup?role=earner' },
  { label: 'Log In', link: '/login' }
];

const socialItems = [
  { label: 'Twitter', link: 'https://twitter.com' },
  { label: 'LinkedIn', link: 'https://linkedin.com' }
];

export function Header() {
  const [scrolled, setScrolled] = useState(false);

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
            onClick={() => navigate("/")} 
            className="flex items-center gap-2 group transition-transform hover:scale-105 cursor-pointer text-left z-50"
          >
            <div className="flex flex-col gap-0.5">
              <div className="w-5 h-1 bg-gray-900"></div>
              <div className="w-4 h-1 bg-gray-100"></div>
              <div className="w-3 h-1 bg-gray-900"></div>
            </div>
            <span className="text-gray-900 font-extrabold uppercase tracking-widest text-xl">HIDI</span>
          </button>

          {/* Nav Desktop */}
          <nav className="hidden md:flex items-center gap-10 text-gray-900 font-bold text-[13px] uppercase tracking-widest">
            <a href="#how-it-works" className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px]">How it Works</a>
            <a href="#explore" className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px]">Explore Paths</a>
            <a href="#pricing" className="opacity-40 hover:opacity-100 transition-all hover:translate-y-[-1px]">Pricing</a>
          </nav>

          {/* CTA Desktop */}
          <div className="hidden md:flex items-center gap-6">
            <button 
              onClick={() => navigate("/login")} 
              className="text-gray-900 font-bold text-[13px] uppercase tracking-widest hover:text-[#107A65] transition-colors"
            >
              Log In
            </button>
            <button 
              onClick={() => navigate("/signup?role=earner")}
              className="bg-gray-900 text-white px-8 py-3.5 rounded-2xl font-bold text-[13px] uppercase tracking-widest hover:bg-[#107A65] hover:shadow-2xl hover:shadow-[#107A65]/30 transition-all active:scale-95 cursor-pointer shadow-lg shadow-gray-900/10"
            >
              Become a Paid Guide
            </button>
          </div>

          {/* Mobile Staggered Menu */}
          <div className="md:hidden flex items-center pr-2">
            <StaggeredMenu
              position="right"
              items={menuItems}
              socialItems={socialItems}
              displaySocials={true}
              displayItemNumbering={true}
              menuButtonColor="#111827"
              openMenuButtonColor="#FFFFFF"
              colors={['#107A65', '#0D6553', '#0A4E40']}
              accentColor="#107A65"
              isFixed={true}
              onItemClick={(link) => {
                if (link.startsWith('#')) {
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

