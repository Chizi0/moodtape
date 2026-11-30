"use client";

import { useSyncExternalStore } from "react";
import { MAX_PREFERENCES_LENGTH, PLATFORMS, type Platform } from "@/lib/playlist";

export interface Preferences {
  /** Streaming service the user listens on. */
  platform: Platform;
  /** Free-text taste: genres, languages, artists to include or avoid. */
  taste: string;
}

const STORAGE_KEY = "moodtape.preferences.v1";
const DEFAULTS: Preferences = { platform: "spotify", taste: "" };

let cache: Preferences | null = null;
const listeners = new Set<() => void>();

function read(): Preferences {
  if (cache) return cache;
  let stored: Partial<Preferences> = {};
  try {
    stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    // Unavailable or corrupt storage: use defaults.
  }
  cache = {
    platform: PLATFORMS.includes(stored.platform as Platform) ? (stored.platform as Platform) : DEFAULTS.platform,
    taste: typeof stored.taste === "string" ? stored.taste.slice(0, MAX_PREFERENCES_LENGTH) : DEFAULTS.taste,
  };
  return cache;
}

export function savePreferences(next: Partial<Preferences>) {
  cache = { ...read(), ...next };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Preferences are a convenience; keep them in memory if storage fails.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, read, () => DEFAULTS);
}
