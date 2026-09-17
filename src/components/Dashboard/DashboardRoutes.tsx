import React from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { DashboardShell } from "./shell/DashboardShell";
import { SeekerOverview } from "./seeker/SeekerOverview";
import { SeekerMarketplace } from "./seeker/SeekerMarketplace";
import { SeekerPipeline } from "./seeker/SeekerPipeline";
import { SeekerConsultations } from "./seeker/SeekerConsultations";
import { SeekerLibrary } from "./seeker/SeekerLibrary";
import { BlueprintWorkspace } from "./seeker/BlueprintWorkspace";
import { SeekerWallet } from "./seeker/SeekerWallet";
import { SeekerOpportunities } from "./seeker/SeekerOpportunities";
import { SeekerJobTracker } from "./seeker/SeekerJobTracker";
import { CvStudio } from "./seeker/cv/CvStudio";
import { EarnerOverview } from "./earner/EarnerOverview";
import { EarnerBlueprints } from "./earner/EarnerBlueprints";
import { EarnerQueue } from "./earner/EarnerQueue";
import { EarnerSeekers } from "./earner/EarnerSeekers";
import { EarnerSeekerGuide } from "./earner/EarnerSeekerGuide";
import { EarnerPayouts } from "./earner/EarnerPayouts";
import { EarnerVerification } from "./earner/EarnerVerification";
import { LawyerOverview } from "./lawyer/LawyerOverview";
import { LawyerInquiries } from "./lawyer/LawyerInquiries";
import { LawyerCorridors } from "./lawyer/LawyerCorridors";
import { LawyerCompliance } from "./lawyer/LawyerCompliance";
import { DashboardSettings } from "./shared/DashboardSettings";
import { MessagesPage } from "./shared/MessagesPage";

function DashboardLoading() {
  return (
    <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3 text-gray-500">
      <Loader2 className="w-6 h-6 animate-spin" />
      <p className="text-xs font-semibold uppercase tracking-wider">Loading workspace…</p>
    </div>
  );
}

function RoleHome() {
  const { profile, isReady } = useAuth();
  if (!isReady || !profile) return <DashboardLoading />;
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
  const { profile, isReady } = useAuth();
  if (!isReady || !profile) return <DashboardLoading />;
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

        {/* Seeker */}
        <Route
          path="marketplace"
          element={
            <RoleGuard allow={["seeker"]}>
              <SeekerMarketplace />
            </RoleGuard>
          }
        />
        <Route
          path="opportunities"
          element={
            <RoleGuard allow={["seeker"]}>
              <SeekerOpportunities />
            </RoleGuard>
          }
        />
        <Route
          path="applications"
          element={
            <RoleGuard allow={["seeker"]}>
              <SeekerJobTracker />
            </RoleGuard>
          }
        />
        <Route
          path="cv"
          element={
            <RoleGuard allow={["seeker"]}>
              <CvStudio />
            </RoleGuard>
          }
        />
        <Route
          path="pipeline"
          element={
            <RoleGuard allow={["seeker"]}>
              <SeekerPipeline />
            </RoleGuard>
          }
        />
        <Route
          path="consultations"
          element={
            <RoleGuard allow={["seeker"]}>
              <SeekerConsultations />
            </RoleGuard>
          }
        />
        <Route
          path="library"
          element={
            <RoleGuard allow={["seeker"]}>
              <SeekerLibrary />
            </RoleGuard>
          }
        />
        <Route
          path="library/:blueprintId"
          element={
            <RoleGuard allow={["seeker"]}>
              <LibraryWorkspaceRedirect />
            </RoleGuard>
          }
        />
        <Route
          path="library/:blueprintId/:tab"
          element={
            <RoleGuard allow={["seeker"]}>
              <BlueprintWorkspace />
            </RoleGuard>
          }
        />
        <Route
          path="wallet"
          element={
            <RoleGuard allow={["seeker"]}>
              <SeekerWallet />
            </RoleGuard>
          }
        />
        <Route
          path="plan"
          element={
            <RoleGuard allow={["seeker"]}>
              <SeekerWallet />
            </RoleGuard>
          }
        />

        {/* Earner */}
        <Route
          path="blueprints"
          element={
            <RoleGuard allow={["earner"]}>
              <EarnerBlueprints />
            </RoleGuard>
          }
        />
        <Route
          path="seekers"
          element={
            <RoleGuard allow={["earner"]}>
              <EarnerSeekers />
            </RoleGuard>
          }
        />
        <Route
          path="seekers/:seekerId/:blueprintId"
          element={
            <RoleGuard allow={["earner"]}>
              <EarnerSeekerGuide />
            </RoleGuard>
          }
        />
        <Route
          path="queue"
          element={
            <RoleGuard allow={["earner"]}>
              <EarnerQueue />
            </RoleGuard>
          }
        />
        <Route
          path="payouts"
          element={
            <RoleGuard allow={["earner"]}>
              <EarnerPayouts />
            </RoleGuard>
          }
        />
        <Route
          path="verification"
          element={
            <RoleGuard allow={["earner"]}>
              <EarnerVerification />
            </RoleGuard>
          }
        />

        {/* Legal */}
        <Route
          path="inquiries"
          element={
            <RoleGuard allow={["legal_partner"]}>
              <LawyerInquiries />
            </RoleGuard>
          }
        />
        <Route
          path="corridors"
          element={
            <RoleGuard allow={["legal_partner"]}>
              <LawyerCorridors />
            </RoleGuard>
          }
        />
        <Route
          path="compliance"
          element={
            <RoleGuard allow={["legal_partner"]}>
              <LawyerCompliance />
            </RoleGuard>
          }
        />

        <Route path="settings" element={<DashboardSettings />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
