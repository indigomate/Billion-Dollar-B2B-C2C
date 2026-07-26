import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { PartnerLogos } from "./components/PartnerLogos";
import { InteractiveSandbox } from "./components/InteractiveSandbox";
import { Features } from "./components/Features";
import { Stats } from "./components/Stats";
import { Pricing } from "./components/Pricing";
import { Footer } from "./components/Footer";
import { Dashboard } from "./components/Dashboard/Dashboard";
import { Onboarding } from "./components/Onboarding/Onboarding";
import { Waitlist } from "./components/Waitlist/Waitlist";
import { InfoPage } from "./components/InfoPage";
import { AdminWaitlistDashboard } from "./components/Dashboard/AdminWaitlistDashboard";
import { Helmet } from "./components/Helmet";
import { SmoothScroll } from "./components/ui/SmoothScroll";
import { AuthModal } from "./components/Auth/AuthModal";
import { useEffect, useState } from "react";
import { useAuth } from "./hooks/useAuth";
import { motion, AnimatePresence } from "motion/react";
import { Loader2 } from "lucide-react";
import { syncPendingWaitlist } from "./lib/db-service";
import { isAdminEmail } from "./lib/admin";

export const navigate = (url: string) => {
  window.history.pushState({}, '', url);
  window.dispatchEvent(new Event('pushstate'));
};

