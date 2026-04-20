"use client";

import type {
  AuthResponse,
  ChatDocument,
  Conversation,
  Message,
  User,
} from "./types";

const TOKEN_KEY = "chatty-token";
const USER_KEY = "chatty-user";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setSession(auth: AuthResponse) {
  window.localStorage.setItem(TOKEN_KEY, auth.access_token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
}

export function clearSession() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

export function getCachedUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type") && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(path, { ...init, headers });
  if (res.status === 401) {
    clearSession();
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      if (j?.detail) detail = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail);
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  // auth
  register: (email: string, password: string, name?: string) =>
    request<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name }),
    }),
  login: (email: string, password: string) =>
    request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<User>("/api/auth/me"),

  // conversations
  listConversations: () => request<Conversation[]>("/api/conversations"),
  createConversation: (title?: string) =>
    request<Conversation>("/api/conversations", {
      method: "POST",
      body: JSON.stringify({ title }),
    }),
  renameConversation: (id: string, title: string) =>
    request<Conversation>(`/api/conversations/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),
  deleteConversation: (id: string) =>
    request<void>(`/api/conversations/${id}`, { method: "DELETE" }),

  // messages
  listMessages: (cid: string) => request<Message[]>(`/api/conversations/${cid}/messages`),

  // documents (RAG)
  listDocuments: (cid: string) =>
    request<ChatDocument[]>(`/api/conversations/${cid}/documents`),
  uploadDocument: (cid: string, file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<ChatDocument>(`/api/conversations/${cid}/documents`, {
      method: "POST",
      body: fd,
    });
  },
};

/**
 * Stream a message over SSE using fetch + a manual ReadableStream parser.
 * We avoid EventSource because it can't send Authorization headers.
 */
export async function streamMessage(
  cid: string,
  content: string,
  handlers: {
    onUserMessage?: (m: { id: string; content: string }) => void;
    onDelta?: (text: string) => void;
    onDone?: (payload: { id: string; content: string; title: string | null }) => void;
    onError?: (err: string) => void;
    signal?: AbortSignal;
  },
): Promise<void> {
  const token = getToken();
  const res = await fetch(`/api/conversations/${cid}/messages/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ content }),
    signal: handlers.signal,
  });

  if (!res.ok || !res.body) {
    const msg = `Request failed: ${res.status}`;
    handlers.onError?.(msg);
    throw new Error(msg);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  // SSE parser: events are separated by blank lines.
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sep;
    while ((sep = buffer.indexOf("\n\n")) !== -1) {
      const raw = buffer.slice(0, sep);
      buffer = buffer.slice(sep + 2);

      let event = "message";
      const dataLines: string[] = [];
      for (const line of raw.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
      }
      const dataStr = dataLines.join("\n");
      if (!dataStr) continue;

      let data: any;
      try {
        data = JSON.parse(dataStr);
      } catch {
        continue;
      }

      if (event === "user_message") handlers.onUserMessage?.(data);
      else if (event === "delta") handlers.onDelta?.(data.content ?? "");
      else if (event === "done") handlers.onDone?.(data);
      else if (event === "error") handlers.onError?.(data.message ?? "Unknown error");
    }
  }
}
