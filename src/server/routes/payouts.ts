import { Router, Response } from "express";
import Stripe from "stripe";
import { authenticateToken, requireAdmin, AuthenticatedRequest } from "../middleware/auth";
import {
  createPayoutRequest,
  getEarnerEarningsSummary,
  getPayoutById,
  getProfileById,
  listAllPendingPayouts,
  listPayoutRequests,
  setStripeConnectAccountId,
  updatePayoutRequestStatus,
  logAdminAction,
} from "../lib/data-plane";

const router = Router();

async function getStripe(): Promise<Stripe | null> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key);
}

async function requireEarner(uid: string) {
  const profile = await getProfileById(uid);
  if (!profile) return { error: "Profile not found", status: 404 as const };
  if (profile.accountType !== "earner") {
    return { error: "Payouts are only available to earners", status: 403 as const };
  }
  return { profile };
}

router.get("/summary", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireEarner(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const summary = await getEarnerEarningsSummary(uid);
    const profile = gate.profile!;
    res.json({
      gross_cents: summary.grossCents,
      held_cents: summary.heldCents,
      released_cents: summary.releasedCents,
      platform_fee_cents: summary.platformFeeCents,
      available_cents: summary.availableCents,
      paid_out_cents: summary.paidOutCents,
      pending_payout_cents: summary.pendingPayoutCents,
      sales_count: summary.salesCount,
      gross: summary.grossCents / 100,
      held: summary.heldCents / 100,
      available: summary.availableCents / 100,
      platform_fee: summary.platformFeeCents / 100,
      stripe_connect_account_id: profile.stripeConnectAccountId || null,
      connect_ready: Boolean(profile.stripeConnectAccountId),
    });
  } catch (err: any) {
    console.error("[PAYOUTS] summary failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load payout summary" });
  }
});

router.get("/", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireEarner(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const rows = await listPayoutRequests(uid);
    res.json({
      payouts: rows.map((p) => ({
        id: p.id,
        amount_cents: p.amountCents,
        amount: p.amountCents / 100,
        currency: p.currency,
        status: p.status,
        stripe_account_ref: p.stripeAccountRef,
        notes: p.notes,
        created_at: p.createdAt,
        processed_at: p.processedAt,
      })),
    });
  } catch (err: any) {
    console.error("[PAYOUTS] list failed:", err);
    res.status(500).json({ error: err?.message || "Failed to list payouts" });
  }
});

/** Create Stripe Connect Express account + onboarding link */
/**
 * Live Connect state so the earner sees what Stripe still needs (ID, bank
 * account) instead of a green tick that hides an unfinished onboarding.
 */
router.get("/connect/status", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireEarner(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }
    const accountId = gate.profile!.stripeConnectAccountId;
    if (!accountId) {
      return res.json({ linked: false, payouts_enabled: false, details_submitted: false, requirements: [] });
    }
    const stripe = await getStripe();
    if (!stripe) {
      return res.json({ linked: true, payouts_enabled: false, details_submitted: false, requirements: [], stripe_configured: false });
    }
    const account = await stripe.accounts.retrieve(accountId);
    const due = [
      ...(account.requirements?.currently_due || []),
      ...(account.requirements?.past_due || []),
    ];
    res.json({
      linked: true,
      stripe_configured: true,
      payouts_enabled: Boolean(account.payouts_enabled),
      details_submitted: Boolean(account.details_submitted),
      requirements: Array.from(new Set(due)),
      disabled_reason: account.requirements?.disabled_reason || null,
    });
  } catch (err: any) {
    console.error("[PAYOUTS] connect status failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load Connect status" });
  }
});

