"use client";

import Link from "next/link";
import type { CheckIn } from "@/lib/checkin";
import type { JournalEntry } from "@/lib/entries";
import { DEFAULT_NEED_OPTIONS, MOOD_INFO, MOOD_STYLES, moodLabel } from "@/lib/mood";
import { PlaylistPanel } from "./PlaylistPanel";

export function CheckInSummary({
  entry,
  checkIn,
  onRedo,
}: {
  entry: JournalEntry;
  checkIn: CheckIn;
  onRedo: () => void;
}) {
  const mood = MOOD_INFO[checkIn.label];
  const targetLabel = moodLabel(checkIn.target);
  const target = MOOD_INFO[targetLabel];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-4">
        <span aria-hidden className={`rounded-3xl p-3 text-6xl leading-none ${MOOD_STYLES[checkIn.label].tint}`}>
          {mood.emoji}
        </span>
        <div>
          <p className="text-sm text-foreground/60">You&apos;re feeling</p>
          <h1 className="text-2xl font-semibold tracking-tight">{mood.name}</h1>
        </div>
      </header>

      <p className="text-lg text-foreground/80">{checkIn.reflection}</p>

      <dl className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-foreground/10 p-4">
          <dt className="text-xs uppercase tracking-widest text-foreground/50">You asked for</dt>
          <dd className="mt-1 font-medium">{checkIn.needText ?? DEFAULT_NEED_OPTIONS[checkIn.need]}</dd>
        </div>
        <div className="rounded-2xl border border-foreground/10 p-4">
          <dt className="text-xs uppercase tracking-widest text-foreground/50">Playlist heads toward</dt>
          <dd className="mt-1 font-medium">
            <span aria-hidden className={`mr-1.5 inline-block size-2.5 rounded-full ${MOOD_STYLES[targetLabel].dot}`} />
            {target.emoji} {target.name}
          </dd>
        </div>
      </dl>

      <PlaylistPanel entry={entry} />

      <div className="flex flex-wrap gap-3">
        <Link href="/journal" className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-foreground">
          Back to journal
        </Link>
        <button type="button" onClick={onRedo} className="rounded-full border border-foreground/20 px-5 py-2 text-sm">
          Redo check-in
        </button>
      </div>
    </div>
  );
}
