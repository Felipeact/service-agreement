import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReportFailure, TechnicalReportSignatures } from "@/application/ports";

const BUCKET = "report-photos";

function failure(error: { code?: string; message?: string; hint?: string; statusCode?: string | number }): ReportFailure | "exists" {
  if (error.hint === "signature_exists") return "exists";
  if (error.code === "P0002") return "not_found";
  if (error.code === "42501" || String(error.statusCode) === "403" || /row-level security/i.test(error.message ?? "")) return "forbidden";
  if (error.code === "55000") return "locked";
  if (error.code === "22023") return "invalid";
  console.error(`Storing a report signature failed: ${error.code ?? error.statusCode} ${error.message}`);
  return "unavailable";
}

/** The same, for calls where "already stored" cannot happen. */
const plain = (error: Parameters<typeof failure>[0]): ReportFailure => {
  const reason = failure(error);
  return reason === "exists" ? "unavailable" : reason;
};

/** The `TechnicalReportSignatures` on the private photo bucket and `attach_report_signature`. */
export function supabaseTechnicalReportSignatures(client: SupabaseClient): TechnicalReportSignatures {
  return {
    async upload(reportId, fileId, png) {
      const report = await client.from("technical_reports").select("org_id").eq("id", reportId).maybeSingle();
      if (report.error) return { ok: false, reason: plain(report.error) };
      if (!report.data) return { ok: false, reason: "not_found" };
      const path = `${(report.data as { org_id: string }).org_id}/${reportId}/${fileId}.png`;
      const uploaded = await client.storage.from(BUCKET).upload(path, png, { contentType: "image/png", upsert: false });
      if (uploaded.error) {
        return { ok: false, reason: plain(uploaded.error as { message: string }) };
      }
      return { ok: true, path };
    },

    async attach(reportId, path) {
      const { error } = await client.rpc("attach_report_signature", { p_report: reportId, p_path: path });
      return error ? { ok: false, reason: failure(error) } : { ok: true };
    },

    async discard(path) {
      await client.storage.from(BUCKET).remove([path]).catch(() => undefined);
    },

    async load(reportId) {
      const { data, error } = await client.from("technical_reports").select("signoff_signature_path").eq("id", reportId).maybeSingle();
      const path = (data as { signoff_signature_path: string | null } | null)?.signoff_signature_path;
      if (error || !path) return null;
      const file = await client.storage.from(BUCKET).download(path);
      return file.error || !file.data ? null : new Uint8Array(await file.data.arrayBuffer());
    },
  };
}