router.post("/connect/onboard", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireEarner(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const stripe = await getStripe();
    if (!stripe) {
      return res.status(503).json({ error: "Stripe is not configured" });
    }

    let accountId = gate.profile!.stripeConnectAccountId;
    if (!accountId) {
      const account = await stripe.accounts.create({
        type: "express",
        email: gate.profile!.email || undefined,
        capabilities: {
          transfers: { requested: true },
        },
        metadata: { hidi_earner_id: uid },
      });
      accountId = account.id;
      await setStripeConnectAccountId(uid, accountId);
    }

    const appUrl = process.env.APP_URL || process.env.FRONTEND_URL || "http://localhost:3000";
    const link = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${appUrl}/dashboard/payouts?connect=refresh`,
      return_url: `${appUrl}/dashboard/payouts?connect=return`,
      type: "account_onboarding",
    });

    res.json({ url: link.url, account_id: accountId });
  } catch (err: any) {
    console.error("[PAYOUTS] connect onboard failed:", err);
    res.status(500).json({ error: err?.message || "Failed to start Connect onboarding" });
  }
});

router.post("/request", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const gate = await requireEarner(uid);
    if ("error" in gate && gate.error) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const { amount_cents, amount, notes } = req.body || {};
    const amountCents =
      typeof amount_cents === "number"
        ? Math.round(amount_cents)
        : Math.round(Number(amount || 0) * 100);

    if (!amountCents || amountCents <= 0) {
      return res.status(400).json({ error: "amount_cents or amount is required" });
    }

    const connectId = gate.profile!.stripeConnectAccountId;
    const row = await createPayoutRequest({
      earnerId: uid,
      amountCents,
      stripeAccountRef: connectId || undefined,
      notes,
    });

    // Attempt automatic Stripe Connect transfer when account is linked
    const stripe = await getStripe();
    if (stripe && connectId) {
      try {
        const transfer = await stripe.transfers.create({
          amount: amountCents,
          currency: "usd",
          destination: connectId,
          metadata: {
            hidi_payout_id: row.id,
            hidi_earner_id: uid,
          },
        });
        const paid = await updatePayoutRequestStatus(row.id, {
          status: "paid",
          notes: `Stripe transfer ${transfer.id}`,
        });
        return res.status(201).json({
          id: paid!.id,
          amount_cents: paid!.amountCents,
          amount: paid!.amountCents / 100,
          status: paid!.status,
          created_at: paid!.createdAt,
          transfer_id: transfer.id,
          message: "Payout transferred via Stripe Connect.",
        });
      } catch (transferErr: any) {
        console.warn("[PAYOUTS] auto-transfer failed, leaving pending:", transferErr?.message);
        await updatePayoutRequestStatus(row.id, {
          status: "pending",
          notes: `Auto-transfer failed: ${transferErr?.message || "unknown"}. Awaiting admin.`,
        });
      }
    }

    res.status(201).json({
      id: row.id,
      amount_cents: row.amountCents,
      amount: row.amountCents / 100,
      status: row.status,
      created_at: row.createdAt,
      message: connectId
        ? "Payout queued — transfer will retry via admin."
        : "Payout request submitted. Connect Stripe or wait for admin to mark paid.",
    });
  } catch (err: any) {
    console.error("[PAYOUTS] request failed:", err);
    const msg = err?.message || "Failed to request payout";
    const status = msg.includes("Insufficient") ? 400 : 500;
    res.status(status).json({ error: msg });
  }
});

/** Admin: list pending payouts */
router.get("/admin/pending", requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const rows = await listAllPendingPayouts();
    res.json({
      payouts: rows.map((p) => ({
        id: p.id,
        earner_id: p.earnerId,
        earner_name: (p as any).earnerName || null,
        earner_email: (p as any).earnerEmail || null,
        amount_cents: p.amountCents,
        amount: p.amountCents / 100,
        status: p.status,
        stripe_account_ref: p.stripeAccountRef,
        notes: p.notes,
        created_at: p.createdAt,
      })),
    });
  } catch (err: any) {
    console.error("[PAYOUTS] admin list failed:", err);
    res.status(500).json({ error: err?.message || "Failed to list payouts" });
  }
});

/** Admin: mark paid / rejected / approved, optionally trigger Connect transfer */
router.patch("/admin/:id", requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { status, notes, force_transfer } = req.body || {};
    const allowed = ["pending", "approved", "paid", "rejected"];
    if (!status || !allowed.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${allowed.join(", ")}` });
    }

    const existing = await getPayoutById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Payout not found" });

    if (status === "paid" && force_transfer) {
      const stripe = await getStripe();
      const earner = await getProfileById(existing.earnerId);
      const dest = existing.stripeAccountRef || earner?.stripeConnectAccountId;
      if (stripe && dest) {
        try {
          const transfer = await stripe.transfers.create({
            amount: existing.amountCents,
            currency: "usd",
            destination: dest,
            metadata: { hidi_payout_id: existing.id },
          });
          const paid = await updatePayoutRequestStatus(existing.id, {
            status: "paid",
            notes: notes || `Admin transfer ${transfer.id}`,
          });
          return res.json({
            id: paid!.id,
            status: paid!.status,
            transfer_id: transfer.id,
          });
        } catch (e: any) {
          return res.status(502).json({ error: e?.message || "Stripe transfer failed" });
        }
      }
    }

    const row = await updatePayoutRequestStatus(existing.id, { status, notes });
    await logAdminAction({
      actorEmail: String(req.user?.email || "admin@hidijobs.com"),
      action: `payout_${status}`,
      targetType: "payout",
      targetId: existing.id,
      metadata: { notes, force_transfer: Boolean(force_transfer) },
    });
    res.json({
      id: row!.id,
      status: row!.status,
      notes: row!.notes,
      processed_at: row!.processedAt,
    });
  } catch (err: any) {
    console.error("[PAYOUTS] admin update failed:", err);
    res.status(500).json({ error: err?.message || "Failed to update payout" });
  }
});

export default router;
