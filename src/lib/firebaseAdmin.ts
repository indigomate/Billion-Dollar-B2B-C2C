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
      "[ADMIN] No FIREBASE_SERVICE_ACCOUNT_JSON / service account file ΓÇö server entitlements disabled"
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
    throw new Error("Firebase Admin not configured ΓÇö cannot grant entitlements server-side");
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

/** GDPR-style export of the signed-in user's stored HIDI data. */
export async function exportUserAccountData(uid: string): Promise<Record<string, unknown>> {
  const adminApp = initAdminApp();
  if (!adminApp) throw new Error("Firebase Admin not configured");
  const db = getFirestore(adminApp);

  const [userSnap, salesSnap, engagementsAsSeeker, engagementsAsEarner, verificationSnap] =
    await Promise.all([
      db.collection("users").doc(uid).get(),
      db.collection("sales").where("seeker_id", "==", uid).get(),
      db.collection("engagements").where("seeker_id", "==", uid).get(),
      db.collection("engagements").where("earner_id", "==", uid).get(),
      db.collection("verification_requests").where("user_id", "==", uid).get(),
    ]);

  return {
    exported_at: new Date().toISOString(),
    user: userSnap.exists ? userSnap.data() : null,
    sales: salesSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    engagements: [
      ...engagementsAsSeeker.docs.map((d) => ({ id: d.id, ...d.data() })),
      ...engagementsAsEarner.docs.map((d) => ({ id: d.id, ...d.data() })),
    ],
    verification_requests: verificationSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
  };
}

/** Permanently delete Auth user + primary Firestore profile (server-only). */
export async function deleteUserAccount(uid: string): Promise<void> {
  const adminApp = initAdminApp();
  if (!adminApp) throw new Error("Firebase Admin not configured");
  const db = getFirestore(adminApp);
  const authApi = getAuth(adminApp);

  const batch = db.batch();
  batch.delete(db.collection("users").doc(uid));

  const seekers = await db.collection("seekers").where("userId", "==", uid).get();
  seekers.docs.forEach((d) => batch.delete(d.ref));

  const verifications = await db.collection("verification_requests").where("user_id", "==", uid).get();
  verifications.docs.forEach((d) => batch.delete(d.ref));

  await batch.commit();
  await authApi.deleteUser(uid);
}
