"use client";

import { FileText } from "lucide-react";
import type { ChatDocument } from "@/lib/types";

export default function DocumentChips({ docs }: { docs: ChatDocument[] }) {
  if (docs.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {docs.map((d) => (
        <span
          key={d.id}
          className="inline-flex items-center gap-1.5 rounded-full bg-paper-soft dark:bg-night-soft px-2.5 py-1 text-xs text-ink dark:text-paper"
          title={`${d.chunks} chunks indexed`}
        >
          <FileText size={12} />
          <span className="max-w-[180px] truncate">{d.filename}</span>
          <span className="text-ink-muted">· {d.chunks}</span>
        </span>
      ))}
    </div>
  );
}
