"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, setSession } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("test@chatty.local");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const auth = await api.login(email, password);
      setSession(auth);
      router.replace("/chat");
    } catch (err: any) {
      setError(err?.message ?? "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center px-6 py-12 bg-paper dark:bg-night">
      <div className="w-full max-w-sm animate-slide-up">
        <div className="mb-10 flex flex-col items-center gap-2">
          <div className="size-10 rounded-2xl bg-accent/90 flex items-center justify-center text-paper font-serif text-xl">
            C
          </div>
          <h1 className="text-2xl font-serif">Welcome back</h1>
          <p className="text-sm text-ink-muted">Sign in to continue your conversations.</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <Field
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            autoComplete="email"
            required
          />
          <Field
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            required
          />
          {error && (
            <div className="text-sm text-red-600 dark:text-red-400" role="alert">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-ink text-paper dark:bg-paper dark:text-ink py-2.5 font-medium shadow-soft hover:opacity-90 transition disabled:opacity-60"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-sm text-ink-muted text-center">
          No account?{" "}
          <Link className="text-accent hover:underline" href="/register">
            Create one
          </Link>
        </p>

        <div className="mt-10 rounded-xl border border-paper-sunk dark:border-night-sunk p-3 text-xs text-ink-muted">
          Test account pre-filled:&nbsp;
          <code className="font-mono">test@chatty.local / password123</code>
        </div>
      </div>
    </div>
  );
}

function Field(props: {
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-wide text-ink-muted mb-1.5">
        {props.label}
      </span>
      <input
        type={props.type}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        required={props.required}
        autoComplete={props.autoComplete}
        className="w-full rounded-xl border border-paper-sunk dark:border-night-sunk bg-paper dark:bg-night-soft px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-accent/40"
      />
    </label>
  );
}
