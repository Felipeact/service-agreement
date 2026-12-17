import type { SupabaseClient } from "@supabase/supabase-js";
import type { ShelfResult, TechnicalReportShelf } from "@/application/ports";
import { isMissingTable, reportFailure } from "./technical-reports";
import { BUCKET } from "./technical-report-photos";

/**
 * Deleting drafts and archiving finished reports on Supabase (SP-19). Row-level security and the report guard are the authority: a
 * draft is deleted through `technical_reports_delete` (a finished report can never be deleted), and an archive is a row in
 * `technical_report_archives`, which only accepts a report that is no longer a draft.
 */
export function supabaseTechnicalReportShelf(client: SupabaseClient): TechnicalReportShelf {
  return {
    async deleteDraft(id): Promise<ShelfResult> {
      const photos = await client.from("technical_report_photos").select("storage_path").eq("report_id", id);
      if (photos.error) return { ok: false, reason: reportFailure(photos.error) };
      const deleted = await client.from("technical_reports").delete().eq("id", id).eq("status", "draft").select("id");
      if (deleted.error) return { ok: false, reason: reportFailure(deleted.error) };
      if ((deleted.data ?? []).length === 0) return { ok: false, reason: "not_found" };
      // The photo rows went with the draft. A correction shares its files with the report it corrects, so a file is removed only
      // when no other row still points at it.
      const paths = [...new Set(((photos.data ?? []) as { storage_path: string }[]).map((row) => row.storage_path))];
      if (paths.length > 0) {
        const stillUsed = await client.from("technical_report_photos").select("storage_path").in("storage_path", paths);
        if (!stillUsed.error) {
          const used = new Set(((stillUsed.data ?? []) as { storage_path: string }[]).map((row) => row.storage_path));
          const unused = paths.filter((path) => !used.has(path));
          if (unused.length > 0) await client.storage.from(BUCKET).remove(unused);
        }
      }
      return { ok: true };
    },

    async archive(id): Promise<ShelfResult> {
      const report = await client.from("technical_reports").select("org_id, status").eq("id", id).maybeSingle();
      if (report.error) return { ok: false, reason: reportFailure(report.error) };
      const row = report.data as { org_id: string; status: string } | null;
      if (!row) return { ok: false, reason: "not_found" };
      if (row.status === "draft") return { ok: false, reason: "invalid" };
      const { error } = await client.from("technical_report_archives").upsert({ report_id: id, org_id: row.org_id }, { onConflict: "report_id", ignoreDuplicates: true });
      if (error) return { ok: false, reason: isMissingTable(error) ? "not_set_up" : reportFailure(error) };
      return { ok: true };
    },

    async restore(id): Promise<ShelfResult> {
      const { error } = await client.from("technical_report_archives").delete().eq("report_id", id);
      if (error) return { ok: false, reason: isMissingTable(error) ? "not_set_up" : reportFailure(error) };
      return { ok: true };
    },

    async isArchived(id) {
      const { data, error } = await client.from("technical_report_archives").select("report_id").eq("report_id", id).maybeSingle();
      return !error && data !== null;
    },
  };
}
