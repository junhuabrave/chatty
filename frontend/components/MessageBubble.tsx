"use client";

import clsx from "clsx";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Message } from "@/lib/types";

type Props = {
  message: Pick<Message, "role" | "content">;
  streaming?: boolean;
};

export default function MessageBubble({ message, streaming }: Props) {
  const isUser = message.role === "user";
  return (
    <div
      className={clsx(
        "w-full flex animate-fade-in",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      <div
        className={clsx(
          "max-w-[85%] md:max-w-[75%] rounded-2xl px-4 py-3 shadow-soft",
          isUser
            ? "bg-ink text-paper dark:bg-paper dark:text-ink rounded-br-md"
            : "bg-paper-soft dark:bg-night-soft text-ink dark:text-paper rounded-bl-md",
        )}
      >
        <div
          className={clsx(
            "prose-chat text-[15px]",
            streaming && !isUser && "caret",
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
          )}
        </div>
      </div>
    </div>
  );
}
