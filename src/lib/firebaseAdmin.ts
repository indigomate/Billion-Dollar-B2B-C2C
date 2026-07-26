/**
 * Firebase Admin (server-only). Grants entitlements that clients must not self-write.
 * Set FIREBASE_SERVICE_ACCOUNT_JSON to the full service-account JSON string.
 */
import { initializeApp, cert, getApps, App } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth, DecodedIdToken } from "firebase-admin/auth";
import fs from "fs";
import path from "path";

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
      "[ADMIN] No FIREBASE_SERVICE_ACCOUNT_JSON / service account file — server entitlements disabled"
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
  provider: "paddle" | "stripe" | "sandbox";
  providerTransactionId: string;
}): Promise<{ saleId: string }> {
  const adminApp = initAdminApp();
  if (!adminApp) {
    throw new Error("Firebase Admin not configured — cannot grant entitlements server-side");
  }

  const db = getFirestore(adminApp);
  const saleRef = db.collection("sales").doc();
  const userRef = db.collection("users").doc(opts.seekerId);

  await db.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    const existing = userSnap.exists ? userSnap.data()?.unlocked_blueprints || [] : [];
    const unlocked = Array.isArray(existing) ? [...existing] : [];
    if (!unlocked.includes(opts.blueprintId)) {
      unlocked.push(opts.blueprintId);
    }

    tx.set(saleRef, {
      seeker_id: opts.seekerId,
      earner_id: opts.earnerId || "marketplace",
      blueprint_id: opts.blueprintId,
      blueprint_title: opts.blueprintTitle,
      amount: opts.amount,
      currency: opts.currency || "USD",
      provider: opts.provider,
      provider_transaction_id: opts.providerTransactionId,
      created_at: new Date().toISOString(),
    });

    tx.set(
      userRef,
      {
        unlocked_blueprints: unlocked,
        updated_at: new Date().toISOString(),
      },
      { merge: true }
    );
  });

  return { saleId: saleRef.id };
}

export async function setSubscriptionStatus(
  uid: string,
  status: "free" | "plus_subscriber"
): Promise<void> {
  const adminApp = initAdminApp();
  if (!adminApp) throw new Error("Firebase Admin not configured");
  await getFirestore(adminApp).collection("users").doc(uid).set(
    {
      subscription_status: status,
      updated_at: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function verifyIdTokenAdmin(token: string): Promise<DecodedIdToken | null> {
  const adminApp = initAdminApp();
  if (!adminApp) return null;
  try {
    return await getAuth(adminApp).verifyIdToken(token, true);
  } catch {
    return null;
  }
}
