"use client";

import { Paperclip, Send, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Props = {
  onSend: (text: string) => void;
  onAttach?: (file: File) => void;
  busy: boolean;
  onStop?: () => void;
};

export default function Composer({ onSend, onAttach, busy, onStop }: Props) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    ta.style.height = "0px";
    ta.style.height = Math.min(ta.scrollHeight, 240) + "px";
  }, [value]);

  function submit() {
    const text = value.trim();
    if (!text || busy) return;
    onSend(text);
    setValue("");
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="w-full"
    >
      <div className="relative rounded-2xl border border-paper-sunk dark:border-night-sunk bg-paper dark:bg-night-soft shadow-soft focus-within:ring-2 focus-within:ring-accent/30 transition">
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          placeholder="Message Chatty…  (Shift+Enter for newline)"
          className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-12 text-[15px] leading-6 outline-none"
        />
        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
          <div className="flex items-center gap-1">
            {onAttach && (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.txt,.md,.markdown,.csv,.json,.log"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onAttach(f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="p-2 rounded-lg hover:bg-paper-soft dark:hover:bg-night-sunk transition text-ink-muted"
                  aria-label="Attach document"
                  title="Attach a document (PDF, txt, md)"
                >
                  <Paperclip size={16} />
                </button>
              </>
            )}
          </div>

          {busy ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-1.5 rounded-lg bg-ink text-paper dark:bg-paper dark:text-ink px-3 py-1.5 text-sm font-medium hover:opacity-90 transition"
            >
              <Square size={13} fill="currentColor" /> Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!value.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent text-paper px-3 py-1.5 text-sm font-medium hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <Send size={13} /> Send
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-ink-muted">
        Responses stream live. Attach a PDF or text file to ground answers in it.
      </p>
    </form>
  );
}
