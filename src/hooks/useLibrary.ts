"use client";

import { useSyncExternalStore } from "react";
import { createLibraryStore, LIBRARY_KEY, type SavedPlaylist } from "@/lib/library";
import type { Feedback, SpotifySave } from "@/lib/playlist";
import { entryStore } from "./useEntries";

function browserStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const libraryStore = createLibraryStore({ storage: browserStorage });

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === LIBRARY_KEY || event.key === null) libraryStore.invalidate();
  });
}

const SERVER_SNAPSHOT: readonly SavedPlaylist[] = [];

export function useLibrary(): readonly SavedPlaylist[] {
  return useSyncExternalStore(libraryStore.subscribe, libraryStore.list, () => SERVER_SNAPSHOT);
}

export function useSavedPlaylist(id: string | undefined): SavedPlaylist | undefined {
  const items = useLibrary();
  return id ? items.find((p) => p.id === id) : undefined;
}

/**
 * Record a Spotify save on both copies of a playlist: the entry's current playlist
 * and its library snapshot, when they're linked.
 */
export function recordSpotifySave({ entryId, savedId, spotify }: { entryId: string; savedId?: string; spotify: SpotifySave }) {
  const entry = entryStore.get(entryId);
  if (entry?.playlist && (!savedId || entry.playlist.savedId === savedId)) {
    entryStore.setPlaylist(entryId, { ...entry.playlist, spotify });
  }
  if (savedId && libraryStore.get(savedId)) libraryStore.setSpotify(savedId, spotify);
}

/** Record whether a playlist fit, on the entry's playlist and its library copy when they're linked. */
export function recordFeedback({ entryId, savedId, feedback }: { entryId: string; savedId?: string; feedback: Feedback }) {
  const entry = entryStore.get(entryId);
  if (entry?.playlist && (!savedId || entry.playlist.savedId === savedId)) {
    entryStore.setPlaylist(entryId, { ...entry.playlist, feedback });
  }
  if (savedId && libraryStore.get(savedId)) libraryStore.setFeedback(savedId, feedback);
}
