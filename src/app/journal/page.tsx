"use client";

import Link from "next/link";
import { useEntries, useHydrated } from "@/hooks/useEntries";
import { formatDay, formatTime } from "@/lib/format";
import { MOOD_INFO, MOOD_STYLES } from "@/lib/mood";

const SOURCE_LABEL = { typed: "Typed", voice: "Spoken", mixed: "Typed + spoken" } as const;

export default function JournalPage() {
  const entries = useEntries();
  const hydrated = useHydrated();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Journal</h1>
        <Link
          href="/journal/new"
          className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-foreground"
        >
          New entry
        </Link>
      </header>

      {!hydrated ? null : entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-foreground/20 p-10 text-center">
          <p className="font-medium">No entries yet</p>
          <p className="mt-1 text-sm text-foreground/60">
            Write or speak about your day to get started.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {entries.map((entry) => (
            <li key={entry.id}>
              <Link
                href={`/journal/${entry.id}`}
                className={`block rounded-2xl border border-l-4 border-foreground/10 bg-surface p-5 transition-colors hover:border-foreground/30 ${
                  entry.checkIn ? MOOD_STYLES[entry.checkIn.label].edge : ""
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-semibold">
                    {entry.checkIn && (
                      <span className="mr-2" title={MOOD_INFO[entry.checkIn.label].name}>
                        {MOOD_INFO[entry.checkIn.label].emoji}
                      </span>
                    )}
                    {formatDay(entry.createdAt)}
                  </h2>
                  <span className="text-xs text-foreground/50">
                    {formatTime(entry.createdAt)} · {SOURCE_LABEL[entry.source]}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 whitespace-pre-line text-sm text-foreground/70">
                  {entry.text}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-foreground/50">
        Entries are saved in this browser only for now. Clearing site data will remove them.
      </p>
    </div>
  );
}
