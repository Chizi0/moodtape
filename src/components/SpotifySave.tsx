"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EntryStorageError } from "@/lib/entries";
import type { Playlist, SpotifySave as SpotifySaveResult } from "@/lib/playlist";

type Status = { configured: boolean; connected: boolean } | null;

/** Messages for ?spotify=… after returning from Spotify login. */
const RETURN_MESSAGES: Record<string, string> = {
  denied: "Spotify connection was cancelled.",
  state: "The Spotify login took too long or was interrupted. Try connecting again.",
  token: "Couldn't finish connecting to Spotify. Try again.",
  not_configured:
    "Spotify isn't set up. Check SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REDIRECT_URI and SESSION_SECRET in .env.local.",
};

/** Connect Spotify / Save to Spotify / Open in Spotify for one playlist. `onSaved` stores the result. */
export function SpotifySave({
  playlist,
  onSaved,
}: {
  playlist: Pick<Playlist, "title" | "description" | "tracks" | "spotify">;
  onSaved: (result: SpotifySaveResult) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const returned = searchParams.get("spotify");

  const [status, setStatus] = useState<Status>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(returned ? (RETURN_MESSAGES[returned] ?? null) : null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/spotify/status")
      .then((res) => res.json())
      .then((data: Status) => !cancelled && setStatus(data))
      .catch(() => !cancelled && setStatus({ configured: true, connected: false }));
    return () => {
      cancelled = true;
    };
  }, []);

  // Tidy the ?spotify=… flag out of the address bar once read.
  useEffect(() => {
    if (returned) router.replace(pathname, { scroll: false });
  }, [returned, pathname, router]);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/spotify/playlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: playlist.title,
          description: playlist.description,
          tracks: playlist.tracks.map(({ title, artist }) => ({ title, artist })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === "not_connected") setStatus((s) => (s ? { ...s, connected: false } : s));
        throw new Error(data.error ?? "Couldn't save to Spotify. Try again.");
      }
      const result: SpotifySaveResult = { ...data, savedAt: new Date().toISOString() };
      onSaved(result);
    } catch (err) {
      setError(err instanceof EntryStorageError || err instanceof Error ? err.message : "Couldn't save to Spotify.");
    } finally {
      setSaving(false);
    }
  }

  async function disconnect() {
    await fetch("/api/auth/spotify/logout", { method: "POST" }).catch(() => {});
    setStatus((s) => (s ? { ...s, connected: false } : s));
  }

  const saved = playlist.spotify;
  const loginHref = `/api/auth/spotify/login?returnTo=${encodeURIComponent(pathname)}`;

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-[#1DB954]/10 p-4">
      {saved ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={saved.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-[#1DB954] px-5 py-2 text-sm font-semibold text-black"
            >
              Open in Spotify ↗
            </a>
            <span className="text-sm text-foreground/70">
              Saved {saved.added} of {saved.added + saved.missing.length} songs to your Spotify.
            </span>
          </div>
          {saved.missing.length > 0 && (
            <p className="text-xs text-foreground/60">
              Not found on Spotify: {saved.missing.map((t) => `${t.title} (${t.artist})`).join(", ")}
            </p>
          )}
        </>
      ) : status === null ? (
        <p className="text-sm text-foreground/60">Checking Spotify…</p>
      ) : !status.configured ? (
        <p className="text-sm text-foreground/70">{RETURN_MESSAGES.not_configured}</p>
      ) : status.connected ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="rounded-full bg-[#1DB954] px-5 py-2 text-sm font-semibold text-black disabled:opacity-60"
          >
            {saving ? "Saving to Spotify…" : "Save to Spotify"}
          </button>
          {!saving && (
            <button type="button" onClick={disconnect} className="text-xs text-foreground/50 underline underline-offset-4">
              Disconnect Spotify
            </button>
          )}
          {saving && <span className="text-sm text-foreground/60">Finding each song. This takes a few seconds.</span>}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <a href={loginHref} className="rounded-full bg-[#1DB954] px-5 py-2 text-sm font-semibold text-black">
            Connect Spotify
          </a>
          <span className="text-sm text-foreground/60">to save this playlist to your account.</span>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
