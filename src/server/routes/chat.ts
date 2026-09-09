import { Router, Response } from "express";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth";
import {
  ensureProfileStub,
  getConversationById,
  getOrCreateConversation,
  getProfileById,
  listConversationsForUser,
  listMessages,
  sendChatMessage,
  assertCanCreateConversation,
  MessagingLockedError,
} from "../lib/data-plane";

const router = Router();

router.get("/conversations", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const rows = await listConversationsForUser(uid);
    const enriched = await Promise.all(
      rows.map(async (c) => {
        const otherId = c.participantA === uid ? c.participantB : c.participantA;
        const other = await getProfileById(otherId);
        return {
          id: c.id,
          subject: c.subject,
          last_message_at: c.lastMessageAt,
          created_at: c.createdAt,
          other_user: other
            ? {
                id: other.id,
                full_name: other.fullName,
                role: other.accountType,
              }
            : { id: otherId, full_name: "HIDI User", role: "seeker" },
        };
      })
    );
    res.json({ conversations: enriched });
  } catch (err: any) {
    console.error("[CHAT] list conversations failed:", err);
    res.status(500).json({ error: err?.message || "Failed to list conversations" });
  }
});

router.post("/conversations", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const uid = (req.user as any)?.uid || req.user?.sub;
    if (!uid) return res.status(401).json({ error: "Missing user id" });
    const { other_user_id, subject, blueprint_id, context_label } = req.body || {};
    if (!other_user_id || other_user_id === uid) {
      return res.status(400).json({ error: "other_user_id is required" });
    }
    let other = await getProfileById(String(other_user_id));
    if (!other) {
      await ensureProfileStub({
        id: String(other_user_id),
        email: `${String(other_user_id)}@hidijobs.local`,
        fullName: "HIDI User",
      });
      other = await getProfileById(String(other_user_id));
    }
    if (!other) return res.status(404).json({ error: "User not found" });

    try {
      await assertCanCreateConversation(uid, String(other_user_id));
    } catch (gateErr) {
      if (gateErr instanceof MessagingLockedError) {
        return res.status(403).json({ error: gateErr.message, code: "messaging_locked" });
      }
      throw gateErr;
    }

    const row = await getOrCreateConversation({
      userId: uid,
      otherUserId: String(other_user_id),
      subject,
      blueprintId: blueprint_id ? String(blueprint_id) : undefined,
      contextLabel: context_label ? String(context_label) : undefined,
    });
    res.status(201).json({
      id: row.id,
      subject: row.subject,
      blueprint_id: row.blueprintId,
      context_label: row.contextLabel,
      other_user: { id: other.id, full_name: other.fullName, role: other.accountType },
    });
  } catch (err: any) {
    console.error("[CHAT] create conversation failed:", err);
    res.status(500).json({ error: err?.message || "Failed to create conversation" });
  }
});

router.get(
  "/conversations/:id/messages",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });
      const convo = await getConversationById(req.params.id);
      if (!convo) return res.status(404).json({ error: "Conversation not found" });
      if (convo.participantA !== uid && convo.participantB !== uid) {
        return res.status(403).json({ error: "Not a participant" });
      }
      const messages = await listMessages(req.params.id);
      res.json({
        messages: messages
          .slice()
          .reverse()
          .map((m) => ({
            id: m.id,
            sender_id: m.senderId,
            body: m.body,
            created_at: m.createdAt,
            mine: m.senderId === uid,
          })),
      });
    } catch (err: any) {
      console.error("[CHAT] list messages failed:", err);
      res.status(500).json({ error: err?.message || "Failed to list messages" });
    }
  }
);

router.post(
  "/conversations/:id/messages",
  authenticateToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = (req.user as any)?.uid || req.user?.sub;
      if (!uid) return res.status(401).json({ error: "Missing user id" });
      const { body } = req.body || {};
      if (!body || typeof body !== "string" || !body.trim()) {
        return res.status(400).json({ error: "body is required" });
      }
      const convo = await getConversationById(req.params.id);
      if (!convo) return res.status(404).json({ error: "Conversation not found" });
      if (convo.participantA !== uid && convo.participantB !== uid) {
        return res.status(403).json({ error: "Not a participant" });
      }
      const msg = await sendChatMessage({
        conversationId: req.params.id,
        senderId: uid,
        body: body.trim().slice(0, 4000),
      });
      res.status(201).json({
        id: msg.id,
        sender_id: msg.senderId,
        body: msg.body,
        created_at: msg.createdAt,
        mine: true,
      });
    } catch (err: any) {
      console.error("[CHAT] send failed:", err);
      res.status(500).json({ error: err?.message || "Failed to send message" });
    }
  }
);

export default router;
