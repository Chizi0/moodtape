/**
 * Keeps the browser's copy of the journal and library in step with the user's account.
 *
 * - The account is the source of truth: on start (and when the app regains focus) the
 *   browser copy is replaced with what's in the account.
 * - Local changes are pushed straight away. If that fails (offline), they wait in a
 *   persisted queue and are pushed before the next load, so nothing is lost.
 * - The first sign-in on a device uploads whatever was already saved in that browser.
 * - Signing in as a different account clears the previous account's local copy first.
 *
 * Pure logic: the network (`Remote`) and storage (`MetaStore`) are injected, so it's testable.
 */

export type Table = "entries" | "saved_playlists";

export interface Row {
  id: string;
  data: unknown;
}

export interface Remote {
  fetchAll(table: Table): Promise<Row[]>;
  upsert(table: Table, rows: Row[]): Promise<void>;
  remove(table: Table, ids: string[]): Promise<void>;
}

export interface SyncCollection<T extends { id: string }> {
  list(): readonly T[];
  replaceAll(items: T[]): void;
  subscribe(listener: () => void): () => void;
  parse(data: unknown): T | null;
}

/** A change waiting to be saved to the account. */
export type NewOp = { table: Table; id: string; kind: "upsert"; data: unknown } | { table: Table; id: string; kind: "delete" };
export type PendingOp = NewOp & { seq: number };

export interface SyncMeta {
  /** The account this browser's copy belongs to. */
  userId: string | null;
  /** Changes not yet saved to the account, oldest first. */
  pending: PendingOp[];
  seq: number;
}

export interface MetaStore {
  get(): SyncMeta;
  set(meta: SyncMeta): void;
}

export type SyncStatus = "idle" | "syncing" | "synced" | "offline";

type Collections = Record<Table, SyncCollection<{ id: string }>>;

export function emptyMeta(): SyncMeta {
  return { userId: null, pending: [], seq: 0 };
}

export function createSync({
  remote,
  collections,
  meta,
  userId,
  onStatus = () => {},
}: {
  remote: Remote;
  collections: Collections;
  meta: MetaStore;
  userId: string;
  onStatus?: (status: SyncStatus, pending: number) => void;
}) {
  const tables = Object.keys(collections) as Table[];
  const snapshots = new Map<Table, readonly { id: string }[]>();
  let applying = false;
  let flushing: Promise<boolean> | null = null;
  let unsubscribers: (() => void)[] = [];

  function report(status: SyncStatus) {
    onStatus(status, meta.get().pending.length);
  }

  /** Add ops to the queue, replacing any older queued op for the same item. */
  function enqueue(ops: NewOp[]) {
    if (!ops.length) return;
    const current = meta.get();
    let seq = current.seq;
    const fresh = ops.map((op) => ({ ...op, seq: ++seq }) as PendingOp);
    const pending = current.pending
      .filter((p) => !fresh.some((o) => o.table === p.table && o.id === p.id))
      .concat(fresh);
    meta.set({ ...current, pending, seq });
  }

  /** Turn a change in a local collection into queued upserts and deletes. */
  function onLocalChange(table: Table) {
    const next = collections[table].list();
    if (applying) {
      snapshots.set(table, next);
      return;
    }
    const before = new Map((snapshots.get(table) ?? []).map((item) => [item.id, item]));
    const nextIds = new Set(next.map((item) => item.id));
    const ops: NewOp[] = [];
    for (const item of next) {
      // Stores replace changed items with new objects and keep unchanged ones as is.
      if (before.get(item.id) !== item) ops.push({ table, id: item.id, kind: "upsert", data: item });
    }
    for (const id of before.keys()) {
      if (!nextIds.has(id)) ops.push({ table, id, kind: "delete" });
    }
    snapshots.set(table, next);
    if (ops.length) {
      enqueue(ops);
      void flush();
    }
  }

  /** Push queued changes. Resolves true if everything was saved. */
  function flush(): Promise<boolean> {
    if (flushing) return flushing;
    const run = async (): Promise<boolean> => {
      try {
        while (meta.get().pending.length) {
          const batch = meta.get().pending;
          report("syncing");
          for (const table of tables) {
            const upserts = batch.filter((op) => op.table === table && op.kind === "upsert");
            const deletes = batch.filter((op) => op.table === table && op.kind === "delete");
            if (upserts.length) {
              await remote.upsert(
                table,
                upserts.map((op) => ({ id: op.id, data: (op as Extract<PendingOp, { kind: "upsert" }>).data })),
              );
            }
            if (deletes.length) await remote.remove(table, deletes.map((op) => op.id));
          }
          // Drop only what was sent; anything queued meanwhile stays for the next round.
          const sent = new Set(batch.map((op) => op.seq));
          const current = meta.get();
          meta.set({ ...current, pending: current.pending.filter((op) => !sent.has(op.seq)) });
        }
        report("synced");
        return true;
      } catch {
        report("offline");
        return false;
      }
    };
    // Clear the in-flight marker only after it's been assigned (run() can finish synchronously).
    const promise = run().finally(() => {
      if (flushing === promise) flushing = null;
    });
    flushing = promise;
    return promise;
  }

  /** Load the account's copy into the browser, keeping any changes still waiting to be pushed. */
  async function pull(): Promise<boolean> {
    try {
      report("syncing");
      const results = await Promise.all(tables.map((table) => remote.fetchAll(table)));
      const pending = meta.get().pending;
      applying = true;
      tables.forEach((table, i) => {
        const collection = collections[table];
        const items = new Map<string, { id: string }>();
        for (const row of results[i]) {
          const item = collection.parse(row.data);
          if (item && item.id === row.id) items.set(item.id, item);
        }
        for (const op of pending) {
          if (op.table !== table) continue;
          if (op.kind === "delete") items.delete(op.id);
          else {
            const item = collection.parse(op.data);
            if (item) items.set(item.id, item);
          }
        }
        collection.replaceAll([...items.values()]);
        snapshots.set(table, collection.list());
      });
      report(pending.length ? "offline" : "synced");
      return true;
    } catch {
      report("offline");
      return false;
    } finally {
      applying = false;
    }
  }

  return {
    /** Link this browser to the account, push waiting changes, then load the account's copy. */
    async start(): Promise<void> {
      const current = meta.get();
      if (current.userId !== userId) {
        if (current.userId) {
          // This browser holds another account's data: clear it rather than mix accounts.
          applying = true;
          tables.forEach((table) => collections[table].replaceAll([]));
          applying = false;
          meta.set({ ...emptyMeta(), userId });
        } else {
          // First sign-in here: upload what's already in this browser.
          meta.set({ ...current, userId });
          enqueue(
            tables.flatMap((table) =>
              collections[table].list().map((item) => ({ table, id: item.id, kind: "upsert" as const, data: item })),
            ),
          );
        }
      }
      tables.forEach((table) => snapshots.set(table, collections[table].list()));
      unsubscribers = tables.map((table) => collections[table].subscribe(() => onLocalChange(table)));
      if (await flush()) await pull();
    },

    /** Push waiting changes, then reload from the account (e.g. when the app regains focus). */
    async refresh(): Promise<void> {
      if (await flush()) await pull();
    },

    flush,
    pull,

    pendingCount(): number {
      return meta.get().pending.length;
    },

    stop(): void {
      unsubscribers.forEach((u) => u());
      unsubscribers = [];
    },
  };
}

export type Sync = ReturnType<typeof createSync>;
