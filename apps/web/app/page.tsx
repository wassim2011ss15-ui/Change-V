import Link from "next/link";
import { PLATFORM_LABELS, PLATFORMS } from "@change-v/shared";

export default function HomePage() {
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-20">
      <p className="text-sm font-bold tracking-[0.3em] text-cyan">CHANGE V</p>
      <h1 className="mt-5 text-5xl font-black tracking-tight sm:text-7xl">
        A safer place to <span className="text-accent">discover.</span>
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
        The new application foundation is ready. This page is an early shell; accounts, listings,
        and messaging are not implemented.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/auth/register"
          className="rounded-xl bg-cyan-400 px-5 py-3 font-bold text-slate-950 hover:bg-cyan-300"
        >
          Create account
        </Link>
        <Link
          href="/auth/login"
          className="rounded-xl border border-slate-600 px-5 py-3 font-semibold text-white hover:border-cyan-400"
        >
          Sign in
        </Link>
      </div>
      <section className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PLATFORMS.map((platform) => (
          <div key={platform} className="rounded-2xl border border-slate-700 bg-panel p-5">
            <h2 className="font-semibold">{PLATFORM_LABELS[platform]}</h2>
            <p className="mt-2 text-sm text-slate-400">Category planned for the prototype.</p>
          </div>
        ))}
      </section>
      <p className="mt-12 rounded-xl border border-amber-700/50 bg-amber-950/30 p-4 text-sm text-amber-100">
        Safety note: never share passwords, recovery codes, verification codes, or private email
        access. Listings are not proof of ownership, and platform transfer rules may prohibit
        account transfers.
      </p>
    </main>
  );
}
