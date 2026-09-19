import { eq, inArray, or } from "drizzle-orm";
import { db } from "../../db/index";
import {
  blueprintWorkspaces,
  chatMessages,
  conversations,
  earnerPayoutLedger,
  educationSends,
  engagements,
  entitlements,
  escrow,
  intakeBlueprints,
  jobApplications,
  jobCvs,
  jobDigestSends,
  jobReports,
  lawyerInquiries,
  notifications,
  payoutRequests,
  profiles,
  sales,
  savedBlueprints,
  seekerCvVault,
  seekerReferrals,
  subscriptionUsage,
  verificationSubmissions,
  walletLedger,
} from "../../db/schema";

/**
 * Permanently remove a seeker/earner profile and related rows.
 * Child deletes run first (safe FK order), then the profile, all in one transaction.
 */
export async function deleteAccountFromPg(uid: string): Promise<void> {
  if (!uid) throw new Error("Missing user id");

  await db.transaction(async (tx) => {
    const convos = await tx
      .select({ id: conversations.id })
      .from(conversations)
      .where(or(eq(conversations.participantA, uid), eq(conversations.participantB, uid)));
    const convoIds = convos.map((c) => c.id);
    if (convoIds.length) {
      await tx.delete(chatMessages).where(inArray(chatMessages.conversationId, convoIds));
    }
    await tx.delete(chatMessages).where(eq(chatMessages.senderId, uid));
    await tx
      .delete(conversations)
      .where(or(eq(conversations.participantA, uid), eq(conversations.participantB, uid)));

    await tx.delete(jobApplications).where(eq(jobApplications.seekerId, uid));
    await tx.delete(jobReports).where(eq(jobReports.seekerId, uid));
    await tx.delete(jobCvs).where(eq(jobCvs.seekerId, uid));
    await tx.delete(seekerCvVault).where(eq(seekerCvVault.seekerId, uid));
    await tx.delete(jobDigestSends).where(eq(jobDigestSends.seekerId, uid));
    await tx.delete(educationSends).where(eq(educationSends.seekerId, uid));
    await tx
      .delete(seekerReferrals)
      .where(or(eq(seekerReferrals.referrerId, uid), eq(seekerReferrals.refereeId, uid)));
    await tx.delete(notifications).where(eq(notifications.userId, uid));
    await tx.delete(subscriptionUsage).where(eq(subscriptionUsage.userId, uid));
    await tx.delete(walletLedger).where(eq(walletLedger.seekerId, uid));
    await tx.delete(savedBlueprints).where(eq(savedBlueprints.seekerId, uid));
    await tx.delete(payoutRequests).where(eq(payoutRequests.earnerId, uid));
    await tx.delete(verificationSubmissions).where(eq(verificationSubmissions.earnerId, uid));
    await tx
      .delete(lawyerInquiries)
      .where(or(eq(lawyerInquiries.seekerId, uid), eq(lawyerInquiries.lawyerId, uid)));
    await tx.delete(entitlements).where(eq(entitlements.seekerId, uid));
    await tx.delete(blueprintWorkspaces).where(eq(blueprintWorkspaces.seekerId, uid));
    await tx
      .delete(engagements)
      .where(or(eq(engagements.seekerId, uid), eq(engagements.earnerId, uid)));

    const ownedBlueprints = await tx
      .select({ id: intakeBlueprints.id })
      .from(intakeBlueprints)
      .where(eq(intakeBlueprints.earnerId, uid));
    const blueprintIds = ownedBlueprints.map((b) => b.id);
    if (blueprintIds.length) {
      await tx.delete(engagements).where(inArray(engagements.blueprintId, blueprintIds));
      await tx
        .update(conversations)
        .set({ blueprintId: null })
        .where(inArray(conversations.blueprintId, blueprintIds));
      await tx.delete(intakeBlueprints).where(eq(intakeBlueprints.earnerId, uid));
    }

    const seekerSales = await tx
      .select({ id: sales.id })
      .from(sales)
      .where(eq(sales.seekerId, uid));
    const saleIds = seekerSales.map((s) => s.id);
    if (saleIds.length) {
      await tx.delete(earnerPayoutLedger).where(inArray(earnerPayoutLedger.saleId, saleIds));
      await tx.update(engagements).set({ saleId: null }).where(inArray(engagements.saleId, saleIds));
    }
    await tx.delete(earnerPayoutLedger).where(eq(earnerPayoutLedger.earnerId, uid));
    await tx.delete(sales).where(eq(sales.seekerId, uid));

    await tx.delete(escrow).where(or(eq(escrow.seekerId, uid), eq(escrow.guideId, uid)));
    await tx.update(profiles).set({ referredByUserId: null }).where(eq(profiles.referredByUserId, uid));
    await tx.delete(profiles).where(eq(profiles.id, uid));
  });
}
