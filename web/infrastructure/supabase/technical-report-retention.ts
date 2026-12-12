import type { SupabaseClient } from "@supabase/supabase-js";
import type { DueReport, RedactResult, TechnicalReportRetention } from "@/application/ports";

type DueRow = { report_id: string; number: number; version: number; client_name: string; sent_at: string };

/** The `TechnicalReportRetention` on the two database functions. They check the role and the module themselves. */
export function supabaseTechnicalReportRetention(client: SupabaseClient): TechnicalReportRetention {
  return {
    async due(): Promise<DueReport[]> {
      const { data, error } = await client.rpc("reports_past_retention");
      if (error) throw new Error(`Supabase error ${error.code}: ${error.message}`);
      return ((data ?? []) as DueRow[]).map((row) => ({ id: row.report_id, number: row.number, version: row.version, clientName: row.client_name, sentAt: row.sent_at }));
    },

    async redact(reportId, reason): Promise<RedactResult> {
      const { error } = await client.rpc("redact_report_personal_data", { p_report: reportId, p_reason: reason });
      if (!error) return { ok: true };
      if (error.hint === "already_redacted") return { ok: false, reason: "already" };
      if (error.hint === "reason_required") return { ok: false, reason: "reason" };
      if (error.hint === "still_draft") return { ok: false, reason: "invalid" };
      if (error.code === "P0002") return { ok: false, reason: "not_found" };
      if (error.code === "42501") return { ok: false, reason: "forbidden" };
      console.error(`Redacting a report failed: ${error.code} ${error.message}`);
      return { ok: false, reason: "unavailable" };
    },
  };
}
