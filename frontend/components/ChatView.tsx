"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, streamMessage } from "@/lib/api";
import type { ChatDocument, Conversation, Message } from "@/lib/types";
import MessageBubble from "./MessageBubble";
import Composer from "./Composer";
import DocumentChips from "./DocumentChips";

type Props = {
  conversationId: string;
  initialMessage?: string | null;
  onConversationUpdated: (c: Conversation) => void;
};

type DraftAssistant = { content: string } | null;

export default function ChatView({
  conversationId,
  initialMessage,
  onConversationUpdated,
}: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [docs, setDocs] = useState<ChatDocument[]>([]);
  const [draft, setDraft] = useState<DraftAssistant>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const busyRef = useRef(false);

  // Load history whenever the conversation changes
  useEffect(() => {
    let cancelled = false;
    setError(null);
    setDraft(null);
    setMessages([]);
    setDocs([]);
    (async () => {
      try {
        const [ms, ds] = await Promise.all([
          api.listMessages(conversationId),
          api.listDocuments(conversationId),
        ]);
        if (cancelled) return;
        setMessages(ms);
        setDocs(ds);
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? "Failed to load conversation");
      }
    })();
    return () => {
      cancelled = true;
      abortRef.current?.abort();
    };
  }, [conversationId]);

  // Auto-scroll to bottom on new content
  const lastLen = useMemo(
    () => messages.reduce((n, m) => n + m.content.length, 0) + (draft?.content.length ?? 0),
    [messages, draft],
  );
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lastLen, conversationId]);

  const send = useCallback(
    async (content: string) => {
      if (busyRef.current) return;
      setError(null);
      setBusy(true);
      busyRef.current = true;
      setDraft({ content: "" });

      const ac = new AbortController();
      abortRef.current = ac;

      try {
        await streamMessage(conversationId, content, {
          signal: ac.signal,
          onUserMessage: (m) => {
            setMessages((prev) => [
              ...prev,
              {
                id: m.id,
                conversation_id: conversationId,
                role: "user",
                content: m.content,
                created_at: new Date().toISOString(),
              },
            ]);
          },
          onDelta: (t) => {
            setDraft((d) => ({ content: (d?.content ?? "") + t }));
          },
          onDone: (payload) => {
            setMessages((prev) => [
              ...prev,
              {
                id: payload.id,
                conversation_id: conversationId,
                role: "assistant",
                content: payload.content,
                created_at: new Date().toISOString(),
              },
            ]);
            setDraft(null);
            if (payload.title) {
              onConversationUpdated({
                id: conversationId,
                title: payload.title,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                message_count: 0,
              });
            }
          },
          onError: (err) => setError(err),
        });
      } catch (e: any) {
        if (e?.name !== "AbortError") setError(e?.message ?? "Stream failed");
      } finally {
        setBusy(false);
        busyRef.current = false;
        abortRef.current = null;
      }
    },
    [conversationId, onConversationUpdated],
  );

  // If a starter message was passed in, auto-send it once per conversation.
  const sentInitialFor = useRef<string | null>(null);
  useEffect(() => {
    if (!initialMessage) return;
    if (sentInitialFor.current === conversationId) return;
    sentInitialFor.current = conversationId;
    // Fire after the message list has loaded (tiny delay avoids racing state set).
    const t = setTimeout(() => send(initialMessage), 40);
    return () => clearTimeout(t);
  }, [initialMessage, conversationId, send]);

  function stop() {
    abortRef.current?.abort();
    if (draft?.content) {
      setMessages((prev) => [
        ...prev,
        {
          id: `local-${Date.now()}`,
          conversation_id: conversationId,
          role: "assistant",
          content: draft.content + " …[stopped]",
          created_at: new Date().toISOString(),
        },
      ]);
    }
    setDraft(null);
    setBusy(false);
    busyRef.current = false;
  }

  async function attach(file: File) {
    try {
      const doc = await api.uploadDocument(conversationId, file);
      setDocs((prev) => [doc, ...prev]);
    } catch (e: any) {
      setError(e?.message ?? "Upload failed");
    }
  }

  const empty = messages.length === 0 && !draft;

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <header className="h-14 shrink-0 border-b border-paper-sunk dark:border-night-sunk flex items-center gap-3 px-5">
        <h2 className="text-sm font-medium text-ink-muted">Chat</h2>
        <div className="flex-1" />
        <DocumentChips docs={docs} />
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 md:px-8 py-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {empty && (
            <div className="mt-16 text-center animate-fade-in">
              <div className="mx-auto size-12 rounded-2xl bg-accent/90 flex items-center justify-center text-paper font-serif text-2xl mb-4">
                C
              </div>
              <h1 className="font-serif text-2xl">How can I help today?</h1>
              <p className="mt-2 text-sm text-ink-muted">
                Ask a question, paste something to summarise, or attach a PDF.
              </p>
            </div>
          )}

          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}

          {draft && (
            <MessageBubble
              key="draft"
              message={{ role: "assistant", content: draft.content || " " }}
              streaming
            />
          )}

          {error && (
            <div
              role="alert"
              className="mx-auto max-w-md text-sm text-red-600 dark:text-red-400 bg-red-500/5 border border-red-500/20 rounded-xl px-3 py-2"
            >
              {error}
            </div>
          )}

          <div ref={endRef} />
        </div>
      </div>

      <div className="border-t border-paper-sunk dark:border-night-sunk p-3 md:p-5">
        <div className="mx-auto max-w-3xl">
          <Composer onSend={send} onAttach={attach} busy={busy} onStop={stop} />
        </div>
      </div>
    </div>
  );
}
