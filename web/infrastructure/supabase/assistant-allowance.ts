import type { SupabaseClient } from "@supabase/supabase-js";
import type { AssistantAllowance } from "@/application/ports";

type TakeRow = { allowed: boolean; granted: number; remaining: number };

/** The `AssistantAllowance` on the two database functions. They check the module and the role, and count per member and day. */
export function supabaseAssistantAllowance(client: SupabaseClient): AssistantAllowance {
  return {
    async take(limit, grant) {
      const { data, error } = await client.rpc("take_assistant_seconds", { p_limit: limit, p_grant: grant });
      if (error) return { ok: false, reason: error.code === "42501" ? "forbidden" : "unavailable" };
      const row = data as TakeRow | null;
      if (!row) return { ok: false, reason: "unavailable" };
      return row.allowed ? { ok: true, granted: row.granted, remaining: row.remaining } : { ok: false, reason: "exhausted" };
    },

    async giveBack(seconds) {
      // A failure only costs the member some of their time back; it must not turn the end of a session into an error.
      const { error } = await client.rpc("give_back_assistant_seconds", { p_seconds: Math.max(0, Math.floor(seconds)) });
      if (error) console.error(`Giving back assistant time failed: ${error.code} ${error.message}`);
    },
  };
}
