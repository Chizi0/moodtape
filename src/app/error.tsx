"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Logo } from "@/components/Logo";

/** Shown when a page crashes. Your journal is safe: it's saved in this browser and your account. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Log the error reference only; no page content or journal text.
    console.error("[moodtape] page error", error.digest ?? error.name);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-16 sm:px-6">
      <Logo />
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
        <p className="text-foreground/70">
          This page hit a problem. Your journal is safe. Try again, or head back to your journal.
        </p>
        {error.digest && <p className="text-xs text-foreground/40">Reference: {error.digest}</p>}
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground"
        >
          Try again
        </button>
        <Link href="/journal" className="rounded-full border border-foreground/20 px-5 py-2.5 text-sm">
          Go to your journal
        </Link>
      </div>
    </main>
  );
}
