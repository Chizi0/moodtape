/**
 * Journal entry storage.
 *
 * For now entries live on the device (localStorage). The store is written against
 * a small interface so it can be swapped for Supabase later without touching the UI.
 */

import { CheckInSchema, type CheckIn } from "./checkin";
import { PlaylistSchema, type Playlist } from "./playlist";

export type EntrySource = "typed" | "voice" | "mixed";

export interface JournalEntry {
  id: string;
  text: string;
  /** How the entry was written: typed, dictated, or both. */
  source: EntrySource;
  /** ISO 8601 timestamps. */
  createdAt: string;
  updatedAt: string;
  /** The mood check-in done after writing, if any. */
  checkIn?: CheckIn;
  /** The most recent playlist made from the check-in, if any. */
  playlist?: Playlist;
}

export interface EntryInput {
  text: string;
  source: EntrySource;
}

/** The subset of the Web Storage API the store needs. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export class EntryStorageError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "EntryStorageError";
  }
}

export const STORAGE_KEY = "moodtape.entries.v1";

const EMPTY: readonly JournalEntry[] = Object.freeze([]);

/** Validate one stored entry; returns null if it's unusable. A bad check-in is dropped, not the entry. */
export function parseEntry(value: unknown): JournalEntry | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const valid =
    typeof v.id === "string" &&
    typeof v.text === "string" &&
    (v.source === "typed" || v.source === "voice" || v.source === "mixed") &&
    typeof v.createdAt === "string" &&
    typeof v.updatedAt === "string";
  if (!valid) return null;

  const entry: JournalEntry = {
    id: v.id as string,
    text: v.text as string,
    source: v.source as EntrySource,
    createdAt: v.createdAt as string,
    updatedAt: v.updatedAt as string,
  };
  const checkIn = CheckInSchema.safeParse(v.checkIn);
  if (checkIn.success) entry.checkIn = checkIn.data;
  const playlist = PlaylistSchema.safeParse(v.playlist);
  if (playlist.success) entry.playlist = playlist.data;
  return entry;
}

function newestFirst(entries: JournalEntry[]): JournalEntry[] {
  return [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

interface StoreOptions {
  /** Returns the storage to use, or null when none is available (e.g. on the server). */
  storage: () => KeyValueStorage | null;
  now?: () => Date;
  newId?: () => string;
}

export function createEntryStore({
  storage,
  now = () => new Date(),
  newId = () => crypto.randomUUID(),
}: StoreOptions) {
  let cache: readonly JournalEntry[] | null = null;
  const listeners = new Set<() => void>();

  function list(): readonly JournalEntry[] {
    if (cache) return cache;
    const s = storage();
    if (!s) return EMPTY;
    let parsed: JournalEntry[] = [];
    try {
      const raw = s.getItem(STORAGE_KEY);
      if (raw) {
        const data: unknown = JSON.parse(raw);
        if (Array.isArray(data)) {
          parsed = data.map(parseEntry).filter((e): e is JournalEntry => e !== null);
        }
      }
    } catch {
      // Unreadable or corrupt storage: start from an empty journal rather than crash.
    }
    cache = newestFirst(parsed);
    return cache;
  }

  function write(entries: JournalEntry[]) {
    const s = storage();
    if (!s) throw new EntryStorageError("Storage is not available on this device.");
    const next = newestFirst(entries);
    try {
      s.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (cause) {
      throw new EntryStorageError(
        "Couldn't save your entry. Your browser may be blocking storage or be out of space.",
        { cause },
      );
    }
    cache = next;
    listeners.forEach((l) => l());
  }

  return {
    list,

    get(id: string): JournalEntry | undefined {
      return list().find((e) => e.id === id);
    },

    create(input: EntryInput): JournalEntry {
      const timestamp = now().toISOString();
      const entry: JournalEntry = {
        id: newId(),
        text: input.text.trim(),
        source: input.source,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      write([...list(), entry]);
      return entry;
    },

    update(id: string, input: EntryInput): JournalEntry {
      const existing = list().find((e) => e.id === id);
      if (!existing) throw new EntryStorageError("That entry no longer exists.");
      const updated: JournalEntry = {
        ...existing,
        text: input.text.trim(),
        source: input.source,
        updatedAt: now().toISOString(),
      };
      write(list().map((e) => (e.id === id ? updated : e)));
      return updated;
    },

    setCheckIn(id: string, checkIn: CheckIn): JournalEntry {
      const existing = list().find((e) => e.id === id);
      if (!existing) throw new EntryStorageError("That entry no longer exists.");
      // A new check-in means a new mood, so any playlist made for the old one is dropped.
      const updated: JournalEntry = { ...existing, checkIn };
      delete updated.playlist;
      write(list().map((e) => (e.id === id ? updated : e)));
      return updated;
    },

    setPlaylist(id: string, playlist: Playlist): JournalEntry {
      const existing = list().find((e) => e.id === id);
      if (!existing) throw new EntryStorageError("That entry no longer exists.");
      const updated: JournalEntry = { ...existing, playlist };
      write(list().map((e) => (e.id === id ? updated : e)));
      return updated;
    },

    remove(id: string): void {
      write(list().filter((e) => e.id !== id));
    },

    /** Replace every entry, e.g. with the copy loaded from the user's account. */
    replaceAll(entries: JournalEntry[]): void {
      write(entries);
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Drop the in-memory copy, e.g. after another tab changed storage. */
    invalidate(): void {
      cache = null;
      listeners.forEach((l) => l());
    },
  };
}

export type EntryStore = ReturnType<typeof createEntryStore>;

/** Combine typed and dictated input into a single source label. */
export function mergeSource(typed: boolean, voice: boolean): EntrySource {
  if (typed && voice) return "mixed";
  return voice ? "voice" : "typed";
}

/** Append dictated text to what is already written, with sensible spacing. */
export function appendTranscript(current: string, transcript: string): string {
  const addition = transcript.trim();
  if (!addition) return current;
  if (!current.trim()) return addition;
  const separator = /\s$/.test(current) ? "" : " ";
  return current + separator + addition;
}
