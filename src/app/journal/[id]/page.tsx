"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { JournalEditor } from "@/components/JournalEditor";
import { useEntry, useHydrated } from "@/hooks/useEntries";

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

  // Keyed so the editor resets if the route switches to another entry.
  return <JournalEditor key={entry.id} entry={entry} />;
}
