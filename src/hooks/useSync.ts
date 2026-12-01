"use client";

import { useSyncExternalStore } from "react";
import { parseEntry } from "@/lib/entries";
import { parseSavedPlaylist } from "@/lib/library";
import { browserSupabase } from "@/lib/supabase/browser";
import { supabaseRemote } from "@/lib/supabase/remote";
import { createSync, emptyMeta, type MetaStore, type Sync, type SyncMeta, type SyncStatus } from "@/lib/sync";
import { entryStore } from "./useEntries";
import { libraryStore } from "./useLibrary";

const META_KEY = "moodtape.sync.v1";

const metaStore: MetaStore = {
  get(): SyncMeta {
    try {
      const raw = window.localStorage.getItem(META_KEY);
      if (raw) return { ...emptyMeta(), ...JSON.parse(raw) };
    } catch {
      // Fall through to an empty record.
    }
    return emptyMeta();
  },
  set(meta) {
    try {
      window.localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch {
      // If storage is unavailable, sync still works for this visit.
    }
  },
};

/* ---------- Status, for the UI ---------- */

export interface SyncState {
  /** "local" when accounts aren't set up; otherwise the sync engine's status. */
  status: SyncStatus | "local";
  pending: number;
  email: string | null;
}

let state: SyncState = { status: "idle", pending: 0, email: null };
const listeners = new Set<() => void>();

function setState(next: Partial<SyncState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

const SERVER_STATE: SyncState = { status: "idle", pending: 0, email: null };

export function useSyncState(): SyncState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => SERVER_STATE,
  );
}

/* ---------- Lifecycle ---------- */

let active: Sync | null = null;
let starting: Promise<void> | null = null;

/** Start syncing for the signed-in user (once per page load). */
export function startSync(): Promise<void> {
  if (starting) return starting;
  starting = (async () => {
    const supabase = browserSupabase();
    if (!supabase) {
      setState({ status: "local" });
      return;
    }
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (!claims?.sub) return;
    setState({ email: typeof claims.email === "string" ? claims.email : null });

    active = createSync({
      remote: supabaseRemote(supabase, claims.sub),
      collections: {
        entries: { ...bind(entryStore), parse: parseEntry },
        saved_playlists: { ...bind(libraryStore), parse: parseSavedPlaylist },
      },
      meta: metaStore,
      userId: claims.sub,
      onStatus: (status, pending) => setState({ status, pending }),
    });
    await active.start();

    const refresh = () => void active?.refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
  })();
  return starting;
}

function bind<T extends { list: unknown; replaceAll: unknown; subscribe: unknown }>(store: T) {
  return { list: store.list, replaceAll: store.replaceAll, subscribe: store.subscribe } as Pick<
    T,
    "list" | "replaceAll" | "subscribe"
  >;
}

/** Save anything waiting. Resolves true when nothing is left unsaved. */
export async function flushSync(): Promise<boolean> {
  if (!active) return true;
  return active.flush();
}

/** Remove the journal, library and sync records from this browser (after signing out or deleting data). */
export function clearLocalData() {
  active?.stop();
  active = null;
  starting = null;
  entryStore.replaceAll([]);
  libraryStore.replaceAll([]);
  metaStore.set(emptyMeta());
  setState({ status: "idle", pending: 0, email: null });
}
