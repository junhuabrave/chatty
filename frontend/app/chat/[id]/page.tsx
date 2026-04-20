"use client";

import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import ChatView from "@/components/ChatView";
import type { Conversation } from "@/lib/types";

function Inner() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const initial = search.get("first");

  function handleConvUpdated(_c: Conversation) {
    (window as any).__chatty_refresh?.();
  }

  return (
    <ChatView
      key={id}
      conversationId={id}
      initialMessage={initial}
      onConversationUpdated={handleConvUpdated}
    />
  );
}

export default function ChatConversationPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center text-ink-muted">
          Loading…
        </div>
      }
    >
      <Inner />
    </Suspense>
  );
}
