"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckInFlow } from "@/components/CheckInFlow";
import { useEntry, useHydrated } from "@/hooks/useEntries";

export default function CheckInPage() {
  const { id } = useParams<{ id: string }>();
  const entry = useEntry(id);
  const hydrated = useHydrated();

  if (!hydrated) return null;

  if (!entry) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Entry not found</h1>
        <Link href="/journal" className="underline underline-offset-4">
          Back to journal
        </Link>
      </div>
    );
  }

  return <CheckInFlow key={entry.id} entry={entry} />;
}
