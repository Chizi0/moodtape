"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { entryStore, useEntries, useHydrated } from "@/hooks/useEntries";
import { libraryStore, useLibrary } from "@/hooks/useLibrary";
import { clearLocalData, flushSync, useSyncState } from "@/hooks/useSync";
import { browserSupabase } from "@/lib/supabase/browser";
import { deleteAllRemoteData } from "@/lib/supabase/remote";
import type { JournalEntry } from "@/lib/entries";
import { fitSummary } from "@/lib/playlist";

export default function AccountPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const entries = useEntries();
  const library = useLibrary();
  const { status, pending, email } = useSyncState();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const accounts = hydrated && browserSupabase() !== null;

  function exportData() {
    const data = {
      app: "Moodtape",
      exportedAt: new Date().toISOString(),
      entries: entryStore.list(),
      library: libraryStore.list(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `moodtape-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function signOut() {
    setBusy("signout");
    setError(null);
    const saved = await flushSync();
    if (
      !saved &&
      !window.confirm(
        `${pending} change(s) haven't been saved to your account yet and will be lost if you sign out now. Sign out anyway?`,
      )
    ) {
      setBusy(null);
      return;
    }
    await fetch("/auth/signout", { method: "POST" }).catch(() => {});
    await browserSupabase()?.auth.signOut({ scope: "local" });
    clearLocalData();
    router.replace("/login");
  }

  async function deleteData() {
    const where = accounts ? "from your account and this browser" : "from this browser";
    if (!window.confirm(`Delete all your journal entries, check-ins and saved playlists ${where}? This can't be undone.`)) return;
    setBusy("delete-data");
    setError(null);
    try {
      const supabase = browserSupabase();
      if (supabase) {
        await flushSync();
        await deleteAllRemoteData(supabase);
      }
      entryStore.replaceAll([]);
      libraryStore.replaceAll([]);
    } catch {
      setError("Couldn't delete your data from your account. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  async function deleteAccount() {
    if (
      !window.confirm(
        "Delete your Moodtape account and everything in it: entries, check-ins and saved playlists? This can't be undone. Playlists already saved to Spotify stay in Spotify.",
      )
    )
      return;
    setBusy("delete-account");
    setError(null);
    try {
      const supabase = browserSupabase();
      if (!supabase) return;
      const { error: rpcError } = await supabase.rpc("delete_my_account");
      if (rpcError) throw rpcError;
      await fetch("/auth/signout", { method: "POST" }).catch(() => {});
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      clearLocalData();
      router.replace("/?deleted=1");
    } catch {
      setError("Couldn't delete your account. Check your connection and try again.");
      setBusy(null);
    }
  }

  if (!hydrated) return null;

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
        {accounts ? (
          <p className="mt-1 text-foreground/70">
            Signed in as <strong>{email ?? "…"}</strong>
          </p>
        ) : (
          <p className="mt-1 text-foreground/70">Accounts aren&apos;t set up, so everything is saved in this browser only.</p>
        )}
      </header>

      {accounts && (
        <Section title="Sync">
          <p className="text-sm text-foreground/70">
            {status === "offline"
              ? `${pending} change(s) are saved in this browser only. They'll save to your account when you're back online.`
              : status === "syncing"
                ? "Saving to your account…"
                : "Your journal and library are saved to your account and available on any device you sign in on."}
          </p>
        </Section>
      )}

      <Section title="Your data">
        <p className="text-sm text-foreground/70">
          {entries.length} {entries.length === 1 ? "entry" : "entries"} and {library.length} saved{" "}
          {library.length === 1 ? "playlist" : "playlists"}.
        </p>
        <FitScore entries={entries} />
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={exportData} className="rounded-full border border-foreground/20 px-4 py-2 text-sm">
            Download my data (JSON)
          </button>
          <button
            type="button"
            onClick={deleteData}
            disabled={busy !== null}
            className="rounded-full px-4 py-2 text-sm text-red-600 hover:bg-red-600/10 disabled:opacity-50 dark:text-red-400"
          >
            {busy === "delete-data" ? "Deleting…" : "Delete all my data"}
          </button>
        </div>
      </Section>

      {accounts && (
        <Section title="Sign out">
          <p className="text-sm text-foreground/70">
            Signing out removes your journal from this browser. It stays in your account.
          </p>
          <button
            type="button"
            onClick={signOut}
            disabled={busy !== null}
            className="self-start rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-foreground disabled:opacity-50"
          >
            {busy === "signout" ? "Signing out…" : "Sign out"}
          </button>
        </Section>
      )}

      {accounts && (
        <Section title="Delete account">
          <p className="text-sm text-foreground/70">Permanently deletes your account and everything saved in it.</p>
          <button
            type="button"
            onClick={deleteAccount}
            disabled={busy !== null}
            className="self-start rounded-full border border-red-600/40 px-4 py-2 text-sm text-red-600 hover:bg-red-600/10 disabled:opacity-50 dark:text-red-400"
          >
            {busy === "delete-account" ? "Deleting…" : "Delete my account"}
          </button>
        </Section>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <p className="text-sm text-foreground/60">
        Read how Moodtape handles your data in the{" "}
        <Link href="/privacy" className="underline underline-offset-4">
          privacy notice
        </Link>
        .
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-foreground/10 pt-5">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** How often playlists fit how you wanted to feel, from your own 👍/👎 answers. */
function FitScore({ entries }: { entries: readonly JournalEntry[] }) {
  const { made, rated, fit } = fitSummary(entries.map((e) => e.playlist));
  if (!made) return null;
  return (
    <p className="text-sm text-foreground/70">
      {rated === 0
        ? `${made} ${made === 1 ? "playlist" : "playlists"} made. Rate them with 👍 or 👎 to see how well they fit.`
        : `${fit} of ${rated} rated ${rated === 1 ? "playlist" : "playlists"} fit how you wanted to feel (${Math.round((fit / rated) * 100)}%).`}
    </p>
  );
}
