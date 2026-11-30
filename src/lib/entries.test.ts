import { describe, expect, it, vi } from "vitest";
import {
  appendTranscript,
  createEntryStore,
  EntryStorageError,
  mergeSource,
  STORAGE_KEY,
  type KeyValueStorage,
} from "./entries";
import { buildCheckIn } from "./checkin";

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

function makeStore(storage: KeyValueStorage | null = memoryStorage()) {
  let tick = 0;
  let id = 0;
  return createEntryStore({
    storage: () => storage,
    now: () => new Date(Date.UTC(2026, 10, 30, 12, 0, tick++)),
    newId: () => `id-${++id}`,
  });
}

describe("entry store", () => {
  it("creates, lists newest first, and persists entries", () => {
    const storage = memoryStorage();
    const store = makeStore(storage);

    store.create({ text: "  first day  ", source: "typed" });
    store.create({ text: "second day", source: "voice" });

    expect(store.list().map((e) => e.text)).toEqual(["second day", "first day"]);
    expect(JSON.parse(storage.data[STORAGE_KEY])).toHaveLength(2);
  });

  it("reads entries written by an earlier session", () => {
    const storage = memoryStorage();
    makeStore(storage).create({ text: "saved before", source: "typed" });

    expect(makeStore(storage).list()[0].text).toBe("saved before");
  });

  it("updates text and source but keeps the creation time", () => {
    const store = makeStore();
    const entry = store.create({ text: "draft", source: "typed" });

    const updated = store.update(entry.id, { text: "final", source: "mixed" });

    expect(updated.text).toBe("final");
    expect(updated.source).toBe("mixed");
    expect(updated.createdAt).toBe(entry.createdAt);
    expect(updated.updatedAt > entry.updatedAt).toBe(true);
    expect(store.get(entry.id)).toEqual(updated);
  });

  it("saves a check-in on an entry and reads it back", () => {
    const storage = memoryStorage();
    const store = makeStore(storage);
    const entry = store.create({ text: "great day", source: "typed" });
    const checkIn = buildCheckIn({
      mood: { valence: 0.7, energy: 0.6 },
      need: "keep",
      reflection: "Sounds like a good one.",
      answers: [{ prompt: "How do you feel?", answer: "Happy" }],
      now: new Date("2026-11-30T12:00:00Z"),
    });

    store.setCheckIn(entry.id, checkIn);

    expect(makeStore(storage).get(entry.id)?.checkIn).toEqual(checkIn);
  });

  it("saves a playlist on an entry and reads it back", () => {
    const storage = memoryStorage();
    const store = makeStore(storage);
    const entry = store.create({ text: "long day", source: "typed" });
    const playlist = {
      title: "Floor Time",
      description: "For melting into the floor.",
      tracks: [{ title: "Song", artist: "Artist", stage: "start" as const }],
      createdAt: "2026-11-30T12:00:00.000Z",
    };

    store.setPlaylist(entry.id, playlist);

    expect(makeStore(storage).get(entry.id)?.playlist).toEqual(playlist);

    // Redoing the check-in clears the playlist made for the old mood.
    store.setCheckIn(
      entry.id,
      buildCheckIn({ mood: { valence: 0, energy: 0 }, need: "keep", reflection: "ok", answers: [] }),
    );
    expect(store.get(entry.id)?.playlist).toBeUndefined();
  });

  it("keeps an entry but drops a malformed check-in", () => {
    const raw = JSON.stringify([
      {
        id: "x",
        text: "ok",
        source: "typed",
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
        checkIn: { mood: "bad" },
      },
    ]);
    const [entry] = makeStore(memoryStorage({ [STORAGE_KEY]: raw })).list();
    expect(entry.text).toBe("ok");
    expect(entry.checkIn).toBeUndefined();
  });

  it("removes entries", () => {
    const store = makeStore();
    const entry = store.create({ text: "bye", source: "typed" });
    store.remove(entry.id);
    expect(store.list()).toEqual([]);
  });

  it("notifies subscribers on change and stops after unsubscribe", () => {
    const store = makeStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.create({ text: "a", source: "typed" });
    unsubscribe();
    store.create({ text: "b", source: "typed" });

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("returns a stable snapshot between changes", () => {
    const store = makeStore();
    store.create({ text: "a", source: "typed" });
    expect(store.list()).toBe(store.list());
  });

  it("ignores corrupt or malformed stored data", () => {
    expect(makeStore(memoryStorage({ [STORAGE_KEY]: "{not json" })).list()).toEqual([]);

    const mixed = JSON.stringify([
      { id: "x", text: "ok", source: "typed", createdAt: "2026-01-01", updatedAt: "2026-01-01" },
      { id: 5, text: "bad" },
    ]);
    expect(makeStore(memoryStorage({ [STORAGE_KEY]: mixed })).list()).toHaveLength(1);
  });

  it("throws a friendly error when saving fails", () => {
    const storage = memoryStorage();
    storage.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    const store = makeStore(storage);

    expect(() => store.create({ text: "x", source: "typed" })).toThrow(EntryStorageError);
    expect(store.list()).toEqual([]);
  });

  it("is empty and refuses writes when no storage exists", () => {
    const store = makeStore(null);
    expect(store.list()).toEqual([]);
    expect(() => store.create({ text: "x", source: "typed" })).toThrow(EntryStorageError);
  });

  it("rejects updates to missing entries", () => {
    expect(() => makeStore().update("nope", { text: "x", source: "typed" })).toThrow(
      EntryStorageError,
    );
  });
});

describe("mergeSource", () => {
  it("labels how the entry was written", () => {
    expect(mergeSource(true, false)).toBe("typed");
    expect(mergeSource(false, true)).toBe("voice");
    expect(mergeSource(true, true)).toBe("mixed");
    expect(mergeSource(false, false)).toBe("typed");
  });
});

describe("appendTranscript", () => {
  it("joins dictated text with a single space", () => {
    expect(appendTranscript("", " hello ")).toBe("hello");
    expect(appendTranscript("Today was", "good")).toBe("Today was good");
    expect(appendTranscript("Today was ", "good")).toBe("Today was good");
    expect(appendTranscript("Line one\n", "line two")).toBe("Line one\nline two");
    expect(appendTranscript("keep", "   ")).toBe("keep");
  });
});
