"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { JournalEditor } from "@/components/JournalEditor";
import { useEntry, useHydrated } from "@/hooks/useEntries";
import { MOOD_INFO } from "@/lib/mood";

export default function EntryPage() {
  const { id } = useParams<{ id: string }>();
  const entry = useEntry(id);
  const hydrated = useHydrated();

  if (!hydrated) return null;

  if (!entry) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Entry not found</h1>
        <p className="text-foreground/60">It may have been deleted, or saved in another browser.</p>
        <Link href="/journal" className="underline underline-offset-4">
          Back to journal
        </Link>
      </div>
    );
  }

  const mood = entry.checkIn ? MOOD_INFO[entry.checkIn.label] : null;

  return (
    <div className="flex flex-col gap-6">
      {/* Keyed so the editor resets if the route switches to another entry. */}
      <JournalEditor key={entry.id} entry={entry} />
      <Link
        href={`/journal/${entry.id}/check-in`}
        className="flex items-center gap-3 rounded-2xl border border-foreground/10 p-4 transition-colors hover:border-foreground/30"
      >
        <span aria-hidden className="text-2xl">
          {mood ? mood.emoji : "✨"}
        </span>
        <span className="text-sm">
          {mood ? (
            <>
              Feeling <strong>{mood.name}</strong> · view check-in
            </>
          ) : (
            "Do a mood check-in for this entry"
          )}
        </span>
      </Link>
    </div>
  );
}
