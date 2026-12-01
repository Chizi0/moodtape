import { describe, expect, it } from "vitest";
import { buildCheckIn } from "./checkin";
import { EntryStorageError, type JournalEntry, type KeyValueStorage } from "./entries";
import { cleanName, createLibraryStore, LIBRARY_KEY } from "./library";

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
}

function makeStore(storage: KeyValueStorage | null = memoryStorage()) {
  let tick = 0;
  let id = 0;
  return createLibraryStore({
    storage: () => storage,
    now: () => new Date(Date.UTC(2026, 11, 1, 9, 0, tick++)),
    newId: () => `saved-${++id}`,
  });
}

const entry: JournalEntry = {
  id: "entry-1",
  text: "Finished exams",
  source: "typed",
  createdAt: "2026-11-30T18:00:00.000Z",
  updatedAt: "2026-11-30T18:00:00.000Z",
  checkIn: buildCheckIn({
    mood: { valence: 0.8, energy: 0.7 },
    need: "lift",
    needText: "Turn it up, let's celebrate",
    reflection: "Buzzing.",
    answers: [],
  }),
  playlist: {
    title: "Freedom in the Sun",
    description: "A celebration.",
    tracks: [{ title: "Calm Down", artist: "Rema", stage: "start" }],
    createdAt: "2026-11-30T18:05:00.000Z",
    savedId: "old-link",
  },
};

describe("library store", () => {
  it("saves a snapshot with a name, date and mood, newest first", () => {
    const storage = memoryStorage();
    const store = makeStore(storage);

    const first = store.save(entry, "  Exam   freedom ");
    const second = store.save(entry, "Second save");

    expect(first).toMatchObject({
      id: "saved-1",
      name: "Exam freedom",
      savedAt: "2026-12-01T09:00:00.000Z",
      entryId: "entry-1",
      entryCreatedAt: "2026-11-30T18:00:00.000Z",
      mood: "energized",
      need: "lift",
      needText: "Turn it up, let's celebrate",
    });
    expect(first.playlist.title).toBe("Freedom in the Sun");
    expect(first.playlist).not.toHaveProperty("savedId");
    expect(store.list().map((p) => p.id)).toEqual([second.id, first.id]);
    expect(makeStore(storage).list()).toHaveLength(2);
  });

  it("renames, records a Spotify save, and removes", () => {
    const store = makeStore();
    const saved = store.save(entry, "Original");

    expect(store.rename(saved.id, "Renamed").name).toBe("Renamed");
    const spotify = { id: "sp", url: "https://open.spotify.com/playlist/sp", added: 1, missing: [], savedAt: "x" };
    expect(store.setSpotify(saved.id, spotify).playlist.spotify).toEqual(spotify);

    store.remove(saved.id);
    expect(store.list()).toEqual([]);
  });

  it("rejects saving without a playlist and bad names", () => {
    const store = makeStore();
    expect(() => store.save({ ...entry, playlist: undefined }, "x")).toThrow(EntryStorageError);
    expect(() => store.save(entry, "   ")).toThrow("Give your playlist a name.");
    expect(() => store.rename("missing", "x")).toThrow(EntryStorageError);
    expect(() => cleanName("a".repeat(101))).toThrow(EntryStorageError);
  });

  it("skips malformed items in storage", () => {
    const good = makeStore().save(entry, "Good");
    const storage = memoryStorage({ [LIBRARY_KEY]: JSON.stringify([good, { id: 1 }, "junk"]) });
    expect(makeStore(storage).list()).toEqual([good]);
    expect(makeStore(memoryStorage({ [LIBRARY_KEY]: "{bad" })).list()).toEqual([]);
  });
});
