"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

const ERRORS: Record<string, string> = {
  link: "That sign-in link didn't work. It may have expired, been used already, or been opened in a different browser. Request a new one below.",
  otp_expired: "That sign-in link has expired. Request a new one below.",
  not_configured: "Sign-in isn't set up yet.",
};

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-8 px-4 py-16 sm:px-6">
      <Link href="/" className="font-semibold tracking-tight">
        Moodtape
      </Link>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  );
}

function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/journal";
  const linkError = params.get("error");

  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(linkError ? (ERRORS[linkError] ?? ERRORS.link) : null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't send the sign-in email. Try again.");
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the sign-in email.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <section className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
        <p className="text-foreground/70">
          We sent a sign-in link to <strong>{email}</strong>. Open it in <strong>this browser</strong> to continue.
        </p>
        <button
          type="button"
          onClick={() => setState("idle")}
          className="self-start text-sm text-foreground/60 underline underline-offset-4"
        >
          Use a different email
        </button>
      </section>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 text-foreground/70">We&apos;ll email you a link. No password needed.</p>
      </div>
      <label htmlFor="email" className="sr-only">
        Email
      </label>
      <input
        id="email"
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="you@example.com"
        className="rounded-xl border border-foreground/15 bg-transparent px-4 py-3 outline-none placeholder:text-foreground/40 focus:border-foreground/40"
      />
      <button
        type="submit"
        disabled={state === "sending"}
        className="rounded-full bg-foreground px-5 py-3 font-medium text-background disabled:opacity-50"
      >
        {state === "sending" ? "Sending…" : "Email me a sign-in link"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      <p className="text-xs text-foreground/50">
        By signing in you agree to how Moodtape handles your data, described in the{" "}
        <Link href="/privacy" className="underline underline-offset-4">
          privacy notice
        </Link>
        .
      </p>
    </form>
  );
}
