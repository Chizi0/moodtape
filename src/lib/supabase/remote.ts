import type { SupabaseClient } from "@supabase/supabase-js";
import type { Remote, Row, Table } from "../sync";

const PAGE = 1000;

/** The sync engine's view of the user's account, backed by Supabase tables (row-level security scopes it to the user). */
export function supabaseRemote(supabase: SupabaseClient, userId: string): Remote {
  return {
    async fetchAll(table: Table): Promise<Row[]> {
      const rows: Row[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from(table)
          .select("id, data")
          .order("id")
          .range(from, from + PAGE - 1);
        if (error) throw error;
        rows.push(...(data as Row[]));
        if (data.length < PAGE) return rows;
      }
    },

    async upsert(table: Table, rows: Row[]): Promise<void> {
      const now = new Date().toISOString();
      const { error } = await supabase
        .from(table)
        .upsert(
          rows.map((r) => ({ user_id: userId, id: r.id, data: r.data, updated_at: now })),
          { onConflict: "user_id,id" },
        );
      if (error) throw error;
    },

    async remove(table: Table, ids: string[]): Promise<void> {
      const { error } = await supabase.from(table).delete().in("id", ids);
      if (error) throw error;
    },
  };
}

/** Delete every row this user owns, in both tables. */
export async function deleteAllRemoteData(supabase: SupabaseClient): Promise<void> {
  for (const table of ["entries", "saved_playlists"] as const) {
    const { error } = await supabase.from(table).delete().not("id", "is", null);
    if (error) throw error;
  }
}
