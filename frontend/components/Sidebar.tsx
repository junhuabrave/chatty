"use client";

import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  MessageSquarePlus,
  Trash2,
  Pencil,
  LogOut,
  Moon,
  Sun,
} from "lucide-react";
import { api, clearSession, getCachedUser } from "@/lib/api";
import type { Conversation, User } from "@/lib/types";

type Props = {
  activeId?: string;
  conversations: Conversation[];
  onChange: (next: Conversation[]) => void;
};

export default function Sidebar({ activeId, conversations, onChange }: Props) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [dark, setDark] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  useEffect(() => {
    setUser(getCachedUser());
    const d = document.documentElement.classList.contains("dark");
    setDark(d);
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    if (next) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
    localStorage.setItem("chatty-theme", next ? "dark" : "light");
  }

  async function newChat() {
    const c = await api.createConversation();
    onChange([c, ...conversations]);
    router.push(`/chat/${c.id}`);
  }

  async function remove(id: string) {
    if (!confirm("Delete this conversation? This cannot be undone.")) return;
    await api.deleteConversation(id);
    const next = conversations.filter((c) => c.id !== id);
    onChange(next);
    if (activeId === id) router.push("/chat");
  }

  async function startRename(c: Conversation) {
    setEditingId(c.id);
    setEditValue(c.title);
  }

  async function commitRename(id: string) {
    const title = editValue.trim();
    setEditingId(null);
    if (!title || title === conversations.find((c) => c.id === id)?.title) return;
    const updated = await api.renameConversation(id, title);
    onChange(conversations.map((c) => (c.id === id ? updated : c)));
  }

  function logout() {
    clearSession();
    router.replace("/login");
  }

  return (
    <aside className="h-dvh w-72 shrink-0 border-r border-paper-sunk dark:border-night-sunk bg-paper dark:bg-night flex flex-col">
      <div className="p-3">
        <button
          onClick={newChat}
          className="w-full flex items-center gap-2 rounded-xl border border-paper-sunk dark:border-night-sunk px-3 py-2.5 hover:bg-paper-soft dark:hover:bg-night-soft transition"
        >
          <MessageSquarePlus size={16} />
          <span className="text-sm font-medium">New chat</span>
        </button>
      </div>

      <div className="px-3 pt-1 pb-2 text-[10px] uppercase tracking-wider text-ink-muted">
        Conversations
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
        {conversations.length === 0 && (
          <p className="px-3 py-4 text-sm text-ink-muted">
            No conversations yet. Start one with “New chat”.
          </p>
        )}
        {conversations.map((c) => {
          const active = c.id === activeId;
          const editing = editingId === c.id;
          return (
            <div
              key={c.id}
              className={clsx(
                "group flex items-center gap-1 rounded-lg pl-2 pr-1 py-1 transition",
                active
                  ? "bg-paper-soft dark:bg-night-soft"
                  : "hover:bg-paper-soft dark:hover:bg-night-soft",
              )}
            >
              {editing ? (
                <input
                  autoFocus
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onBlur={() => commitRename(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitRename(c.id);
                    if (e.key === "Escape") setEditingId(null);
                  }}
                  className="flex-1 bg-transparent outline-none text-sm py-1"
                />
              ) : (
                <Link
                  href={`/chat/${c.id}`}
                  className="flex-1 truncate text-sm py-1"
                  title={c.title}
                >
                  {c.title}
                </Link>
              )}
              <button
                onClick={() => startRename(c)}
                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-paper-sunk dark:hover:bg-night-sunk transition"
                aria-label="Rename"
              >
                <Pencil size={13} />
              </button>
              <button
                onClick={() => remove(c.id)}
                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-paper-sunk dark:hover:bg-night-sunk transition"
                aria-label="Delete"
              >
                <Trash2 size={13} />
              </button>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-paper-sunk dark:border-night-sunk p-3 flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{user?.name || user?.email}</div>
          {user?.name && (
            <div className="text-xs text-ink-muted truncate">{user.email}</div>
          )}
        </div>
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg hover:bg-paper-soft dark:hover:bg-night-soft transition"
          aria-label="Toggle theme"
        >
          {dark ? <Sun size={15} /> : <Moon size={15} />}
        </button>
        <button
          onClick={logout}
          className="p-2 rounded-lg hover:bg-paper-soft dark:hover:bg-night-soft transition"
          aria-label="Log out"
        >
          <LogOut size={15} />
        </button>
      </div>
    </aside>
  );
}
