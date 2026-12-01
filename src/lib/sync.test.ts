import { describe, expect, it } from "vitest";
import { createEntryStore, parseEntry, type JournalEntry, type KeyValueStorage } from "./entries";
import { createLibraryStore, parseSavedPlaylist } from "./library";
import { createSync, emptyMeta, type MetaStore, type Remote, type Row, type SyncMeta, type Table } from "./sync";

function memoryStorage(): KeyValueStorage {
  const data: Record<string, string> = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
}

/** An in-memory stand-in for the user's account, with a switch to simulate being offline. */
function fakeRemote() {
  const tables: Record<Table, Map<string, unknown>> = { entries: new Map(), saved_playlists: new Map() };
  const state = { offline: false, calls: 0 };
  const remote: Remote = {
    async fetchAll(table) {
      if (state.offline) throw new Error("offline");
      return [...tables[table]].map(([id, data]): Row => ({ id, data: structuredClone(data) }));
    },
    async upsert(table, rows) {
      state.calls++;
      if (state.offline) throw new Error("offline");
      rows.forEach((r) => tables[table].set(r.id, structuredClone(r.data)));
    },
    async remove(table, ids) {
      state.calls++;
      if (state.offline) throw new Error("offline");
      ids.forEach((id) => tables[table].delete(id));
    },
  };
  return { remote, tables, state };
}

function memoryMeta(initial: SyncMeta = emptyMeta()): MetaStore {
  let meta = initial;
  return { get: () => meta, set: (m) => void (meta = m) };
}

/** One browser: its own stores and sync metadata. */
function device() {
  let n = 0;
  const entries = createEntryStore({ storage: memoryStorage, newId: () => `e-${Math.random().toString(36).slice(2)}-${n++}` });
  const library = createLibraryStore({ storage: memoryStorage });
  const meta = memoryMeta();
  const collections = {
    entries: { ...entries, parse: parseEntry },
    saved_playlists: { ...library, parse: parseSavedPlaylist },
  };
  return { entries, library, meta, collections };
}

function start(dev: ReturnType<typeof device>, remote: Remote, userId = "user-1") {
  const sync = createSync({ remote, collections: dev.collections, meta: dev.meta, userId });
  return sync.start().then(() => sync);
}

const settle = () => new Promise((r) => setTimeout(r, 0));
const texts = (entries: readonly JournalEntry[]) => entries.map((e) => e.text).sort();

describe("sync", () => {
  it("uploads what's already in the browser on first sign-in", async () => {
    const { remote, tables } = fakeRemote();
    const phone = device();
    phone.entries.create({ text: "written before signing in", source: "typed" });

    await start(phone, remote);

    expect([...tables.entries.values()].map((e) => (e as JournalEntry).text)).toEqual(["written before signing in"]);
    expect(phone.meta.get()).toMatchObject({ userId: "user-1", pending: [] });
  });

  it("pushes new, edited and deleted entries as they happen", async () => {
    const { remote, tables } = fakeRemote();
    const phone = device();
    await start(phone, remote);

    const entry = phone.entries.create({ text: "first", source: "typed" });
    await settle();
    expect((tables.entries.get(entry.id) as JournalEntry).text).toBe("first");

    phone.entries.update(entry.id, { text: "edited", source: "typed" });
    await settle();
    expect((tables.entries.get(entry.id) as JournalEntry).text).toBe("edited");

    phone.entries.remove(entry.id);
    await settle();
    expect(tables.entries.has(entry.id)).toBe(false);
  });

  it("shows another device's changes, including deletions, without bringing deleted items back", async () => {
    const { remote } = fakeRemote();
    const phone = device();
    const laptop = device();
    const phoneSync = await start(phone, remote);
    const laptopSync = await start(laptop, remote);

    const keep = phone.entries.create({ text: "keep me", source: "typed" });
    const drop = phone.entries.create({ text: "delete me", source: "typed" });
    await settle();

    await laptopSync.refresh();
    expect(texts(laptop.entries.list())).toEqual(["delete me", "keep me"]);

    phone.entries.remove(drop.id);
    await settle();
    await laptopSync.refresh();
    expect(laptop.entries.list().map((e) => e.id)).toEqual([keep.id]);

    await phoneSync.refresh();
    expect(phone.entries.list().map((e) => e.id)).toEqual([keep.id]);
  });

  it("keeps changes made offline and saves them once back online", async () => {
    const { remote, tables, state } = fakeRemote();
    const phone = device();
    const sync = await start(phone, remote);

    state.offline = true;
    const entry = phone.entries.create({ text: "on the train", source: "typed" });
    await settle();
    expect(sync.pendingCount()).toBe(1);

    // A refresh while offline must not wipe the unsaved entry.
    await sync.refresh();
    expect(texts(phone.entries.list())).toEqual(["on the train"]);

    state.offline = false;
    await sync.refresh();
    expect(sync.pendingCount()).toBe(0);
    expect(tables.entries.has(entry.id)).toBe(true);
    expect(texts(phone.entries.list())).toEqual(["on the train"]);
  });

  it("keeps a pending change when the account copy loads before it's sent", async () => {
    const { remote, tables } = fakeRemote();
    tables.entries.set("server", { id: "server", text: "from account", source: "typed", createdAt: "2026-01-01", updatedAt: "2026-01-01" });
    const phone = device();
    const local = phone.entries.create({ text: "local only", source: "typed" });
    phone.meta.set({ userId: "user-1", pending: [{ seq: 1, table: "entries", id: local.id, kind: "upsert", data: local }], seq: 1 });
    const sync = createSync({ remote, collections: phone.collections, meta: phone.meta, userId: "user-1" });

    await sync.pull();

    expect(texts(phone.entries.list())).toEqual(["from account", "local only"]);
  });

  it("clears another account's data instead of mixing it in", async () => {
    const { remote, tables } = fakeRemote();
    const phone = device();
    phone.entries.create({ text: "belongs to user 1", source: "typed" });
    phone.meta.set({ userId: "user-1", pending: [], seq: 0 });

    await start(phone, remote, "user-2");

    expect(phone.entries.list()).toEqual([]);
    expect(tables.entries.size).toBe(0);
    expect(phone.meta.get().userId).toBe("user-2");
  });

  it("syncs saved playlists too", async () => {
    const { remote, tables } = fakeRemote();
    const phone = device();
    await start(phone, remote);
    const entry = phone.entries.create({ text: "x", source: "typed" });
    const withPlaylist: JournalEntry = {
      ...entry,
      checkIn: {
        mood: { valence: 0.5, energy: 0.5 },
        label: "energized",
        need: "keep",
        target: { valence: 0.5, energy: 0.5 },
        reflection: "",
        answers: [],
        completedAt: "2026-01-01",
      },
      playlist: { title: "T", description: "D", tracks: [{ title: "S", artist: "A", stage: "start" }], createdAt: "2026-01-01" },
    };

    const saved = phone.library.save(withPlaylist, "Keeper");
    await settle();
    expect(tables.saved_playlists.has(saved.id)).toBe(true);
  });
});
