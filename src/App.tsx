import { useEffect } from "react";
import { 
  BrowserRouter, 
  Routes, 
  Route, 
  Navigate, 
  useLocation, 
  useNavigate 
} from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { Loader2 } from "lucide-react";
import { HidiLogo } from "./components/ui/HidiLogo";

import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { PartnerLogos } from "./components/PartnerLogos";
import { InteractiveSandbox } from "./components/InteractiveSandbox";
import { LegalPartnersSection } from "./components/LegalPartnersSection";
import { Features } from "./components/Features";
import { Stats } from "./components/Stats";
import { Pricing } from "./components/Pricing";
import { Footer } from "./components/Footer";
import { DashboardRoutes } from "./components/Dashboard/DashboardRoutes";
import { Onboarding } from "./components/Onboarding/Onboarding";
import { Waitlist } from "./components/Waitlist/Waitlist";
import { ForLawyers } from "./components/ForLawyers";
import { InfoPage } from "./components/InfoPage";
import { AdminWaitlistDashboard } from "./components/Dashboard/AdminWaitlistDashboard";
import { AdminPayoutsDashboard } from "./components/Dashboard/AdminPayoutsDashboard";
import { AdminVerificationDashboard } from "./components/Dashboard/AdminVerificationDashboard";
import { Helmet } from "./components/Helmet";
import { SmoothScroll } from "./components/ui/SmoothScroll";
import { AuthModal } from "./components/Auth/AuthModal";

import { useAuth } from "./hooks/useAuth";
import { syncPendingWaitlist } from "./lib/db-service";
import { isAdminEmail } from "./lib/admin";

// Global navigation reference bridge so `import { navigate } from 'App'` works seamlessly everywhere
let globalNavigate: ((url: string) => void) | null = null;

