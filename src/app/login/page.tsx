"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useSyncExternalStore } from "react";
import { Logo } from "@/components/Logo";
import { safeReturnTo } from "@/lib/spotify-match";
import { completeSignIn, readSignInLink } from "@/lib/supabase/complete-sign-in";

const ERRORS: Record<string, string> = {
  link: "That sign-in link didn't work. It may have expired or been used already. Request a new one below.",
  otp_expired: "That sign-in link has expired. Request a new one below.",
  not_configured: "Sign-in isn't set up yet.",
};

/** True when running as an app installed to the home screen. */
function useInstalledApp(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    () => false,
  );
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-8 px-4 py-16 sm:px-6">
      <Logo />
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  );
}

function LoginForm() {
  const params = useSearchParams();
  const next = safeReturnTo(params.get("next"), "/journal");
  const linkError = params.get("error");
  const installed = useInstalledApp();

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
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
          <p className="text-foreground/70">
            We sent a sign-in link to <strong>{email}</strong>.
            {installed
              ? " Your email app will open it outside Moodtape, so instead: press and hold the link, choose Copy, then paste it below."
              : " Tap the link to sign in, or copy it and paste it below."}
          </p>
        </div>
        <PasteLink next={next} />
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
    <div className="flex flex-col gap-8">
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
          className="rounded-full bg-accent px-5 py-3 font-medium text-accent-foreground disabled:opacity-50"
        >
          {state === "sending" ? "Sending…" : "Email me a sign-in link"}
        </button>
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </form>

      <details className="rounded-2xl border border-foreground/10 p-4" open={installed}>
        <summary className="cursor-pointer text-sm font-medium">Already have a sign-in link?</summary>
        <div className="mt-3">
          <PasteLink next={next} />
        </div>
      </details>

      <p className="text-xs text-foreground/50">
        By signing in you agree to how Moodtape handles your data, described in the{" "}
        <Link href="/privacy" className="underline underline-offset-4">
          privacy notice
        </Link>
        .
      </p>
    </div>
  );
}

/** Finish signing in by pasting the link from the email, e.g. inside the installed app. */
function PasteLink({ next }: { next: string }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const link = readSignInLink(value);
    if (!link) {
      setError("That doesn't look like a Moodtape sign-in link. Copy the whole link from the email and try again.");
      return;
    }
    setBusy(true);
    try {
      await completeSignIn(link);
      router.replace(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That sign-in link didn't work.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label htmlFor="sign-in-link" className="text-sm text-foreground/70">
        Paste the sign-in link from your email
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="sign-in-link"
          type="url"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="https://…"
          className="min-w-0 flex-1 rounded-xl border border-foreground/15 bg-transparent px-4 py-2.5 text-sm outline-none placeholder:text-foreground/40 focus:border-foreground/40"
        />
        <button
          type="submit"
          disabled={!value.trim() || busy}
          className="rounded-full border border-foreground/20 px-5 py-2.5 text-sm font-medium disabled:opacity-40"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}
