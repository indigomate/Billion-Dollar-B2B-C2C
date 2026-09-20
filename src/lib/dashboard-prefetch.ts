/** Warm the route chunk the seeker is about to open. */

export function prefetchDashboardPath(pathname: string): void {
  const path = pathname.replace(/\/$/, "") || "/dashboard";
  if (path === "/dashboard") {
    void import("../components/Dashboard/seeker/SeekerOverview");
    void import("../components/Dashboard/earner/EarnerOverview");
    void import("../components/Dashboard/lawyer/LawyerOverview");
    return;
  }
  if (path.startsWith("/dashboard/opportunities")) {
    void import("../components/Dashboard/seeker/SeekerOpportunities");
    return;
  }
  if (path.startsWith("/dashboard/marketplace")) {
    void import("../components/Dashboard/seeker/SeekerMarketplace");
    return;
  }
  if (path.startsWith("/dashboard/consultations")) {
    void import("../components/Dashboard/seeker/SeekerConsultations");
    return;
  }
  if (path.startsWith("/dashboard/cv")) {
    void import("../components/Dashboard/seeker/cv/CvStudio");
    return;
  }
  if (path.startsWith("/dashboard/applications")) {
    void import("../components/Dashboard/seeker/SeekerJobTracker");
    return;
  }
  if (path.startsWith("/dashboard/pipeline")) {
    void import("../components/Dashboard/seeker/SeekerPipeline");
    return;
  }
  if (path.startsWith("/dashboard/library")) {
    void import("../components/Dashboard/seeker/SeekerLibrary");
    return;
  }
  if (path.startsWith("/dashboard/wallet") || path.startsWith("/dashboard/plan")) {
    void import("../components/Dashboard/seeker/SeekerWallet");
    return;
  }
  if (path.startsWith("/dashboard/learn")) {
    void import("../components/Dashboard/seeker/SeekerLearn");
    return;
  }
  if (path.startsWith("/dashboard/settings")) {
    void import("../components/Dashboard/shared/DashboardSettings");
    return;
  }
  if (path.startsWith("/dashboard/messages")) {
    void import("../components/Dashboard/shared/MessagesPage");
    return;
  }
  if (path.startsWith("/dashboard/blueprints")) {
    void import("../components/Dashboard/earner/EarnerBlueprints");
    return;
  }
  if (path.startsWith("/dashboard/seekers")) {
    void import("../components/Dashboard/earner/EarnerSeekers");
    return;
  }
  if (path.startsWith("/dashboard/queue")) {
    void import("../components/Dashboard/earner/EarnerQueue");
    return;
  }
  if (path.startsWith("/dashboard/payouts")) {
    void import("../components/Dashboard/earner/EarnerPayouts");
    return;
  }
  if (path.startsWith("/dashboard/verification")) {
    void import("../components/Dashboard/earner/EarnerVerification");
    return;
  }
  if (path.startsWith("/dashboard/inquiries")) {
    void import("../components/Dashboard/lawyer/LawyerInquiries");
    return;
  }
  if (path.startsWith("/dashboard/corridors")) {
    void import("../components/Dashboard/lawyer/LawyerCorridors");
    return;
  }
  if (path.startsWith("/dashboard/compliance")) {
    void import("../components/Dashboard/lawyer/LawyerCompliance");
    return;
  }
}

export function prefetchOnIntent(pathname: string) {
  return {
    onMouseEnter: () => prefetchDashboardPath(pathname),
    onFocus: () => prefetchDashboardPath(pathname),
    onTouchStart: () => prefetchDashboardPath(pathname),
  };
}
