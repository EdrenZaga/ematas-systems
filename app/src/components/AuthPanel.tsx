"use client";

import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

interface AuthPanelProps {
  supabase: SupabaseClient | null;
}

/**
 * Email sign-in and sign-up form backed by Supabase Auth.
 */
export function AuthPanel({ supabase }: AuthPanelProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!supabase) {
    return (
      <section
        aria-label="Supabase Setup Required"
        className="bg-white border border-amber-300 rounded-xl p-6 shadow-xs"
      >
        <h2 className="text-lg font-bold text-slate-900">
          Connect Your Supabase Project
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Add <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
          and{" "}
          <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
          to{" "}
          <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">app/.env.local</code>{" "}
          and restart the dev server to enable sign-in and database sync.
        </p>
      </section>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 6) {
      setError("Enter a valid email and a password of at least 6 characters.");
      setNotice(null);
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInError) {
          setError(signInError.message);
        }
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        });
        if (signUpError) {
          setError(signUpError.message);
        } else if (!data.session) {
          setNotice(
            "Account created! Check your email inbox to confirm your address, then sign in.",
          );
        }
      }
    } catch {
      setError("Could not reach Supabase Auth. Check your network and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-label="Account Sign In"
      className="bg-white border border-slate-300 rounded-xl p-6 shadow-xs"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {mode === "signin" ? "Sign in to your study plan" : "Create your account"}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Your courses, assignments, and study sessions are saved privately to
            your account.
          </p>
        </div>
      </div>

      <div className="mt-4 inline-flex rounded-lg bg-slate-100 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setError(null);
            setNotice(null);
          }}
          className={`rounded-md px-3 py-1.5 transition-colors cursor-pointer ${
            mode === "signin"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setError(null);
            setNotice(null);
          }}
          className={`rounded-md px-3 py-1.5 transition-colors cursor-pointer ${
            mode === "signup"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Sign Up
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-4 flex flex-col gap-3">
        <div>
          <label
            htmlFor="auth-email"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@university.edu"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div>
          <label
            htmlFor="auth-password"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800"
          >
            {notice}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-1 w-full rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white py-2.5 px-4 text-sm font-semibold transition-colors cursor-pointer"
        >
          {loading
            ? "Please wait..."
            : mode === "signin"
              ? "Sign In"
              : "Create Account"}
        </button>
      </form>
    </section>
  );
}
