import type { SupabaseClient } from "@supabase/supabase-js";
import { RETENTION_YEARS } from "@/domain/technical-reports";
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

    async years(orgId) {
      const { data, error } = await client.from("org_settings").select("report_retention_years").eq("org_id", orgId).maybeSingle();
      if (error) throw new Error(`Supabase error ${error.code}: ${error.message}`);
      return (data as { report_retention_years: number } | null)?.report_retention_years ?? RETENTION_YEARS.default;
    },

    async setYears(orgId, years) {
      const { data, error } = await client.from("org_settings").update({ report_retention_years: years }).eq("org_id", orgId).select("org_id");
      if (error) return { ok: false, reason: error.code === "42501" ? "forbidden" : error.code === "23514" ? "invalid" : "unavailable" };
      // Row-level security shows a refusal as no row changed: only an owner or admin may update settings.
      return (data ?? []).length === 0 ? { ok: false, reason: "forbidden" } : { ok: true };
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
