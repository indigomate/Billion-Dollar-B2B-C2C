import React, { Suspense, useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, Menu } from "lucide-react";
import { useAuth } from "../../../hooks/useAuth";
import { DashboardNav, DashboardRole } from "./DashboardNav";
import { CorridorBar } from "./CorridorBar";
import { MobileDock } from "./MobileDock";
import { MobileMoreSheet } from "./MobileMoreSheet";
import { NotificationBell } from "./NotificationBell";
import { useDesktopLayout } from "./use-desktop-layout";
import { getApiUrl, hidiFetch } from "../../../lib/api-config";
import { getBearerToken } from "../../../lib/auth-token";
import { prefetchDashboardPath } from "../../../lib/dashboard-prefetch";
import { fetchNotifications, fetchWallet, startPathwaySubscriptionCheckout, startProductCheckout } from "../../../lib/db-service";

export function DashboardShell() {
  const { profile, isReady, refreshProfile } = useAuth();
  const [navOpen, setNavOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isDesktop = useDesktopLayout();
  const [purchaseNote, setPurchaseNote] = useState<string | null>(null);

  const role: DashboardRole =
    profile?.role === "earner" || profile?.role === "legal_partner"
      ? profile.role
      : "seeker";

  useEffect(() => {
    const purchase = searchParams.get("purchase");
    const sessionId = searchParams.get("session_id");
    if (purchase !== "success" || !sessionId) return;

    let cancelled = false;
    (async () => {
      try {
        const token = await getBearerToken();
        if (!token) return;
        const res = await hidiFetch(getApiUrl("/api/billing/confirm-session"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ sessionId }),
        });
        if (!cancelled) {
          const data = await res.json().catch(() => ({}));
          if (res.ok && data?.productType === "wallet_topup") {
            setPurchaseNote(
              `Previous pack credit confirmed — ${Number(data.credited_tokens || 0).toLocaleString()} leftover tokens added.`
            );
          } else if (res.ok && data?.productType === "subscription") {
            setPurchaseNote(data.plan_id === "free" ? "This subscription is no longer active." : "Subscription active.");
          } else if (res.ok && (data?.productType === "insider_session" || data?.productType === "consultation_booking")) {
            setPurchaseNote("Insider Session booked — check Consultations for your pipeline.");
          } else {
            setPurchaseNote(
              res.ok
                ? "Purchase confirmed — blueprint unlocked in your library."
                : data.error || "Unable to confirm payment yet."
            );
          }
          await refreshProfile();
        }
      } catch {
        if (!cancelled) setPurchaseNote("Unable to confirm purchase automatically.");
      } finally {
        const next = new URLSearchParams(searchParams);
        next.delete("purchase");
        next.delete("session_id");
        setSearchParams(next, { replace: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams, refreshProfile]);

  useEffect(() => {
    const plan = searchParams.get("plan");
    if (!plan || !isReady || !profile) return;
    if (profile.role !== "seeker" && profile.role !== "legal_partner") return;

    let cancelled = false;
    (async () => {
      try {
        if (plan === "pathway_subscription" || plan === "hidi_pro_subscription" || plan === "pro") {
          const result = await startPathwaySubscriptionCheckout("pro");
          if (!cancelled && result.checkoutUrl) window.location.href = result.checkoutUrl;
        } else if (plan === "starter" || plan === "premium") {
          const result = await startPathwaySubscriptionCheckout(plan);
          if (!cancelled && result.checkoutUrl) window.location.href = result.checkoutUrl;
        } else if (plan === "legal_solo" || plan === "legal_featured") {
          const result = await startPathwaySubscriptionCheckout(plan);
          if (!cancelled && result.checkoutUrl) window.location.href = result.checkoutUrl;
        } else if (plan === "insider_session") {
          const result = await startProductCheckout({
            blueprintId: "insider_session",
            blueprintTitle: "Insider Session",
            productType: "insider_session",
          });
          if (!cancelled && result.checkoutUrl) window.location.href = result.checkoutUrl;
        } else if (plan === "blueprint_unlock") {
          if (!cancelled) navigate("/dashboard/wallet");
        }
      } catch {
        /* user can retry from marketplace */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams, isReady, profile]);

  useEffect(() => {
    setNavOpen(false);
    prefetchDashboardPath(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    void fetchWallet().catch(() => undefined);
    void fetchNotifications(20).catch(() => undefined);
  }, []);

  return (
    <div className="hidi-app-shell bg-[var(--hidi-surface)] text-[var(--hidi-slate)] font-sans">
      {isDesktop ? <DashboardNav role={role} userProfile={profile} /> : null}
      <MobileMoreSheet role={role} isOpen={navOpen} onClose={() => setNavOpen(false)} />

      <div className="hidi-app-shell__main">
        <header className="hidi-chrome-row flex items-center gap-3 px-3 sm:px-5 bg-[var(--hidi-slate)] z-20 safe-x">
          {role !== "seeker" ? (
            <button
              type="button"
              className="lg:hidden p-2.5 rounded-lg hover:bg-white/10 cursor-pointer min-h-11 min-w-11 flex items-center justify-center text-white"
              onClick={() => setNavOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          ) : null}
          {isReady ? (
            <CorridorBar role={role} />
          ) : (
            <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Loading corridor…</p>
          )}
          {isReady && profile ? <NotificationBell role={role} /> : null}
        </header>

        <main className="hidi-app-shell__scroll safe-bottom">
          {purchaseNote ? (
            <div className="mx-4 sm:mx-6 mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-sm text-emerald-800 font-medium">
              {purchaseNote}
            </div>
          ) : null}
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-28 lg:pb-8">
            <Suspense
              fallback={
                <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3 text-gray-500">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <p className="text-xs font-semibold uppercase tracking-wider">Loading workspace…</p>
                </div>
              }
            >
              <Outlet context={{ role, profile }} />
            </Suspense>
          </div>
        </main>
        {role === "seeker" ? <MobileDock moreOpen={navOpen} onMore={() => setNavOpen(true)} /> : null}
      </div>
    </div>
  );
}
