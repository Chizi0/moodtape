"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { PlatformPicker } from "@/components/PlatformPicker";
import { SpotifySave } from "@/components/SpotifySave";
import { TrackList } from "@/components/TrackList";
import { useEntry, useHydrated } from "@/hooks/useEntries";
import { libraryStore, recordSpotifySave, useSavedPlaylist } from "@/hooks/useLibrary";
import { savePreferences, usePreferences } from "@/hooks/usePreferences";
import { EntryStorageError } from "@/lib/entries";
import { formatDay } from "@/lib/format";
import { MAX_NAME_LENGTH, type SavedPlaylist } from "@/lib/library";
import { DEFAULT_NEED_OPTIONS, MOOD_INFO, MOOD_STYLES } from "@/lib/mood";
import { PLATFORM_INFO } from "@/lib/playlist";

export default function SavedPlaylistPage() {
  const { id } = useParams<{ id: string }>();
  const item = useSavedPlaylist(id);
  const hydrated = useHydrated();

  if (!hydrated) return null;
  if (!item) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Playlist not found</h1>
        <p className="text-foreground/60">It may have been deleted, or saved in another browser.</p>
        <Link href="/library" className="underline underline-offset-4">
          Back to library
        </Link>
      </div>
    );
  }
  return <SavedPlaylistView key={item.id} item={item} />;
}

function SavedPlaylistView({ item }: { item: SavedPlaylist }) {
  const router = useRouter();
  const prefs = usePreferences();
  const entry = useEntry(item.entryId);
  const mood = MOOD_INFO[item.mood];
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(item.name);
  const [error, setError] = useState<string | null>(null);

  function rename(event: React.FormEvent) {
    event.preventDefault();
    try {
      libraryStore.rename(item.id, name);
      setRenaming(false);
      setError(null);
    } catch (err) {
      setError(err instanceof EntryStorageError ? err.message : "Couldn't rename the playlist.");
    }
  }

  function remove() {
    if (!window.confirm(`Delete "${item.name}" from your library? This can't be undone.`)) return;
    try {
      router.replace("/library");
      libraryStore.remove(item.id);
    } catch (err) {
      setError(err instanceof EntryStorageError ? err.message : "Couldn't delete the playlist.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-start gap-4">
        <span aria-hidden className={`rounded-3xl p-2.5 text-5xl leading-none ${MOOD_STYLES[item.mood].tint}`} title={mood.name}>
          {mood.emoji}
        </span>
        <div className="min-w-0 flex-1">
          {renaming ? (
            <form onSubmit={rename} className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="rename" className="sr-only">
                Playlist name
              </label>
              <input
                id="rename"
                value={name}
                maxLength={MAX_NAME_LENGTH}
                onChange={(event) => setName(event.target.value)}
                onFocus={(event) => event.target.select()}
                autoFocus
                className="min-w-0 flex-1 rounded-xl border border-foreground/15 bg-transparent px-3 py-2 text-lg font-semibold outline-none focus:border-foreground/40"
              />
              <div className="flex gap-2">
                <button type="submit" className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-foreground">
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenaming(false);
                    setName(item.name);
                    setError(null);
                  }}
                  className="rounded-full px-3 py-2 text-sm text-foreground/60"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h1 className="text-2xl font-semibold tracking-tight">{item.name}</h1>
              <button type="button" onClick={() => setRenaming(true)} className="text-sm text-foreground/50 underline underline-offset-4">
                Rename
              </button>
            </div>
          )}
          <p className="mt-1 text-sm text-foreground/60">
            Saved {formatDay(item.savedAt)} · Feeling {mood.name.toLowerCase()} ·{" "}
            {item.needText ?? DEFAULT_NEED_OPTIONS[item.need]}
          </p>
        </div>
      </header>

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <section className="flex flex-col gap-5 rounded-2xl border border-foreground/10 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-foreground/50">{item.playlist.title}</p>
            <p className="mt-1 text-sm text-foreground/70">{item.playlist.description}</p>
          </div>
          <PlatformPicker value={prefs.platform} onChange={(platform) => savePreferences({ platform })} />
        </div>

        <TrackList tracks={item.playlist.tracks} platform={prefs.platform} />

        {prefs.platform === "spotify" ? (
          <Suspense fallback={null}>
            <SpotifySave
              playlist={item.playlist}
              onSaved={(spotify) => recordSpotifySave({ entryId: item.entryId, savedId: item.id, spotify })}
            />
          </Suspense>
        ) : (
          <p className="text-xs text-foreground/50">
            Saving straight to {PLATFORM_INFO[prefs.platform].name} isn&apos;t available yet. Tap a song to find it there.
          </p>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {entry ? (
          <Link href={`/journal/${entry.id}`} className="text-sm text-foreground/70 underline underline-offset-4">
            Read the journal entry from {formatDay(item.entryCreatedAt)}
          </Link>
        ) : (
          <span className="text-sm text-foreground/50">From a journal entry on {formatDay(item.entryCreatedAt)} (deleted)</span>
        )}
        <button type="button" onClick={remove} className="rounded-full px-4 py-2 text-sm text-red-600 hover:bg-red-600/10 dark:text-red-400">
          Delete from library
        </button>
      </div>
    </div>
  );
}
