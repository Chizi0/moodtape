/**
 * The playlist library: playlists the user chose to keep, each with their own name
 * and the date it was saved. Stored on the device, like entries.
 *
 * A saved playlist is a snapshot: making a new playlist for the same entry later
 * doesn't change what's in the library.
 */
import { z } from "zod";
import { EntryStorageError, type JournalEntry, type KeyValueStorage } from "./entries";
import { NEEDS, type Need } from "./mood";
import { PlaylistSchema, type Feedback, type SpotifySave } from "./playlist";

export const LIBRARY_KEY = "moodtape.library.v1";
export const MAX_NAME_LENGTH = 100;

export const SavedPlaylistSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** When the user saved it to the library (ISO 8601). */
  savedAt: z.string(),
  entryId: z.string(),
  entryCreatedAt: z.string(),
  mood: z.enum(["energized", "content", "tense", "low", "neutral"]),
  need: z.enum(NEEDS as [Need, ...Need[]]),
  needText: z.string().optional(),
  playlist: PlaylistSchema,
});
export type SavedPlaylist = z.infer<typeof SavedPlaylistSchema>;

/** Trim and validate a playlist name. Throws EntryStorageError with a friendly message. */
export function cleanName(name: string): string {
  const trimmed = name.replace(/\s+/g, " ").trim();
  if (!trimmed) throw new EntryStorageError("Give your playlist a name.");
  if (trimmed.length > MAX_NAME_LENGTH) {
    throw new EntryStorageError(`Keep the name under ${MAX_NAME_LENGTH} characters.`);
  }
  return trimmed;
}

const EMPTY: readonly SavedPlaylist[] = Object.freeze([]);

export function createLibraryStore({
  storage,
  now = () => new Date(),
  newId = () => crypto.randomUUID(),
}: {
  storage: () => KeyValueStorage | null;
  now?: () => Date;
  newId?: () => string;
}) {
  let cache: readonly SavedPlaylist[] | null = null;
  const listeners = new Set<() => void>();

  function list(): readonly SavedPlaylist[] {
    if (cache) return cache;
    const s = storage();
    if (!s) return EMPTY;
    let items: SavedPlaylist[] = [];
    try {
      const data: unknown = JSON.parse(s.getItem(LIBRARY_KEY) ?? "[]");
      if (Array.isArray(data)) {
        items = data.flatMap((item) => {
          const parsed = SavedPlaylistSchema.safeParse(item);
          return parsed.success ? [parsed.data] : [];
        });
      }
    } catch {
      // Corrupt storage: start with an empty library rather than crash.
    }
    cache = newestFirst(items);
    return cache;
  }

  function write(items: SavedPlaylist[]) {
    const s = storage();
    if (!s) throw new EntryStorageError("Storage is not available on this device.");
    const next = newestFirst(items);
    try {
      s.setItem(LIBRARY_KEY, JSON.stringify(next));
    } catch (cause) {
      throw new EntryStorageError(
        "Couldn't save to your library. Your browser may be blocking storage or be out of space.",
        { cause },
      );
    }
    cache = next;
    listeners.forEach((l) => l());
  }

  function update(id: string, change: (item: SavedPlaylist) => SavedPlaylist): SavedPlaylist {
    const existing = list().find((p) => p.id === id);
    if (!existing) throw new EntryStorageError("That playlist is no longer in your library.");
    const updated = change(existing);
    write(list().map((p) => (p.id === id ? updated : p)));
    return updated;
  }

  return {
    list,

    get(id: string): SavedPlaylist | undefined {
      return list().find((p) => p.id === id);
    },

    /** Save the entry's current playlist under `name`. */
    save(entry: JournalEntry, name: string): SavedPlaylist {
      if (!entry.playlist || !entry.checkIn) {
        throw new EntryStorageError("There's no playlist to save yet.");
      }
      const { savedId: _ignored, ...playlist } = entry.playlist;
      void _ignored;
      const item: SavedPlaylist = {
        id: newId(),
        name: cleanName(name),
        savedAt: now().toISOString(),
        entryId: entry.id,
        entryCreatedAt: entry.createdAt,
        mood: entry.checkIn.label,
        need: entry.checkIn.need,
        ...(entry.checkIn.needText ? { needText: entry.checkIn.needText } : {}),
        playlist,
      };
      write([...list(), item]);
      return item;
    },

    rename(id: string, name: string): SavedPlaylist {
      const clean = cleanName(name);
      return update(id, (p) => ({ ...p, name: clean }));
    },

    setSpotify(id: string, spotify: SpotifySave): SavedPlaylist {
      return update(id, (p) => ({ ...p, playlist: { ...p.playlist, spotify } }));
    },

    setFeedback(id: string, feedback: Feedback): SavedPlaylist {
      return update(id, (p) => ({ ...p, playlist: { ...p.playlist, feedback } }));
    },

    remove(id: string): void {
      write(list().filter((p) => p.id !== id));
    },

    /** Replace the whole library, e.g. with the copy loaded from the user's account. */
    replaceAll(items: SavedPlaylist[]): void {
      write(items);
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    invalidate(): void {
      cache = null;
      listeners.forEach((l) => l());
    },
  };
}

export type LibraryStore = ReturnType<typeof createLibraryStore>;

export function parseSavedPlaylist(value: unknown): SavedPlaylist | null {
  const parsed = SavedPlaylistSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function newestFirst(items: SavedPlaylist[]): SavedPlaylist[] {
  return [...items].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
