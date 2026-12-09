"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

type AuthMode = "login" | "register" | "forgot-password" | "reset-password" | "verify-email";
const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000").replace(
  /\/$/,
  "",
);

const copy: Record<AuthMode, { title: string; subtitle: string; submit: string }> = {
  login: {
    title: "Welcome back",
    subtitle: "Sign in to your CHANGE V account.",
    submit: "Sign in",
  },
  register: {
    title: "Create your account",
    subtitle: "Start with a verified email address.",
    submit: "Create account",
  },
  "forgot-password": {
    title: "Reset your password",
    subtitle: "We’ll send a reset link if an account exists.",
    submit: "Send reset link",
  },
  "reset-password": {
    title: "Choose a new password",
    subtitle: "Use at least 12 characters.",
    submit: "Update password",
  },
  "verify-email": {
    title: "Verify your email",
    subtitle: "We’re checking your one-time verification link.",
    submit: "Verify email",
  },
};

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (mode !== "verify-email") return;
    if (!token) {
      setError("This verification link is missing its token.");
      return;
    }
    let cancelled = false;
    void fetch(`${API_BASE}/auth/verify-email`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
      credentials: "include",
    })
      .then(async (response) => {
        const data = (await response.json()) as { message?: string; error?: string };
        if (!response.ok) throw new Error(data.error ?? "Unable to verify this email.");
        if (!cancelled) {
          setMessage(data.message ?? "Email verified.");
          setVerified(true);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Verification failed.");
      });
    return () => {
      cancelled = true;
    };
  }, [mode, token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const endpoint =
      mode === "login"
        ? "login"
        : mode === "register"
          ? "register"
          : mode === "forgot-password"
            ? "forgot-password"
            : "reset-password";
    const payload =
      mode === "register"
        ? { email, password, displayName }
        : mode === "reset-password"
          ? { token, password }
          : { email, password };
    try {
      const response = await fetch(`${API_BASE}/auth/${endpoint}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });
      const data = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) throw new Error(data.error ?? "The request could not be completed.");
      setMessage(data.message ?? "Done.");
      if (mode === "login") {
        router.push("/");
        router.refresh();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The request could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  const content = copy[mode];
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#070b14] px-5 py-12 text-white">
      <section className="w-full max-w-md rounded-3xl border border-slate-700 bg-[#101827] p-7 shadow-2xl sm:p-9">
        <Link href="/" className="text-xs font-black tracking-[0.35em] text-cyan-300">
          CHANGE V
        </Link>
        <h1 className="mt-7 text-3xl font-black tracking-tight">{content.title}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">{content.subtitle}</p>
        <p className="mt-1 text-xs text-slate-500" dir="rtl">
          واجهة عربية وإنجليزية — لا تشارك كلمات مرور حسابات المنصات الخارجية.
        </p>

        {mode === "verify-email" ? (
          <div className="mt-7">
            {message && (
              <p className="rounded-xl border border-emerald-700 bg-emerald-950/40 p-4 text-sm text-emerald-200">
                {message}
              </p>
            )}
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-800 bg-red-950/40 p-4 text-sm text-red-200"
              >
                {error}
              </p>
            )}
            {verified && (
              <Link
                href="/auth/login"
                className="mt-5 inline-block font-semibold text-cyan-300 hover:text-cyan-200"
              >
                Continue to sign in →
              </Link>
            )}
          </div>
        ) : (
          <form onSubmit={submit} className="mt-7 space-y-4">
            {mode === "register" && (
              <label className="block text-sm font-medium text-slate-200">
                Display name
                <input
                  required
                  minLength={2}
                  maxLength={60}
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-600 bg-[#080f1d] px-4 py-3 outline-none focus:border-cyan-400"
                  autoComplete="nickname"
                />
              </label>
            )}
            {mode !== "reset-password" && (
              <label className="block text-sm font-medium text-slate-200">
                Email address
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-600 bg-[#080f1d] px-4 py-3 outline-none focus:border-cyan-400"
                  autoComplete="email"
                />
              </label>
            )}
            {(mode === "login" || mode === "register" || mode === "reset-password") && (
              <label className="block text-sm font-medium text-slate-200">
                {mode === "reset-password" ? "New password" : "Password"}
                <input
                  required
                  type="password"
                  minLength={mode === "login" ? 1 : 12}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-600 bg-[#080f1d] px-4 py-3 outline-none focus:border-cyan-400"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                />
                {mode !== "login" && (
                  <span className="mt-1 block text-xs text-slate-500">At least 12 characters.</span>
                )}
              </label>
            )}
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-800 bg-red-950/40 p-3 text-sm text-red-200"
              >
                {error}
              </p>
            )}
            {message && (
              <p
                role="status"
                className="rounded-xl border border-emerald-700 bg-emerald-950/40 p-3 text-sm text-emerald-200"
              >
                {message}
              </p>
            )}
            <button
              disabled={busy}
              className="w-full rounded-xl bg-cyan-400 px-4 py-3 font-bold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Please wait…" : content.submit}
            </button>
          </form>
        )}

        <nav className="mt-7 flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-700 pt-5 text-sm text-cyan-300">
          {mode !== "login" && <Link href="/auth/login">Sign in</Link>}
          {mode !== "register" && <Link href="/auth/register">Create account</Link>}
          {mode !== "forgot-password" && mode !== "reset-password" && (
            <Link href="/auth/forgot-password">Forgot password?</Link>
          )}
        </nav>
      </section>
    </main>
  );
}
