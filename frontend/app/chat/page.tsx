"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquarePlus, Sparkles } from "lucide-react";
import { api } from "@/lib/api";

const STARTERS = [
  "Explain quantum entanglement like I'm 12.",
  "Draft a friendly follow-up email to a client who ghosted me.",
  "Summarise the attached PDF into 5 bullet points.",
  "Help me plan a weekend trip to Kyoto in May.",
];

export default function ChatIndex() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  async function startWith(text?: string) {
    if (creating) return;
    setCreating(true);
    try {
      const c = await api.createConversation();
      (window as any).__chatty_refresh?.();
      const qs = text ? `?first=${encodeURIComponent(text)}` : "";
      router.push(`/chat/${c.id}${qs}`);
    } finally {
      setCreating(false);
    }
  }

  useEffect(() => {
    // no-op; kept for future: focus handling etc.
  }, []);

  return (
    <div className="flex-1 min-h-0 flex items-center justify-center px-6">
      <div className="w-full max-w-2xl text-center animate-slide-up">
        <div className="mx-auto size-14 rounded-2xl bg-accent/90 flex items-center justify-center text-paper font-serif text-3xl mb-5">
          C
        </div>
        <h1 className="font-serif text-3xl">Good to see you.</h1>
        <p className="mt-2 text-ink-muted">
          Start a new chat, or pick one from the sidebar.
        </p>

        <button
          onClick={() => startWith()}
          disabled={creating}
          className="mt-8 inline-flex items-center gap-2 rounded-xl bg-ink text-paper dark:bg-paper dark:text-ink px-4 py-2.5 text-sm font-medium shadow-soft hover:opacity-90 transition disabled:opacity-60"
        >
          <MessageSquarePlus size={16} /> New chat
        </button>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {STARTERS.map((s) => (
            <button
              key={s}
              onClick={() => startWith(s)}
              className="text-left text-sm p-3 rounded-xl border border-paper-sunk dark:border-night-sunk hover:bg-paper-soft dark:hover:bg-night-soft transition flex gap-2"
            >
              <Sparkles size={14} className="mt-0.5 shrink-0 text-accent" />
              <span>{s}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
