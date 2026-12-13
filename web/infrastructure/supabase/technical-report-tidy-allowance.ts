import type { SupabaseClient } from "@supabase/supabase-js";
import type { TidyAllowance } from "@/application/ports";

type TakeRow = { allowed: boolean; used: number; limit: number };

/** The `TidyAllowance` on the two database functions. They check the module and the role, and count per member and day. */
export function supabaseTidyAllowance(client: SupabaseClient): TidyAllowance {
  return {
    async take(limit) {
      const { data, error } = await client.rpc("take_report_tidy_use", { p_limit: limit });
      if (error) return { ok: false, reason: error.code === "42501" ? "forbidden" : "unavailable" };
      const row = data as TakeRow | null;
      if (!row) return { ok: false, reason: "unavailable" };
      return row.allowed ? { ok: true, used: row.used, limit: row.limit } : { ok: false, reason: "exhausted" };
    },

    async giveBack() {
      // A failure here only costs the member one suggestion; it must not turn a clear answer into an error.
      const { error } = await client.rpc("give_back_report_tidy_use");
      if (error) console.error(`Giving back a tidy use failed: ${error.code} ${error.message}`);
    },
  };
}
