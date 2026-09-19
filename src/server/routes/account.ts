import { Router, Response, Request } from "express";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import { getAuth } from "firebase-admin/auth";
import { getFirebaseAdmin } from "../../lib/firebaseAdmin";
import {
  deleteAccountFromPg,
  exportAccountFromPg,
  getProfileById,
  listEntitlementBlueprintIds,
  listNotificationsForUser,
  markNotificationsRead,
  setAcceptingBookings,
  stripClientEntitlementFields,
  upsertProfile,
} from "../lib/data-plane";
import {
  ADMIN_LOGIN_ACCOUNTS,
  sha256Hex,
  signHidiSession,
} from "../lib/session-token";
import { isAdminEmail } from "../../lib/admin";
import { resolveOnboardingCompleteWrite } from "../../lib/auth-flow";
import { setJobDigestOptOut } from "../lib/job-digest-campaign";
import { setEducationOptOut } from "../lib/education-campaign";
import { attachReferralCode, getReferralSummary } from "../lib/referral";
import { sanitizeAccountDeleteError } from "../../lib/account-delete-error";

const router = Router();

/** Offline admin login → HMAC session token (used when Firebase Admin SDK is unavailable). */
router.post("/admin-login", async (req: Request, res: Response) => {
  try {
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }
    if (!isAdminEmail(email) || !ADMIN_LOGIN_ACCOUNTS[email]) {
      return res.status(401).json({ error: "Invalid admin credentials" });
    }
    const account = ADMIN_LOGIN_ACCOUNTS[email];
    const hashed = await sha256Hex(password);
    const hashedTrim = await sha256Hex(password.trim());
    if (hashed !== account.passHash && hashedTrim !== account.passHash) {
      return res.status(401).json({ error: "Invalid admin credentials" });
    }

    await upsertProfile(account.uid, {
      email,
      fullName: account.name,
      accountType: "seeker",
      isFirstTimeOnboarding: false,
    });

    const token = signHidiSession({
      sub: account.uid,
      uid: account.uid,
      email,
      role: "admin",
      expSeconds: 60 * 60 * 12,
    });

    res.json({
      token,
      user: {
        uid: account.uid,
        email,
        displayName: account.name,
        emailVerified: true,
      },
      profile: {
        uid: account.uid,
        email,
        fullName: account.name,
        role: "seeker",
        isAdmin: true,
        isFirstTimeOnboarding: false,
      },
    });
  } catch (err: any) {
    console.error("[AUTH] admin-login failed:", err);
    res.status(500).json({ error: err?.message || "Admin login failed" });
  }
});

function profileToClient(profile: NonNullable<Awaited<ReturnType<typeof getProfileById>>>, unlocked: string[]) {
  return {
    uid: profile.id,
    email: profile.email,
    role: profile.accountType as "seeker" | "earner" | "legal_partner",
    fullName: profile.fullName,
    isFirstTimeOnboarding: Boolean(profile.isFirstTimeOnboarding),
    onboardingData: profile.onboardingData,
    current_company: profile.currentCompany,
    subscription_status: profile.subscriptionStatus,
    subscription_plan: profile.subscriptionPlan || "free",
    cancel_at_period_end: Boolean(profile.cancelAtPeriodEnd),
    is_core_earner: Boolean(profile.isCoreEarner),
    monthly_guarantee_amount_cents: profile.monthlyGuaranteeAmountCents ?? null,
    unlocked_blueprints: unlocked,
    profile_verified: profile.profileVerified,
    success_score: profile.successScore,
    consultation_rate_cents: profile.consultationRateCents ?? null,
    scheduling_url: profile.schedulingUrl ?? null,
    accepting_bookings: profile.acceptingBookings !== false,
    stripe_connect_ready: Boolean(profile.stripeConnectAccountId),
    job_digest_opt_out: Boolean(profile.jobDigestOptOut),
    education_opt_out: Boolean(profile.educationOptOut),
  };
}

router.get("/me", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    let profile = await getProfileById(uid);
    if (!profile) {
      profile = await upsertProfile(uid, {
        email: req.user?.email || `${uid}@hidijobs.local`,
        fullName: "HIDI User",
        accountType: "seeker",
        isFirstTimeOnboarding: true,
      });
    }
    const unlocked = await listEntitlementBlueprintIds(uid);
    res.json(profileToClient(profile!, unlocked));
  } catch (err: any) {
    console.error("[ACCOUNT] GET /me failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load profile" });
  }
});

