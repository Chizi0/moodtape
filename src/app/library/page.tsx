"use client";

import Link from "next/link";
import { useHydrated } from "@/hooks/useEntries";
import { useLibrary } from "@/hooks/useLibrary";
import { formatDay } from "@/lib/format";
import { MOOD_INFO, MOOD_STYLES } from "@/lib/mood";

export default function LibraryPage() {
  const items = useLibrary();
  const hydrated = useHydrated();

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Library</h1>
        <p className="mt-1 text-sm text-foreground/60">Playlists you&apos;ve saved, newest first.</p>
      </header>

      {!hydrated ? null : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-foreground/20 p-10 text-center">
          <p className="font-medium">No saved playlists yet</p>
          <p className="mt-1 text-sm text-foreground/60">
            After a check-in, make a playlist and save it with a name to keep it here.
          </p>
          <Link href="/journal/new" className="mt-4 inline-block rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-foreground">
            Write an entry
          </Link>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => {
            const mood = MOOD_INFO[item.mood];
            return (
              <li key={item.id}>
                <Link
                  href={`/library/${item.id}`}
                  className={`flex h-full flex-col gap-2 rounded-2xl border border-foreground/10 p-5 transition-colors hover:border-foreground/30 ${MOOD_STYLES[item.mood].tint}`}
                >
                  <span aria-hidden className="text-3xl leading-none" title={mood.name}>
                    {mood.emoji}
                  </span>
                  <span className="font-semibold">{item.name}</span>
                  <span className="text-xs text-foreground/50">
                    {formatDay(item.savedAt)} · {item.playlist.tracks.length} songs
                    {item.playlist.spotify ? " · On Spotify" : ""}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-foreground/50">Your library is saved in this browser only for now.</p>
    </div>
  );
}
