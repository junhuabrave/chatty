"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, setSession } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      const auth = await api.register(email, password, name || undefined);
      setSession(auth);
      router.replace("/chat");
    } catch (err: any) {
      setError(err?.message ?? "Registration failed");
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
          <h1 className="text-2xl font-serif">Create your account</h1>
          <p className="text-sm text-ink-muted">A single account stores all your chats.</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Name (optional)" type="text" value={name} onChange={setName} />
          <Field label="Email" type="email" value={email} onChange={setEmail} required />
          <Field
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            required
            autoComplete="new-password"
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
            {loading ? "Creating…" : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-sm text-ink-muted text-center">
          Already have one?{" "}
          <Link className="text-accent hover:underline" href="/login">
            Sign in
          </Link>
        </p>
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
