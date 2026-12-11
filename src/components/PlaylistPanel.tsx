"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { EntryStorageError, type JournalEntry } from "@/lib/entries";
import { MAX_PREFERENCES_LENGTH, PLATFORM_INFO, type PlaylistOutput } from "@/lib/playlist";
import { entryStore } from "@/hooks/useEntries";
import { recordFeedback, recordSpotifySave } from "@/hooks/useLibrary";
import { PlaylistFeedback } from "./PlaylistFeedback";
import { savePreferences, usePreferences } from "@/hooks/usePreferences";
import { PlatformPicker } from "./PlatformPicker";
import { SaveToLibrary } from "./SaveToLibrary";
import { SpotifySave } from "./SpotifySave";
import { TrackList } from "./TrackList";

export function PlaylistPanel({ entry }: { entry: JournalEntry }) {
  const prefs = usePreferences();
  const [taste, setTaste] = useState<string | null>(null); // null = use saved preference
  const [editing, setEditing] = useState(!entry.playlist);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const tasteValue = taste ?? prefs.taste;

  async function generate() {
    if (!entry.checkIn || loading) return;
    const preferences = tasteValue.trim();
    savePreferences({ taste: preferences });
    setLoading(true);
    setError(null);
    controller.current = new AbortController();
    try {
      const res = await fetch("/api/playlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryText: entry.text,
          checkIn: entry.checkIn,
          ...(preferences ? { preferences } : {}),
        }),
        signal: controller.current.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't make your playlist. Try again.");
      const playlist = data as PlaylistOutput;
      entryStore.setPlaylist(entry.id, {
        ...playlist,
        ...(preferences ? { preferences } : {}),
        createdAt: new Date().toISOString(),
      });
      setEditing(false);
    } catch (err) {
      if (controller.current?.signal.aborted) return;
      setError(
        err instanceof EntryStorageError || err instanceof Error ? err.message : "Couldn't make your playlist.",
      );
    } finally {
      setLoading(false);
    }
  }

  const playlist = entry.playlist;

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-foreground/10 p-5" aria-labelledby="playlist-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="playlist-heading" className="text-xs uppercase tracking-widest text-foreground/50">
          Your playlist
        </h2>
        <PlatformPicker value={prefs.platform} onChange={(platform) => savePreferences({ platform })} />
      </div>

      {(editing || !playlist) && (
        <div className="flex flex-col gap-3">
          <label htmlFor="taste" className="text-sm font-medium">
            Any music you love or want to avoid? <span className="font-normal text-foreground/50">(optional)</span>
          </label>
          <input
            id="taste"
            type="text"
            value={tasteValue}
            maxLength={MAX_PREFERENCES_LENGTH}
            onChange={(event) => setTaste(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && generate()}
            placeholder="e.g. Afrobeats and neo-soul, no country"
            className="w-full rounded-xl border border-foreground/15 bg-transparent px-4 py-3 outline-none placeholder:text-foreground/40 focus:border-foreground/40"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={generate}
              disabled={loading}
              className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-foreground disabled:opacity-50"
            >
              {loading ? "Picking songs…" : playlist ? "Make a new playlist" : "Make my playlist"}
            </button>
            {playlist && !loading && (
              <button type="button" onClick={() => setEditing(false)} className="text-sm text-foreground/60 underline underline-offset-4">
                Cancel
              </button>
            )}
          </div>
          {loading && (
            <p aria-live="polite" className="text-sm text-foreground/60">
              Choosing songs for your mood. This can take up to half a minute.
            </p>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {playlist && !editing && (
        <div className="flex flex-col gap-5">
          <header>
            <h3 className="text-xl font-semibold tracking-tight">{playlist.title}</h3>
            <p className="mt-1 text-sm text-foreground/70">{playlist.description}</p>
            <p className="mt-1 text-xs text-foreground/50">
              {playlist.tracks.length} songs{playlist.preferences ? ` · ${playlist.preferences}` : ""}
            </p>
          </header>

          <TrackList tracks={playlist.tracks} platform={prefs.platform} />

          <PlaylistFeedback
            feedback={playlist.feedback}
            onAnswer={(fit) =>
              recordFeedback({ entryId: entry.id, savedId: playlist.savedId, feedback: { fit, at: new Date().toISOString() } })
            }
          />

          <div className="border-t border-foreground/10 pt-4">
            {/* Keyed so the name field resets when a new playlist is made. */}
            <SaveToLibrary key={playlist.createdAt} entry={entry} />
          </div>

          {prefs.platform === "spotify" ? (
            <Suspense fallback={null}>
              <SpotifySave
                playlist={playlist}
                onSaved={(spotify) => recordSpotifySave({ entryId: entry.id, savedId: playlist.savedId, spotify })}
              />
            </Suspense>
          ) : (
            <p className="text-xs text-foreground/50">
              Saving straight to {PLATFORM_INFO[prefs.platform].name} isn&apos;t available yet. Tap a song to find it there,
              or switch to Spotify to save the whole playlist.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-foreground/10 pt-4">
            <button type="button" onClick={() => setEditing(true)} className="rounded-full border border-foreground/20 px-4 py-2 text-sm">
              Make a new playlist
            </button>
            <p className="text-xs text-foreground/50">Tap a song to find it on {PLATFORM_INFO[prefs.platform].name}.</p>
          </div>
        </div>
      )}
    </section>
  );
}
