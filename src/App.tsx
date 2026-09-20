import { lazy, Suspense, useEffect } from "react";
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
import { AuthScreen } from "./components/Auth/AuthScreen";
import { AuthActionScreen } from "./components/Auth/AuthActionScreen";
import { ConfirmEmailScreen } from "./components/Auth/ConfirmEmailScreen";
import { SeoManager } from "./components/SeoManager";
import { useAuth } from "./hooks/useAuth";
import { isAdminEmail } from "./lib/admin";
import { isPublicSignupRole } from "./config/launch";
import { needsEmailConfirmation } from "./lib/auth-flow";
import { lazyNamed } from "./lib/lazy-page";

const LandingPage = lazy(() => import("./pages/LandingPage"));
const DashboardRoutes = lazy(() => import("./components/Dashboard/DashboardRoutes"));
const AdminRoutes = lazy(() => import("./components/Dashboard/admin/AdminRoutes"));
const Onboarding = lazyNamed(() => import("./components/Onboarding/Onboarding"), "Onboarding");
const ForLawyers = lazyNamed(() => import("./components/ForLawyers"), "ForLawyers");
const InfoPage = lazyNamed(() => import("./components/InfoPage"), "InfoPage");
const BlueprintsHub = lazyNamed(() => import("./components/seo/BlueprintsHub"), "BlueprintsHub");
const BlueprintPublicPage = lazyNamed(() => import("./components/seo/BlueprintPublicPage"), "BlueprintPublicPage");
const BlogIndex = lazyNamed(() => import("./components/seo/BlogIndex"), "BlogIndex");
const BlogArticle = lazyNamed(() => import("./components/seo/BlogArticle"), "BlogArticle");
const PublicJobsPage = lazyNamed(() => import("./components/seo/PublicJobsPage"), "PublicJobsPage");
const GuidesIndex = lazyNamed(() => import("./components/seo/GuidesIndex"), "GuidesIndex");
const GuidePublicPage = lazyNamed(() => import("./components/seo/GuidePublicPage"), "GuidePublicPage");
const JoinCorridor = lazyNamed(() => import("./components/JoinCorridor"), "JoinCorridor");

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

function RouteFallback() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F8F9FA] text-gray-500">
      <Loader2 className="w-7 h-7 animate-spin" />
      <p className="text-xs font-semibold uppercase tracking-wider">Loading…</p>
    </div>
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

  if (needsEmailConfirmation(user, profile)) {
    return <Navigate to="/confirm-email" replace />;
  }

  if (profile && profile.isFirstTimeOnboarding !== false) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}

// Protected route guard for Onboarding
function ProtectedOnboardingGuard({ children }: { children: React.ReactNode }) {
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

  if (needsEmailConfirmation(user, profile)) {
    return <Navigate to="/confirm-email" replace />;
  }

  if (profile && profile.isFirstTimeOnboarding === false) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

// Protected route guard for the admin console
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

/** /waitlist → /signup (public signup is seekers only). */
function WaitlistRedirect() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const next = new URLSearchParams();
  const role = params.get("role");
  const email = params.get("email");
  if (isPublicSignupRole(role)) next.set("role", role);
  if (email) next.set("email", email);
  const qs = next.toString();
  return <Navigate to={qs ? `/signup?${qs}` : "/signup"} replace />;
}

// 404 Fallback page
function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-6 text-center font-sans">
      <div className="max-w-md space-y-6">
        <div className="text-6xl font-black text-gray-900 tracking-tight">404</div>
        <h1 className="text-2xl font-bold text-gray-800">Page Not Found</h1>
        <p className="text-sm text-gray-600 leading-relaxed">
          The page or blueprint pathway you are looking for does not exist or has been moved.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a
            href="/"
            className="px-6 py-3 bg-gray-900 hover:bg-gray-800 text-white font-semibold rounded-xl text-sm transition-all shadow-md"
          >
            Return to Home
          </a>
          <a
            href="/blueprints"
            className="px-6 py-3 border border-gray-200 hover:border-[#107A65] text-[#0F2934] font-semibold rounded-xl text-sm"
          >
            Browse blueprints
          </a>
          <a
            href="/blog"
            className="px-6 py-3 border border-gray-200 hover:border-[#107A65] text-[#0F2934] font-semibold rounded-xl text-sm"
          >
            Read the journal
          </a>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { isAuthPending } = useAuth();

  return (
    <BrowserRouter>
      <NavigationSetter />
      <ScrollToTopAndSection />
      <SeoManager />

      <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public Landing & Auth Modal routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/pricing" element={<LandingPage />} />
        <Route path="/login" element={<AuthScreen />} />
        <Route path="/signup" element={<AuthScreen />} />
        <Route path="/confirm-email" element={<ConfirmEmailScreen />} />
        <Route path="/auth/action" element={<AuthActionScreen />} />
        <Route path="/auth" element={<Navigate to="/login" replace />} />
        <Route path="/blueprints" element={<BlueprintsHub />} />
        <Route path="/blueprints/:slug" element={<BlueprintPublicPage />} />
        <Route path="/blog" element={<BlogIndex />} />
        <Route path="/blog/:slug" element={<BlogArticle />} />
        <Route path="/jobs" element={<PublicJobsPage />} />
        <Route path="/guides" element={<GuidesIndex />} />
        <Route path="/guides/:slug" element={<GuidePublicPage />} />
        <Route path="/join/:slug" element={<JoinCorridor />} />
        <Route path="/join" element={<JoinCorridor />} />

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
        <Route
          path="/earner/dashboard/*"
          element={
            <ProtectedDashboardGuard>
              <DashboardRoutes />
            </ProtectedDashboardGuard>
          }
        />

        {/* The waitlist is closed — old links land on open sign-up with their role intact. */}
        <Route path="/waitlist" element={<WaitlistRedirect />} />

        {/* Legal Partner Network Page */}
        <Route path="/for-lawyers" element={<ForLawyers />} />

        {/* Admin Dashboard */}
        <Route
          path="/admin/*"
          element={
            <ProtectedAdminGuard>
              <AdminRoutes />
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
      </Suspense>

      <AnimatePresence>
        {isAuthPending && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-gray-950/50 backdrop-blur-sm z-[999] flex flex-col items-center justify-center p-6"
            id="global-auth-loader"
          >
            <div className="flex flex-col items-center space-y-4 text-center max-w-xs">
              <Loader2 className="w-8 h-8 text-white animate-spin" />
              <div className="space-y-1">
                <h3 className="text-white font-semibold text-sm">Signing you in</h3>
                <p className="text-gray-300 text-xs font-medium leading-relaxed">
                  Taking you back to HIDI…
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </BrowserRouter>
  );
}
