import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import {
  fetchConversations,
  fetchEarners,
  fetchEngagementsByRole,
  fetchInquiries,
  fetchMessages,
  sendMessage,
  startConversation,
} from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

type DirectoryPerson = { id: string; full_name: string; subtitle?: string };

const MESSAGE_POLL_MS = 30000;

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
          // Directory is route-scoped: seekers only see earners who serve their route.
          const earners = await fetchEarners();
          setDirectory(
            earners.map((e) => ({
              id: e.id,
              full_name: e.full_name,
              subtitle: e.routes?.[0]?.label || e.current_company || undefined,
            }))
          );
          return;
        }
        if (role === "earner" && profile?.uid) {
          const engs = await fetchEngagementsByRole(profile.uid, "earner");
          const byId = new Map<string, DirectoryPerson>();
          engs.forEach((e) => {
            if (!byId.has(e.seeker_id)) {
              byId.set(e.seeker_id, {
                id: e.seeker_id,
                full_name: e.seeker_name || "Seeker",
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
    // Polling every 8s was the single biggest drain on the API rate bucket.
    const poll = () => {
      if (document.visibilityState === "hidden") return;
      fetchMessages(activeId).then(setMessages).catch(() => {});
    };
    const t = setInterval(poll, MESSAGE_POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", poll);
    };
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
    ? "Message an earner…"
    : role === "legal_partner"
      ? "Message a seeker from inquiries…"
      : "Message a booked seeker…";

  return (
    <div>
      <PageHeader
        title="Messages"
        description={
          isSeeker
            ? "Chat with earners on your route, or continue an existing thread."
            : "Continue threads with seekers from your consultations or inquiries."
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
                    ? "Pick an earner above to start."
                    : "Accept an inquiry or open Message from your queue."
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
