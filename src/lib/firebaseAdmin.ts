/**
 * Firebase Admin (server-only). Auth token verify + Auth user delete.
 * Marketplace entitlements live in Postgres (see data-plane.ts).
 */
import { initializeApp, cert, getApps, App } from "firebase-admin/app";
import { getAuth, DecodedIdToken } from "firebase-admin/auth";
import fs from "fs";
import path from "path";
import {
  deleteAccountFromPg,
  exportAccountFromPg,
  grantBlueprintEntitlementPg,
  setSubscriptionStatusPg,
} from "../server/lib/data-plane";
import type { SubscriptionPlanId } from "../config/pricing";

let app: App | null = null;

function initAdminApp(): App | null {
  if (app) return app;
  if (getApps().length > 0) {
    app = getApps()[0]!;
    return app;
  }

  try {
    const jsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (jsonEnv) {
      const creds = JSON.parse(jsonEnv);
      app = initializeApp({ credential: cert(creds) });
      return app;
    }

    const filePath =
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      path.resolve(process.cwd(), "firebase-service-account.json");
    if (fs.existsSync(filePath)) {
      const creds = JSON.parse(fs.readFileSync(filePath, "utf8"));
      app = initializeApp({ credential: cert(creds) });
      return app;
    }

    console.warn(
      "[ADMIN] No FIREBASE_SERVICE_ACCOUNT_JSON / service account file — Auth Admin features limited"
    );
    return null;
  } catch (err) {
    console.error("[ADMIN] Failed to init firebase-admin:", err);
    return null;
  }
}

export function getFirebaseAdmin(): App | null {
  return initAdminApp();
}

export async function grantBlueprintEntitlement(opts: {
  seekerId: string;
  earnerId: string;
  blueprintId: string;
  blueprintTitle: string;
  amount: number;
  currency?: string;
  provider: "paddle" | "stripe" | "sandbox" | "wallet" | "allotment";
  providerTransactionId: string;
}): Promise<{ saleId: string }> {
  return grantBlueprintEntitlementPg(opts);
}

export async function setSubscriptionStatus(
  uid: string,
  status: "free" | "plus_subscriber",
  opts?: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string | null;
    subscriptionPeriodEnd?: Date | null;
    subscriptionPeriodStart?: Date | null;
    subscriptionPlan?: SubscriptionPlanId;
    cancelAtPeriodEnd?: boolean;
  }
): Promise<void> {
  await setSubscriptionStatusPg(uid, status, opts);
}

export async function verifyIdTokenAdmin(token: string): Promise<DecodedIdToken | null> {
  const adminApp = initAdminApp();
  if (!adminApp) return null;
  try {
    // No revocation check: that flag adds a Firebase round-trip to every API
    // call. Signature + expiry are still verified locally (tokens live 1h).
    return await getAuth(adminApp).verifyIdToken(token);
  } catch {
    return null;
  }
}

export async function exportUserAccountData(uid: string): Promise<Record<string, unknown>> {
  return exportAccountFromPg(uid);
}

export async function deleteUserAccount(uid: string): Promise<void> {
  await deleteAccountFromPg(uid);
  const adminApp = initAdminApp();
  if (adminApp) {
    await getAuth(adminApp).deleteUser(uid);
  }
}
