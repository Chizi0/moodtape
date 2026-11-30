"use client";

import { useSyncExternalStore } from "react";
import { createEntryStore, STORAGE_KEY, type JournalEntry } from "@/lib/entries";

function browserStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    // Access can throw when site data is blocked (e.g. some private windows).
    return null;
  }
}

/** The single on-device store shared by every component in this tab. */
export const entryStore = createEntryStore({ storage: browserStorage });

if (typeof window !== "undefined") {
  // Keep tabs in sync when another tab edits the journal.
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY || event.key === null) entryStore.invalidate();
  });
}

const SERVER_SNAPSHOT: readonly JournalEntry[] = [];
const noopSubscribe = () => () => {};

export function useEntries(): readonly JournalEntry[] {
  return useSyncExternalStore(entryStore.subscribe, entryStore.list, () => SERVER_SNAPSHOT);
}

export function useEntry(id: string): JournalEntry | undefined {
  return useEntries().find((e) => e.id === id);
}

/** False during server render and hydration, true once on-device data can be read. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
