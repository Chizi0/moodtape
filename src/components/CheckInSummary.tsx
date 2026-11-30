"use client";

import Link from "next/link";
import type { CheckIn } from "@/lib/checkin";
import { DEFAULT_NEED_OPTIONS, MOOD_INFO, moodLabel } from "@/lib/mood";

export function CheckInSummary({ checkIn, onRedo }: { checkIn: CheckIn; onRedo: () => void }) {
  const mood = MOOD_INFO[checkIn.label];
  const target = MOOD_INFO[moodLabel(checkIn.target)];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-4">
        <span aria-hidden className="text-6xl leading-none">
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
            {target.emoji} {target.name}
          </dd>
        </div>
      </dl>

      <div className="rounded-2xl border border-dashed border-foreground/20 p-5">
        <p className="font-medium">Your playlist</p>
        <p className="mt-1 text-sm text-foreground/60">
          Playlist recommendations are coming in the next update.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/journal" className="rounded-full bg-foreground px-5 py-2 text-sm font-medium text-background">
          Back to journal
        </Link>
        <button type="button" onClick={onRedo} className="rounded-full border border-foreground/20 px-5 py-2 text-sm">
          Redo check-in
        </button>
      </div>
    </div>
  );
}
