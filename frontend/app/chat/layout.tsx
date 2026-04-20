"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, getToken } from "@/lib/api";
import Sidebar from "@/components/Sidebar";
import type { Conversation } from "@/lib/types";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const params = useParams<{ id?: string }>();
  const activeId = (params?.id as string) || undefined;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    (async () => {
      try {
        const list = await api.listConversations();
        setConversations(list);
      } finally {
        setReady(true);
      }
    })();
  }, [router]);

  // Expose a way for child pages to update sidebar state
  useEffect(() => {
    (window as any).__chatty_refresh = async () => {
      const list = await api.listConversations();
      setConversations(list);
    };
    return () => {
      delete (window as any).__chatty_refresh;
    };
  }, []);

  if (!ready) {
    return (
      <div className="flex h-dvh items-center justify-center text-ink-muted">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex h-dvh">
      <Sidebar
        activeId={activeId}
        conversations={conversations}
        onChange={setConversations}
      />
      <main className="flex-1 min-w-0 flex flex-col bg-paper dark:bg-night">
        {children}
      </main>
    </div>
  );
}
