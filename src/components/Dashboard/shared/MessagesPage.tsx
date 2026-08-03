import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  fetchConversations,
  fetchEarners,
  fetchMessages,
  sendMessage,
  startConversation,
} from "../../../lib/db-service";
import { DataState, EmptyState, PageHeader } from "../shell/ui";

export function MessagesPage() {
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
  const [otherIdInput, setOtherIdInput] = useState("");
  const [earners, setEarners] = useState<
    { id: string; full_name: string; current_company?: string | null }[]
  >([]);
  const [selectedEarner, setSelectedEarner] = useState("");

  const loadConvos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchConversations();
      setConversations(list);
      const fromQuery = searchParams.get("c");
      if (fromQuery) setActiveId(fromQuery);
      else if (!activeId && list[0]) setActiveId(list[0].id);
    } catch (e: any) {
      setError(e?.message || "Failed to load messages");
    } finally {
      setLoading(false);
    }
  }, [searchParams, activeId]);

  useEffect(() => {
    loadConvos();
    fetchEarners()
      .then(setEarners)
      .catch(() => setEarners([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    try {
      await sendMessage(activeId, draft.trim());
      setDraft("");
      setMessages(await fetchMessages(activeId));
      await loadConvos();
    } catch (err: any) {
      setError(err?.message || "Send failed");
    } finally {
      setSending(false);
    }
  };

  const startNew = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = selectedEarner || otherIdInput.trim();
    if (!target) return;
    try {
      const c = await startConversation(target);
      setOtherIdInput("");
      setSelectedEarner("");
      setActiveId(c.id);
      await loadConvos();
    } catch (err: any) {
      setError(err?.message || "Could not start chat");
    }
  };

  const active = conversations.find((c) => c.id === activeId);

  return (
    <div>
      <PageHeader
        title="Messages"
        description="Chat with earners from the directory, or continue an existing thread."
      />

      <DataState loading={loading} error={error} onRetry={loadConvos}>
        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4 min-h-[420px]">
          <aside className="bg-white border border-[var(--hidi-border)] rounded-2xl p-3 flex flex-col">
            <form onSubmit={startNew} className="space-y-2 mb-3">
              <select
                value={selectedEarner}
                onChange={(e) => setSelectedEarner(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--hidi-border)] text-xs"
              >
                <option value="">Message an earner…</option>
                {earners.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name}
                    {e.current_company ? ` · ${e.current_company}` : ""}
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
              <EmptyState title="No conversations" description="Pick an earner above to start." />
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

          <section className="bg-white border border-[var(--hidi-border)] rounded-2xl flex flex-col min-h-[420px]">
            {!activeId ? (
              <div className="flex-1 flex items-center justify-center p-6">
                <EmptyState title="Select a conversation" />
              </div>
            ) : (
              <>
                <div className="px-5 py-3 border-b border-[var(--hidi-border)]">
                  <p className="text-sm font-semibold">
                    {active?.other_user.full_name || "Conversation"}
                  </p>
                </div>
                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-sm ${
                        m.mine
                          ? "ml-auto bg-[var(--hidi-teal)] text-white"
                          : "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {m.body}
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={send}
                  className="p-4 border-t border-[var(--hidi-border)] flex gap-2"
                >
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message…"
                    className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[var(--hidi-teal)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    Send
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      </DataState>
    </div>
  );
}
