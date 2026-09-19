import { Navigate, useLocation } from "react-router-dom";
import { Header } from "../components/Header";
import { Hero } from "../components/Hero";
import { PartnerLogos } from "../components/PartnerLogos";
import { InteractiveSandbox } from "../components/InteractiveSandbox";
import { LegalPartnersSection } from "../components/LegalPartnersSection";
import { Features } from "../components/Features";
import { Stats } from "../components/Stats";
import { Pricing } from "../components/Pricing";
import { Footer } from "../components/Footer";
import { SmoothScroll } from "../components/ui/SmoothScroll";
import { useAuth } from "../hooks/useAuth";
import { destinationAfterAuth, postAuthPath } from "../lib/auth-flow";
import { persistSearchPathwayPrefs } from "../lib/referral";

export default function LandingPage() {
  const { user, profile, isReady } = useAuth();
  const location = useLocation();
  const path = location.pathname.replace(/\/$/, "");

  if (isReady && user && (path === "" || path === "/")) {
    return <Navigate to={postAuthPath(destinationAfterAuth(user, profile))} replace />;
  }

  if (typeof window !== "undefined") {
    persistSearchPathwayPrefs(location.search);
  }

  return (
    <SmoothScroll>
      <div className="min-h-screen flex flex-col bg-[#F8F9FA] font-sans selection:bg-[#1ABC9C]/20 selection:text-[#0F2934] text-[#0F2934]">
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
      </div>
    </SmoothScroll>
  );
}
