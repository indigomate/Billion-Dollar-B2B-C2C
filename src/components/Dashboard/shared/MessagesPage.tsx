import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import {
  fetchConversations,
  fetchEngagementsByRole,
  fetchInquiries,
  fetchIntroRequests,
  fetchMessages,
  sendMessage,
  startConversation,
} from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader } from "../shell/ui";
import { MESSAGING_BLOCKED_COPY } from "../../../lib/messaging-access";

type DirectoryPerson = { id: string; full_name: string; subtitle?: string };

export function MessagesPage() {
  const { profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [conversations, setConversations] = useState<
    {
      id: string;
      subject?: string | null;
      last_message_at?: string;
      other_user: { id: string; full_name: string; role: string };
    }[]
  >([]);
  const [activeId, setActiveId] = useState<string | null>(searchParams.get("c"));
  const [messages, setMessages] = useState<
    { id: string; body: string; mine: boolean; created_at?: string }[]
  >([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [otherIdInput, setOtherIdInput] = useState("");
  const [directory, setDirectory] = useState<DirectoryPerson[]>([]);
  const [selectedPerson, setSelectedPerson] = useState("");

  const role = profile?.role || "seeker";
  const isSeeker = role === "seeker";

  const loadConvos = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const list = await fetchConversations();
      setConversations(list);
      const fromQuery = searchParams.get("c");
      if (fromQuery) setActiveId(fromQuery);
      else if (!activeId && list[0]) setActiveId(list[0].id);
    } catch (e: any) {
      if (!opts?.silent) setError(e?.message || "Failed to load messages");
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [searchParams, activeId]);

  useEffect(() => {
    loadConvos();
    const loadDirectory = async () => {
      try {
        if (isSeeker) {
          if (!profile?.uid) return;
          const [engs, intros] = await Promise.all([
            fetchEngagementsByRole(profile.uid, "seeker"),
            fetchIntroRequests().catch(() => ({ intro_requests: [] })),
          ]);
          const byId = new Map<string, DirectoryPerson>();
          engs.forEach((e) => {
            if (!byId.has(e.earner_id)) {
              byId.set(e.earner_id, {
                id: e.earner_id,
                full_name: e.earner_name || "Corridor earner",
                subtitle: e.earner_company || "Booked consultation",
              });
            }
          });
          (intros.intro_requests || [])
            .filter((req) => req.status === "accepted")
            .forEach((req) => {
              if (!byId.has(req.earner_id)) {
                byId.set(req.earner_id, {
                  id: req.earner_id,
                  full_name: req.earner_name || "Corridor earner",
                  subtitle: "Accepted intro",
                });
              }
            });
          setDirectory(Array.from(byId.values()));
          return;
        }
        if (role === "earner" && profile?.uid) {
          const [engs, intros] = await Promise.all([
            fetchEngagementsByRole(profile.uid, "earner"),
            fetchIntroRequests().catch(() => ({ intro_requests: [] })),
          ]);
          const byId = new Map<string, DirectoryPerson>();
          engs.forEach((e) => {
            if (!byId.has(e.seeker_id)) {
              byId.set(e.seeker_id, {
                id: e.seeker_id,
                full_name: e.seeker_name || "Seeker",
                subtitle: "Booked consultation",
              });
            }
          });
          (intros.intro_requests || [])
            .filter((req) => req.status === "accepted")
            .forEach((req) => {
              if (!byId.has(req.seeker_id)) {
                byId.set(req.seeker_id, {
                  id: req.seeker_id,
                  full_name: req.seeker_name || "Seeker",
                  subtitle: "Accepted intro",
                });
              }
            });
          setDirectory(Array.from(byId.values()));
          return;
        }
        if (role === "legal_partner") {
          const data = await fetchInquiries();
          const byId = new Map<string, DirectoryPerson>();
          (data.inquiries || []).forEach((inq: any) => {
            if (inq.seeker_id && !byId.has(inq.seeker_id)) {
              byId.set(inq.seeker_id, {
                id: inq.seeker_id,
                full_name: inq.seeker_name || inq.seeker_email || "Seeker",
              });
            }
          });
          setDirectory(Array.from(byId.values()));
        }
      } catch {
        setDirectory([]);
      }
    };
    loadDirectory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.uid, role]);

  useEffect(() => {
    if (!activeId) return;
    setSearchParams({ c: activeId }, { replace: true });
    fetchMessages(activeId)
      .then(setMessages)
      .catch((e) => setError(e?.message || "Failed to load thread"));
    const t = setInterval(() => {
      fetchMessages(activeId).then(setMessages).catch(() => {});
    }, 8000);
    return () => clearInterval(t);
  }, [activeId, setSearchParams]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    setSending(true);
    setSendError(null);
    try {
      await sendMessage(activeId, draft.trim());
      setDraft("");
      setMessages(await fetchMessages(activeId));
      await loadConvos({ silent: true });
    } catch (err: any) {
      setSendError(err?.message || "Send failed");
    } finally {
      setSending(false);
    }
  };

  const startNew = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = selectedPerson || otherIdInput.trim();
    if (!target) return;
    try {
      const c = await startConversation(target);
      setOtherIdInput("");
      setSelectedPerson("");
      setActiveId(c.id);
      await loadConvos();
    } catch (err: any) {
      setError(err?.message || "Could not start chat");
    }
  };

  const active = conversations.find((c) => c.id === activeId);
  const pickerLabel = isSeeker
    ? "Message a booked or accepted earner…"
    : role === "legal_partner"
      ? "Message a seeker from inquiries…"
      : "Message a booked seeker…";

  return (
    <div>
      <PageHeader
        title="Messages"
        description={
          isSeeker
            ? "Chat is the workspace for a booked consultation or an accepted intro — not a cold DM."
            : "Continue threads with seekers from your consultations, accepted intros, or inquiries."
        }
      />

      <DataState loading={loading} error={error} onRetry={loadConvos}>
        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4 min-h-[420px]">
          <aside className="bg-white border border-[var(--hidi-border)] rounded-2xl p-3 flex flex-col">
            <form onSubmit={startNew} className="space-y-2 mb-3">
              <select
                value={selectedPerson}
                onChange={(e) => setSelectedPerson(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--hidi-border)] text-xs"
              >
                <option value="">{pickerLabel}</option>
                {directory.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                    {p.subtitle ? ` · ${p.subtitle}` : ""}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                {!isSeeker ? (
                  <details className="flex-1 group">
                    <summary className="text-[10px] text-gray-400 cursor-pointer list-none py-1">
                      Advanced: paste user ID
                    </summary>
                    <input
                      value={otherIdInput}
                      onChange={(e) => setOtherIdInput(e.target.value)}
                      placeholder="User ID"
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[var(--hidi-border)] text-xs"
                    />
                  </details>
                ) : (
                  <p className="flex-1 text-[10px] text-gray-400 py-1">
                    Directory lists booked consultations and accepted intros only.
                  </p>
                )}
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-[var(--hidi-slate)] text-white text-xs font-semibold cursor-pointer self-end"
                >
                  New
                </button>
              </div>
            </form>
            {conversations.length === 0 ? (
              <EmptyState
                title="No conversations"
                description={
                  isSeeker
                    ? "Book a paid consultation or wait for an accepted intro. " +
                      MESSAGING_BLOCKED_COPY
                    : "Accept an intro or open Message from a booked consultation."
                }
              />
            ) : (
              <ul className="space-y-1 overflow-y-auto flex-1">
                {conversations.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(c.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl text-sm cursor-pointer ${
                        activeId === c.id
                          ? "bg-[var(--hidi-teal)]/10 text-[var(--hidi-teal)]"
                          : "hover:bg-gray-50 text-gray-700"
                      }`}
                    >
                      <p className="font-semibold truncate">{c.other_user.full_name}</p>
                      <p className="text-[10px] uppercase tracking-wider text-gray-400 mt-0.5">
                        {c.other_user.role}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>

          <section className="bg-white border border-[var(--hidi-border)] rounded-2xl p-4 flex flex-col min-h-[360px]">
            {active ? (
              <>
                <div className="border-b border-[var(--hidi-border)] pb-3 mb-3">
                  <p className="text-sm font-semibold">{active.other_user.full_name}</p>
                  <p className="text-xs text-gray-500">{active.subject || "Conversation"}</p>
                </div>
                <ul className="flex-1 space-y-2 overflow-y-auto mb-3">
                  {messages.map((m) => (
                    <li
                      key={m.id}
                      className={`max-w-[85%] px-3 py-2 rounded-xl text-sm ${
                        m.mine
                          ? "ml-auto bg-[var(--hidi-teal)] text-white"
                          : "bg-gray-50 text-gray-800"
                      }`}
                    >
                      {m.body}
                    </li>
                  ))}
                </ul>
                <form onSubmit={send} className="flex gap-2">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message…"
                    className="flex-1 px-3 py-2 rounded-xl border border-[var(--hidi-border)] text-sm"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="px-4 py-2 rounded-xl bg-[var(--hidi-teal)] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    Send
                  </button>
                </form>
                {sendError ? (
                  <p className="mt-2 text-xs font-medium text-red-600">{sendError}</p>
                ) : null}
              </>
            ) : (
              <EmptyState title="Select a conversation" description="Choose a thread on the left." />
            )}
          </section>
        </div>
      </DataState>
    </div>
  );
}
