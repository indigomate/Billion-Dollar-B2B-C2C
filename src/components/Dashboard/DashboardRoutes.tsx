import React from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { lazyNamed } from "../../lib/lazy-page";
import { DashboardShell } from "./shell/DashboardShell";

const SeekerOverview = lazyNamed(() => import("./seeker/SeekerOverview"), "SeekerOverview");
const SeekerMarketplace = lazyNamed(() => import("./seeker/SeekerMarketplace"), "SeekerMarketplace");
const SeekerPipeline = lazyNamed(() => import("./seeker/SeekerPipeline"), "SeekerPipeline");
const SeekerConsultations = lazyNamed(() => import("./seeker/SeekerConsultations"), "SeekerConsultations");
const SeekerLibrary = lazyNamed(() => import("./seeker/SeekerLibrary"), "SeekerLibrary");
const BlueprintWorkspace = lazyNamed(() => import("./seeker/BlueprintWorkspace"), "BlueprintWorkspace");
const SeekerWallet = lazyNamed(() => import("./seeker/SeekerWallet"), "SeekerWallet");
const SeekerOpportunities = lazyNamed(() => import("./seeker/SeekerOpportunities"), "SeekerOpportunities");
const SeekerJobTracker = lazyNamed(() => import("./seeker/SeekerJobTracker"), "SeekerJobTracker");
const CvStudio = lazyNamed(() => import("./seeker/cv/CvStudio"), "CvStudio");
const SeekerLearn = lazyNamed(() => import("./seeker/SeekerLearn"), "SeekerLearn");
const EarnerOverview = lazyNamed(() => import("./earner/EarnerOverview"), "EarnerOverview");
const EarnerBlueprints = lazyNamed(() => import("./earner/EarnerBlueprints"), "EarnerBlueprints");
const EarnerQueue = lazyNamed(() => import("./earner/EarnerQueue"), "EarnerQueue");
const EarnerSeekers = lazyNamed(() => import("./earner/EarnerSeekers"), "EarnerSeekers");
const EarnerSeekerGuide = lazyNamed(() => import("./earner/EarnerSeekerGuide"), "EarnerSeekerGuide");
const EarnerPayouts = lazyNamed(() => import("./earner/EarnerPayouts"), "EarnerPayouts");
const EarnerVerification = lazyNamed(() => import("./earner/EarnerVerification"), "EarnerVerification");
const LawyerOverview = lazyNamed(() => import("./lawyer/LawyerOverview"), "LawyerOverview");
const LawyerInquiries = lazyNamed(() => import("./lawyer/LawyerInquiries"), "LawyerInquiries");
const LawyerCorridors = lazyNamed(() => import("./lawyer/LawyerCorridors"), "LawyerCorridors");
const LawyerCompliance = lazyNamed(() => import("./lawyer/LawyerCompliance"), "LawyerCompliance");
const DashboardSettings = lazyNamed(() => import("./shared/DashboardSettings"), "DashboardSettings");
const MessagesPage = lazyNamed(() => import("./shared/MessagesPage"), "MessagesPage");

function DashboardLoading() {
  return (
    <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3 text-gray-500">
      <Loader2 className="w-6 h-6 animate-spin" />
      <p className="text-xs font-semibold uppercase tracking-wider">Loading workspace…</p>
    </div>
  );
}

function RoleHome() {
  const { profile } = useAuth();
  if (!profile) return <DashboardLoading />;
  if (profile.role === "earner") return <EarnerOverview />;
  if (profile.role === "legal_partner") return <LawyerOverview />;
  return <SeekerOverview />;
}

function RoleGuard({
  allow,
  children,
}: {
  allow: Array<"seeker" | "earner" | "legal_partner">;
  children: React.ReactNode;
}) {
  const { profile } = useAuth();
  if (!profile) return <DashboardLoading />;
  if (!allow.includes(profile.role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function LibraryWorkspaceRedirect() {
  const { blueprintId } = useParams<{ blueprintId: string }>();
  return <Navigate to={`/dashboard/library/${blueprintId}/overview`} replace />;
}

/** Nested dashboard routes — mounted at /dashboard/* */
export function DashboardRoutes() {
  return (
    <Routes>
      <Route element={<DashboardShell />}>
        <Route index element={<RoleHome />} />

        <Route path="marketplace" element={<RoleGuard allow={["seeker"]}><SeekerMarketplace /></RoleGuard>} />
        <Route path="opportunities" element={<RoleGuard allow={["seeker"]}><SeekerOpportunities /></RoleGuard>} />
        <Route path="applications" element={<RoleGuard allow={["seeker"]}><SeekerJobTracker /></RoleGuard>} />
        <Route path="cv" element={<RoleGuard allow={["seeker"]}><CvStudio /></RoleGuard>} />
        <Route path="pipeline" element={<RoleGuard allow={["seeker"]}><SeekerPipeline /></RoleGuard>} />
        <Route path="consultations" element={<RoleGuard allow={["seeker"]}><SeekerConsultations /></RoleGuard>} />
        <Route path="library" element={<RoleGuard allow={["seeker"]}><SeekerLibrary /></RoleGuard>} />
        <Route path="library/:blueprintId" element={<RoleGuard allow={["seeker"]}><LibraryWorkspaceRedirect /></RoleGuard>} />
        <Route path="library/:blueprintId/:tab" element={<RoleGuard allow={["seeker"]}><BlueprintWorkspace /></RoleGuard>} />
        <Route path="wallet" element={<RoleGuard allow={["seeker"]}><SeekerWallet /></RoleGuard>} />
        <Route path="plan" element={<RoleGuard allow={["seeker"]}><SeekerWallet /></RoleGuard>} />
        <Route path="learn" element={<RoleGuard allow={["seeker"]}><SeekerLearn /></RoleGuard>} />

        <Route path="blueprints" element={<RoleGuard allow={["earner"]}><EarnerBlueprints /></RoleGuard>} />
        <Route path="seekers" element={<RoleGuard allow={["earner"]}><EarnerSeekers /></RoleGuard>} />
        <Route path="seekers/:seekerId/:blueprintId" element={<RoleGuard allow={["earner"]}><EarnerSeekerGuide /></RoleGuard>} />
        <Route path="queue" element={<RoleGuard allow={["earner"]}><EarnerQueue /></RoleGuard>} />
        <Route path="payouts" element={<RoleGuard allow={["earner"]}><EarnerPayouts /></RoleGuard>} />
        <Route path="verification" element={<RoleGuard allow={["earner"]}><EarnerVerification /></RoleGuard>} />

        <Route path="inquiries" element={<RoleGuard allow={["legal_partner"]}><LawyerInquiries /></RoleGuard>} />
        <Route path="corridors" element={<RoleGuard allow={["legal_partner"]}><LawyerCorridors /></RoleGuard>} />
        <Route path="compliance" element={<RoleGuard allow={["legal_partner"]}><LawyerCompliance /></RoleGuard>} />

        <Route path="settings" element={<DashboardSettings />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

export default DashboardRoutes;
