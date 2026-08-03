import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { DashboardShell } from "./shell/DashboardShell";
import { SeekerOverview } from "./seeker/SeekerOverview";
import { SeekerMarketplace } from "./seeker/SeekerMarketplace";
import { SeekerPipeline } from "./seeker/SeekerPipeline";
import { SeekerConsultations } from "./seeker/SeekerConsultations";
import { SeekerLibrary } from "./seeker/SeekerLibrary";
import { SeekerWallet } from "./seeker/SeekerWallet";
import { EarnerOverview } from "./earner/EarnerOverview";
import { EarnerBlueprints } from "./earner/EarnerBlueprints";
import { EarnerQueue } from "./earner/EarnerQueue";
import { EarnerPayouts } from "./earner/EarnerPayouts";
import { EarnerVerification } from "./earner/EarnerVerification";
import { LawyerOverview } from "./lawyer/LawyerOverview";
import { LawyerInquiries } from "./lawyer/LawyerInquiries";
import { LawyerCorridors } from "./lawyer/LawyerCorridors";
import { LawyerCompliance } from "./lawyer/LawyerCompliance";
import { DashboardSettings } from "./shared/DashboardSettings";
import { MessagesPage } from "./shared/MessagesPage";

function RoleHome() {
  const { profile } = useAuth();
  if (profile?.role === "earner") return <EarnerOverview />;
  if (profile?.role === "legal_partner") return <LawyerOverview />;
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
  const role = profile?.role || "seeker";
  if (!allow.includes(role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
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
          path="wallet"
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
