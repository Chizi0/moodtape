"use client";

import Link from "next/link";
import { useState } from "react";
import { EntryStorageError, type JournalEntry } from "@/lib/entries";
import { formatDay } from "@/lib/format";
import { MAX_NAME_LENGTH } from "@/lib/library";
import { entryStore, useHydrated } from "@/hooks/useEntries";
import { libraryStore, useSavedPlaylist } from "@/hooks/useLibrary";

/** Name the entry's playlist and keep it in the library, or show where it was saved. */
export function SaveToLibrary({ entry }: { entry: JournalEntry }) {
  const playlist = entry.playlist;
  const saved = useSavedPlaylist(playlist?.savedId);
  const hydrated = useHydrated();
  const [name, setName] = useState(playlist?.title ?? "");
  const [error, setError] = useState<string | null>(null);

  if (!playlist) return null;

  if (saved) {
    return (
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span aria-hidden>✓</span>
        <span>
          Saved to your library as <strong>{saved.name}</strong> on {formatDay(saved.savedAt)}.
        </span>
        <Link href={`/library/${saved.id}`} className="text-foreground/70 underline underline-offset-4">
          View in library
        </Link>
      </p>
    );
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (!playlist) return;
    try {
      const item = libraryStore.save(entry, name);
      entryStore.setPlaylist(entry.id, { ...playlist, savedId: item.id });
      setError(null);
    } catch (err) {
      setError(err instanceof EntryStorageError ? err.message : "Couldn't save to your library.");
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-2">
      <label htmlFor="playlist-name" className="text-sm font-medium">
        Save to your library
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="playlist-name"
          type="text"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          placeholder="Name this playlist"
          className="min-w-0 flex-1 rounded-xl border border-foreground/15 bg-transparent px-4 py-2.5 outline-none placeholder:text-foreground/40 focus:border-foreground/40"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground disabled:opacity-40"
        >
          Save
        </button>
      </div>
      <p className="text-xs text-foreground/50">
        {hydrated ? `It'll be dated ${formatDay(new Date())}.` : " "}
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}