export const navigate = (url: string) => {
  if (globalNavigate) {
    globalNavigate(url);
  } else {
    window.history.pushState({}, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
};

function NavigationSetter() {
  const routerNavigate = useNavigate();
  useEffect(() => {
    globalNavigate = (url: string) => {
      routerNavigate(url);
    };
    return () => {
      globalNavigate = null;
    };
  }, [routerNavigate]);
  return null;
}

function ScrollToTopAndSection() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (pathname.replace(/\/$/, "") === "/pricing") {
      setTimeout(() => {
        document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth" });
      }, 150);
      return;
    }
    if (hash) {
      const id = hash.replace(/^#/, "");
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      }, 150);
      return;
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

// Landing & Auth modal view wrapper
function LandingPage() {
  const { user, profile, isReady } = useAuth();
  const location = useLocation();
  const path = location.pathname.replace(/\/$/, "");

  // If user is already signed in and landing on home or auth routes, route them to their workspace
  if (isReady && user) {
    if (path === "" || path === "/" || path === "/login" || path === "/signup" || path === "/auth") {
      const destination = (profile && profile.isFirstTimeOnboarding === false) ? "/dashboard" : "/onboarding";
      return <Navigate to={destination} replace />;
    }
  }

  const isAuthModalOpen = path === "/auth" || path === "/signup" || path === "/login";
  const initialAuthMode = path === "/signup" ? "signup" : "login";
  const searchParams = new URLSearchParams(location.search);
  const roleParam = searchParams.get("role");
  const initialRole =
    roleParam === "earner" || roleParam === "legal_partner" ? roleParam : "seeker";
  // Persist pathway configurator picks for onboarding prefill
  if (typeof window !== "undefined") {
    const origin = searchParams.get("origin");
    const destination = searchParams.get("destination");
    const track = searchParams.get("track");
    if (origin || destination || track) {
      try {
        const existing = JSON.parse(sessionStorage.getItem("hidi_pathway_prefs") || "{}");
        sessionStorage.setItem(
          "hidi_pathway_prefs",
          JSON.stringify({
            ...existing,
            ...(origin ? { origin } : {}),
            ...(destination ? { destination } : {}),
            ...(track ? { track } : {}),
          })
        );
      } catch {
        /* ignore */
      }
    }
  }

  return (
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
          <LegalPartnersSection />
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

// Protected route guard for Dashboard
function ProtectedDashboardGuard({ children }: { children: React.ReactNode }) {
  const { user, profile, isReady } = useAuth();

  if (!isReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F8F9FA] text-gray-500">
        <Loader2 className="w-7 h-7 animate-spin" />
        <p className="text-xs font-semibold uppercase tracking-wider">Loading…</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (profile && profile.isFirstTimeOnboarding !== false) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}

// Protected route guard for Onboarding
function ProtectedOnboardingGuard({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (profile && profile.isFirstTimeOnboarding === false) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

// Protected route guard for Admin Waitlist Dashboard
function ProtectedAdminGuard({ children }: { children: React.ReactNode }) {
  const { user, profile, isReady } = useAuth();

  if (!isReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F8F9FA] text-gray-500">
        <Loader2 className="w-7 h-7 animate-spin" />
        <p className="text-xs font-semibold uppercase tracking-wider">Loading…</p>
      </div>
    );
  }

  if (!user || !profile?.email || !isAdminEmail(profile.email)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

// 404 Fallback page
function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-6 text-center font-sans">
      <div className="max-w-md space-y-6">
        <div className="text-6xl font-black text-gray-900 tracking-tight">404</div>
        <h2 className="text-2xl font-bold text-gray-800">Page Not Found</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          The page or blueprint pathway you are looking for does not exist or has been moved.
        </p>
        <button
          onClick={() => navigate("/")}
          className="px-6 py-3 bg-gray-900 hover:bg-gray-800 text-white font-semibold rounded-xl text-sm transition-all shadow-md cursor-pointer"
        >
          Return to Home
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const { isReady, isAuthPending } = useAuth();

  useEffect(() => {
    // Attempt initial waitlist sync on mount
    syncPendingWaitlist().catch(err => {
      console.warn("Background waitlist sync check failed:", err);
    });

    // Set up a continuous sync runner that triggers every 30 seconds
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

  if (!isReady) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-6 font-sans relative">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />
        <div className="flex flex-col items-center space-y-6 relative z-10 text-center">
          <div className="animate-pulse">
            <HidiLogo size="lg" />
          </div>
          <p className="text-[10px] font-bold text-gray-400 tracking-widest uppercase">Securing Enterprise Connection...</p>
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

  return (
    <BrowserRouter>
      <NavigationSetter />
      <ScrollToTopAndSection />
      
      <Routes>
        {/* Public Landing & Auth Modal routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/pricing" element={<LandingPage />} />
        <Route path="/login" element={<LandingPage />} />
        <Route path="/signup" element={<LandingPage />} />
        <Route path="/auth" element={<LandingPage />} />

        {/* Protected Onboarding routes */}
        <Route
          path="/onboarding"
          element={
            <ProtectedOnboardingGuard>
              <Onboarding />
            </ProtectedOnboardingGuard>
          }
        />
        <Route
          path="/seeker/onboarding"
          element={
            <ProtectedOnboardingGuard>
              <Onboarding />
            </ProtectedOnboardingGuard>
          }
        />
        <Route
          path="/earner/onboarding"
          element={
            <ProtectedOnboardingGuard>
              <Onboarding />
            </ProtectedOnboardingGuard>
          }
        />

        {/* Protected Dashboard routes */}
        <Route
          path="/dashboard/*"
          element={
            <ProtectedDashboardGuard>
              <DashboardRoutes />
            </ProtectedDashboardGuard>
          }
        />
        <Route
          path="/seeker/dashboard/*"
          element={
            <ProtectedDashboardGuard>
              <DashboardRoutes />
            </ProtectedDashboardGuard>
          }
        />

        {/* Public Waitlist */}
        <Route path="/waitlist" element={<Waitlist />} />

        {/* Legal Partner Network Page */}
        <Route path="/for-lawyers" element={<ForLawyers />} />

        {/* Admin Dashboard */}
        <Route
          path="/admin"
          element={
            <ProtectedAdminGuard>
              <AdminWaitlistDashboard />
            </ProtectedAdminGuard>
          }
        />
        <Route
          path="/admin/waitlist"
          element={
            <ProtectedAdminGuard>
              <AdminWaitlistDashboard />
            </ProtectedAdminGuard>
          }
        />
        <Route
          path="/admin/payouts"
          element={
            <ProtectedAdminGuard>
              <AdminPayoutsDashboard />
            </ProtectedAdminGuard>
          }
        />
        <Route
          path="/admin/verification"
          element={
            <ProtectedAdminGuard>
              <AdminVerificationDashboard />
            </ProtectedAdminGuard>
          }
        />

        {/* Info & Legal Pages */}
        <Route path="/info/*" element={<InfoPage />} />
        <Route path="/privacy/*" element={<InfoPage />} />
        <Route path="/terms/*" element={<InfoPage />} />
        <Route path="/support/*" element={<InfoPage />} />
        <Route path="/security/*" element={<InfoPage />} />

        {/* Fallback 404 Route */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>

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
    </BrowserRouter>
  );
}
