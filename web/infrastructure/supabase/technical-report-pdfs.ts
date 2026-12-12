import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReportFailure, TechnicalReportPdfStore } from "@/application/ports";

const BUCKET = "report-pdfs";

/** The SHA-256 of a file as lowercase hex, the form the database stores. */
export const sha256Hex = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

function failure(error: { code?: string; message?: string; hint?: string; statusCode?: string | number }): ReportFailure | "exists" {
  if (error.hint === "pdf_exists") return "exists";
  if (error.code === "P0002") return "not_found";
  if (error.code === "42501" || String(error.statusCode) === "403" || /row-level security/i.test(error.message ?? "")) return "forbidden";
  if (error.code === "55000") return "locked";
  if (error.code === "22023") return "invalid";
  console.error(`Storing a report PDF failed: ${error.code ?? error.statusCode} ${error.message}`);
  return "unavailable";
}

/** The `TechnicalReportPdfStore` on the private `report-pdfs` bucket. A PDF is written once; every read checks its fingerprint. */
export function supabaseTechnicalReportPdfs(client: SupabaseClient): TechnicalReportPdfStore {
  return {
    async read(reportId) {
      const { data, error } = await client.from("technical_reports").select("pdf_path, pdf_sha256").eq("id", reportId).maybeSingle();
      if (error) return { ok: false, reason: "unavailable" };
      const row = data as { pdf_path: string | null; pdf_sha256: string | null } | null;
      if (!row?.pdf_path || !row.pdf_sha256) return { ok: false, reason: "none" };
      const file = await client.storage.from(BUCKET).download(row.pdf_path);
      if (file.error || !file.data) return { ok: false, reason: "unavailable" };
      const bytes = new Uint8Array(await file.data.arrayBuffer());
      return sha256Hex(bytes) === row.pdf_sha256 ? { ok: true, bytes } : { ok: false, reason: "mismatch" };
    },

    async store(reportId, bytes, sha256) {
      const report = await client.from("technical_reports").select("org_id").eq("id", reportId).maybeSingle();
      if (report.error) return { ok: false, reason: failure(report.error) };
      if (!report.data) return { ok: false, reason: "not_found" };
      const key = `${(report.data as { org_id: string }).org_id}/${reportId}/${sha256}.pdf`;
      const uploaded = await client.storage.from(BUCKET).upload(key, bytes, { contentType: "application/pdf", upsert: false });
      // The same bytes are the same key: an earlier attempt that stopped before recording it is simply picked up here.
      if (uploaded.error && !/already exists|duplicate/i.test(uploaded.error.message)) return { ok: false, reason: failure(uploaded.error as { message: string }) };
      const attached = await client.rpc("attach_report_pdf", { p_report: reportId, p_path: key, p_sha256: sha256 });
      return attached.error ? { ok: false, reason: failure(attached.error) } : { ok: true };
    },
  };
}