export default function App() {
  const { user, profile, isReady, isAuthPending } = useAuth();
  const [path, setPath] = useState(window.location.pathname.replace(/\/$/, ""));

  useEffect(() => {
    // Attempt initial sync on mount
    syncPendingWaitlist().catch(err => {
      console.warn("Background waitlist sync check failed:", err);
    });

    // Set up a continuous sync runner that triggers every 30 seconds to sync any offline signups in the background 24/7
    const syncInterval = setInterval(() => {
      syncPendingWaitlist().catch(err => {
        console.warn("[HIDI BACKGROUND SYNC] Periodic auto-sync check failed:", err);
      });
    }, 30000);

    // Register online restoration sync handler
    const handleOnline = () => {
      console.log("[HIDI RESILIENCY] Device is back online! Triggering immediate waitlist sync...");
      syncPendingWaitlist().catch(err => {
        console.warn("[HIDI BACKGROUND SYNC] Instant online restoration sync failed:", err);
      });
    };
    window.addEventListener('online', handleOnline);

    return () => {
      clearInterval(syncInterval);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  useEffect(() => {
    const handleLocationChange = () => {
      const currentPath = window.location.pathname.replace(/\/$/, "");
      setPath(currentPath);
      if (currentPath === '/pricing') {
        setTimeout(() => {
          document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      }
    };

    window.addEventListener('pushstate', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);
    
    if (window.location.pathname.replace(/\/$/, "") === '/pricing') {
      setTimeout(() => {
        document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
      }, 300);
    }
    
    return () => {
      window.removeEventListener('pushstate', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);

  if (!isReady) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-6 font-sans relative">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />
        <div className="flex flex-col items-center space-y-6 relative z-10 text-center">
          <div className="flex flex-col gap-0.5 animate-pulse">
            <div className="w-8 h-2 bg-gray-900 rounded-full"></div>
            <div className="w-6 h-2 bg-[#1ABC9C] rounded-full"></div>
            <div className="w-4 h-2 bg-gray-900 rounded-full"></div>
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-[0.2em] text-gray-900 uppercase">HIDI</h1>
            <p className="text-[10px] font-bold text-gray-400 tracking-widest uppercase">Securing Enterprise Connection...</p>
          </div>
          <div className="w-36 h-1 bg-gray-200 rounded-full overflow-hidden relative">
            <div className="absolute top-0 left-0 h-full w-1/2 bg-gray-900 rounded-full animate-[loading-bar_1.2s_infinite_ease-in-out]" />
          </div>
        </div>
        <style>{`
          @keyframes loading-bar {
            0% { left: -50%; width: 30%; }
            50% { left: 25%; width: 50%; }
            100% { left: 120%; width: 30%; }
          }
        `}</style>
      </div>
    );
  }

  // --- COMPLIANCE ROUTE GUARDS ---
  
  // 1. Unauthenticated route guard: protect private workspace sub-paths
  if (!user && (path === '/dashboard' || path === '/seeker/dashboard' || path === '/onboarding' || path === '/seeker/onboarding' || path === '/earner/onboarding')) {
    setTimeout(() => navigate('/login'), 0);
    return null;
  }

  // 2. Onboarding route guard: protect dashboard if onboarding is not completed
  if (user && profile && profile.isFirstTimeOnboarding !== false && (path === '/dashboard' || path === '/seeker/dashboard')) {
    setTimeout(() => navigate('/onboarding'), 0);
    return null;
  }

  // 3. Reverse route guard: protect login/onboarding if already logged in and completed
  if (user && profile && profile.isFirstTimeOnboarding === false && (path === '/onboarding' || path === '/seeker/onboarding' || path === '/earner/onboarding' || path === '/login' || path === '/signup' || path === '/auth')) {
    setTimeout(() => navigate('/dashboard'), 0);
    return null;
  }

  // 4. Admin route guard: protect admin-only pathways from unauthorized users
  if (path === '/admin' || path === '/admin/waitlist') {
    if (!user || !profile || !isAdminEmail(profile.email)) {
      setTimeout(() => navigate('/'), 0);
      return null;
    }
  }

  let content;

  if (path === '/dashboard' || path === '/seeker/dashboard') {
    content = <Dashboard />;
  } else if (path === '/onboarding' || path === '/seeker/onboarding' || path === '/earner/onboarding') {
    content = <Onboarding />;
  } else if (path === '/waitlist') {
    content = <Waitlist />;
  } else if (path === '/admin' || path === '/admin/waitlist') {
    content = <AdminWaitlistDashboard />;
  } else if (
    path === '/info' || path.startsWith('/info/') ||
    path === '/privacy' || path.startsWith('/privacy/') ||
    path === '/terms' || path.startsWith('/terms/') ||
    path === '/support' || path.startsWith('/support/') ||
    path === '/security' || path.startsWith('/security/')
  ) {
    content = <InfoPage />;
  } else {
    const isAuthModalOpen = path === '/auth' || path === '/signup' || path === '/login';
    const initialAuthMode = path === '/signup' ? 'signup' : 'login';
    const searchParams = new URLSearchParams(window.location.search);
    const initialRole = searchParams.get('role') === 'earner' ? 'earner' : 'seeker';

    content = (
      <SmoothScroll>
        <div className="min-h-screen flex flex-col bg-[#F8F9FA] font-sans selection:bg-[#1ABC9C]/20 selection:text-[#0F2934] text-[#0F2934]">
          <Helmet 
            title={path === '/pricing' ? "HIDI Pricing | Invest in Your Job Placement Outcome" : "HIDI | Copy the people who already got hired"}
            description={path === '/pricing' ? "Unlock your global potential with our flexible lifetime token plans. Access verified CV blueprints and 1-on-1 interview screenings with absolute security." : "The premier peer-to-peer career marketplace for verified placement blueprints and insider screening simulations. Get hired by copying those who succeeded."}
            ogTitle={path === '/pricing' ? "HIDI Pricing | Invest in Your Job Placement Outcome" : "HIDI | Copy the people who already got hired"}
            ogDescription={path === '/pricing' ? "Unlock your global potential with our flexible lifetime token plans. Access verified CV blueprints and 1-on-1 interview screenings with absolute security." : "The premier peer-to-peer career marketplace for verified placement blueprints and insider screening simulations."}
            canonicalUrl={typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined}
          />
          <Header />
          <main className="flex-1 flex flex-col pt-16">
            <Hero />
            <PartnerLogos />
            <InteractiveSandbox />
            <Features />
            <Stats />
            <Pricing />
          </main>
          <Footer />
          <AuthModal 
            isOpen={isAuthModalOpen} 
            onClose={() => navigate("/")} 
            initialMode={initialAuthMode}
            initialRole={initialRole}
          />
        </div>
      </SmoothScroll>
    );
  }

  return (
    <>
      {content}
      <AnimatePresence>
        {isAuthPending && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-gray-950/60 backdrop-blur-md z-[999] flex flex-col items-center justify-center p-6"
            id="global-auth-loader"
          >
            <div className="flex flex-col items-center space-y-6 text-center max-w-sm animate-fade-in">
              <div className="relative flex items-center justify-center">
                <div className="w-16 h-16 rounded-full border-4 border-gray-800 border-t-[#1ABC9C] animate-spin" />
                <Loader2 className="absolute w-6 h-6 text-white animate-pulse" />
              </div>
              <div className="space-y-2">
                <h3 className="text-white font-bold tracking-wider text-sm uppercase">Securing Connection</h3>
                <p className="text-gray-400 text-xs font-medium leading-relaxed">
                  Verifying credentials and establishing a secure session with Firebase Auth...
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
