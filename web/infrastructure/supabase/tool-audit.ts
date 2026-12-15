import type { SupabaseClient } from "@supabase/supabase-js";
import type { ToolAudit } from "@/application/ports";
import type { Database } from "./database.types";

/** Writes one `ai_tool_calls` row as the member (RLS pins the row to them). The table is newer than the generated types. */
export function supabaseToolAudit(client: SupabaseClient<Database>, orgId: string | (() => Promise<string>)): ToolAudit {
  return {
    async record(entry) {
      const { error } = await (client as unknown as SupabaseClient).from("ai_tool_calls").insert({ org_id: typeof orgId === "function" ? await orgId() : orgId, tool: entry.tool, source: entry.source, ok: entry.ok });
      if (error) throw new Error(`Recording a tool call failed: ${error.code}`);
    },
  };
}

/**
 * Keeps the audit write off the response: `record` hands the write to `schedule` (Next's `after` in a route handler) and returns at
 * once. A failed write is logged with its code only, as the awaited write was swallowed before.
 */
export function deferredToolAudit(inner: ToolAudit, schedule: (task: () => Promise<void>) => void): ToolAudit {
  return {
    async record(entry) {
      schedule(() =>
        inner.record(entry).catch((cause: unknown) => {
          console.error(cause instanceof Error ? cause.message : "Recording a tool call failed");
        }),
      );
    },
  };
}
