"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { safeReturnTo } from "@/lib/spotify-match";
import { completeSignIn, readSignInLink } from "@/lib/supabase/complete-sign-in";

/**
 * Where the sign-in email link lands. The session arrives in the URL (in the part after #,
 * which never reaches the server), so this page finishes signing in in the browser.
 */
export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  // The link is single-use and is wiped from the address bar below, so read it only once
  // (React may run this effect twice in development).
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const url = window.location.href;
    const next = safeReturnTo(new URL(url).searchParams.get("next"), "/journal");
    // Remove the tokens from the address bar and history straight away.
    window.history.replaceState(null, "", window.location.pathname);

    const link = readSignInLink(url);
    if (!link) {
      router.replace("/login?error=link");
      return;
    }
    completeSignIn(link)
      .then(() => router.replace(next))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "That sign-in link didn't work."));
  }, [router]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-16 sm:px-6">
      <Logo />
      {error ? (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-foreground/80">
            {error}
          </p>
          <button
            type="button"
            onClick={() => router.replace("/login")}
            className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground"
          >
            Back to sign in
          </button>
        </div>
      ) : (
        <p aria-live="polite" className="flex items-center gap-3 text-foreground/70">
          <span className="size-3 animate-pulse rounded-full bg-accent" aria-hidden />
          Signing you in…
        </p>
      )}
    </main>
  );
}