router.patch("/me", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    const cleaned = stripClientEntitlementFields((req.body || {}) as Record<string, unknown>);
    const email = String(cleaned.email || req.user?.email || `${uid}@hidijobs.local`);
    const fullName = cleaned.fullName != null ? String(cleaned.fullName) : undefined;
    const accountType =
      cleaned.role != null
        ? String(cleaned.role)
        : cleaned.accountType != null
          ? String(cleaned.accountType)
          : undefined;
    const currentCompany =
      cleaned.current_company !== undefined
        ? (cleaned.current_company as string | null)
        : cleaned.currentCompany !== undefined
          ? (cleaned.currentCompany as string | null)
          : undefined;
    const requestedFirstTime =
      cleaned.isFirstTimeOnboarding !== undefined
        ? Boolean(cleaned.isFirstTimeOnboarding)
        : undefined;
    const completeWrite = resolveOnboardingCompleteWrite({
      requestedFirstTime,
      emailVerified: Boolean(req.user?.email_verified),
      isAdmin: isAdminEmail(req.user?.email),
    });
    const isFirstTimeOnboarding = completeWrite.isFirstTimeOnboarding;
    const onboardingData =
      cleaned.onboardingData !== undefined ? cleaned.onboardingData : undefined;
    const consultationRateCents =
      cleaned.consultation_rate_cents !== undefined
        ? cleaned.consultation_rate_cents === null
          ? null
          : Math.max(0, Math.round(Number(cleaned.consultation_rate_cents)))
        : cleaned.consultationRateCents !== undefined
          ? cleaned.consultationRateCents === null
            ? null
            : Math.max(0, Math.round(Number(cleaned.consultationRateCents)))
          : undefined;
    const schedulingUrl =
      cleaned.scheduling_url !== undefined
        ? (cleaned.scheduling_url as string | null)
        : cleaned.schedulingUrl !== undefined
          ? (cleaned.schedulingUrl as string | null)
          : undefined;

    const profile = await upsertProfile(uid, {
      email,
      fullName,
      accountType,
      currentCompany,
      isFirstTimeOnboarding,
      onboardingData,
      consultationRateCents,
      schedulingUrl,
    });
    if (cleaned.job_digest_opt_out !== undefined || cleaned.jobDigestOptOut !== undefined) {
      const optOut = Boolean(
        cleaned.job_digest_opt_out !== undefined ? cleaned.job_digest_opt_out : cleaned.jobDigestOptOut
      );
      await setJobDigestOptOut(uid, optOut);
      if (profile) profile.jobDigestOptOut = optOut;
    }
    if (cleaned.education_opt_out !== undefined || cleaned.educationOptOut !== undefined) {
      const optOut = Boolean(
        cleaned.education_opt_out !== undefined ? cleaned.education_opt_out : cleaned.educationOptOut
      );
      await setEducationOptOut(uid, optOut);
      if (profile) profile.educationOptOut = optOut;
    }
    if (cleaned.accepting_bookings !== undefined) {
      await setAcceptingBookings(uid, Boolean(cleaned.accepting_bookings));
      profile!.acceptingBookings = Boolean(cleaned.accepting_bookings);
    }
    const referredCode =
      cleaned.referred_code !== undefined
        ? String(cleaned.referred_code || "")
        : cleaned.referredCode !== undefined
          ? String(cleaned.referredCode || "")
          : "";
    if (referredCode) {
      await attachReferralCode(uid, referredCode);
    }
    if (completeWrite.refuseComplete) {
      return res.status(403).json({
        error: "Confirm your email before finishing setup.",
        draftSaved: onboardingData !== undefined,
      });
    }
    const unlocked = await listEntitlementBlueprintIds(uid);
    res.json(profileToClient(profile!, unlocked));
  } catch (err: any) {
    console.error("[ACCOUNT] PATCH /me failed:", err);
    res.status(500).json({ error: err?.message || "Failed to update profile" });
  }
});

router.get("/referral", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const summary = await getReferralSummary(uid);
    if (!summary) return res.status(404).json({ error: "Profile not found" });
    res.json(summary);
  } catch (err: any) {
    console.error("[ACCOUNT] GET /referral failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load referral" });
  }
});

router.get("/notifications", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const limit = parseInt(String(req.query.limit || "20"), 10) || 20;
    const { rows, unreadCount } = await listNotificationsForUser(uid, limit);
    res.json({
      unread_count: unreadCount,
      notifications: rows.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        read: Boolean(n.read),
        metadata: n.metadata || {},
        created_at: n.createdAt,
      })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to load notifications" });
  }
});

router.post("/notifications/read", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).slice(0, 100) : undefined;
    await markNotificationsRead(uid, ids);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to update notifications" });
  }
});

router.get("/export", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const data = await exportAccountFromPg(uid);
    res.json(data);
  } catch (err: any) {
    console.error("[ACCOUNT] export failed:", err);
    res.status(500).json({ error: err?.message || "Export failed" });
  }
});

router.post("/delete", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const confirmation = String(req.body?.confirmation || "").trim().toUpperCase();
    if (confirmation !== "DELETE") {
      return res.status(400).json({ error: "Type DELETE to confirm permanent account removal" });
    }
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });

    await deleteAccountFromPg(uid);

    const adminApp = getFirebaseAdmin();
    if (adminApp) {
      try {
        await getAuth(adminApp).deleteUser(uid);
      } catch (authErr) {
        console.warn("[ACCOUNT] Auth user delete skipped/failed:", authErr);
      }
    }

    res.json({ ok: true, deleted: true });
  } catch (err: unknown) {
    console.error("[ACCOUNT] delete failed:", err);
    const raw = err instanceof Error ? err.message : "";
    res.status(500).json({ error: sanitizeAccountDeleteError(raw) });
  }
});

export default router;
