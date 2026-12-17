import type { SupabaseClient } from "@supabase/supabase-js";
import type { PhotoFailure, ReportPhoto, ReportPhotoData, TechnicalReportPhotos } from "@/application/ports";
import { photoStorageKey, validatePhotoUpload } from "@/domain/technical-reports";

export const BUCKET = "report-photos";
const LINK_SECONDS = 60 * 60;

type PhotoRow = { id: string; unit_id: string; position: number; caption: string; content_type: string; bytes: number; storage_path: string };

type Refusal = { code?: string; message?: string; hint?: string; statusCode?: string | number };

function failure(error: Refusal): PhotoFailure {
  const hint = error.hint ?? "";
  if (hint === "photos_limit") return "too_many";
  if (error.code === "55000" && hint === "report_locked") return "locked";
  if (error.code === "42501" || String(error.statusCode) === "403" || /row-level security|not authorized/i.test(error.message ?? "")) return "forbidden";
  if (error.code === "23514" || error.code === "23503") return "invalid";
  console.error(`A report photo write failed: ${error.code ?? error.statusCode} ${error.message}`);
  return "unavailable";
}

/** The `TechnicalReportPhotos` on Supabase Storage (private bucket) and the photo table. Row-level security is the authority. */
export function supabaseTechnicalReportPhotos(client: SupabaseClient): TechnicalReportPhotos {
  const bucket = () => client.storage.from(BUCKET);

  async function signed(rows: PhotoRow[]): Promise<ReportPhoto[]> {
    const links = rows.length === 0 ? [] : (await bucket().createSignedUrls(rows.map((row) => row.storage_path), LINK_SECONDS)).data ?? [];
    return rows.map((row) => ({
      id: row.id, unitId: row.unit_id, position: row.position, caption: row.caption, contentType: row.content_type, bytes: row.bytes,
      url: links.find((link) => link.path === row.storage_path)?.signedUrl ?? null,
    }));
  }

  return {
    async list(reportId) {
      const { data, error } = await client.from("technical_report_photos").select("id, unit_id, position, caption, content_type, bytes, storage_path").eq("report_id", reportId).order("position");
      if (error) throw new Error(`Supabase error ${error.code}: ${error.message}`);
      return signed((data ?? []) as PhotoRow[]);
    },

    async load(reportId) {
      const { data, error } = await client.from("technical_report_photos").select("id, unit_id, position, caption, content_type, bytes, storage_path").eq("report_id", reportId).order("position");
      if (error) throw new Error(`Supabase error ${error.code}: ${error.message}`);
      const loaded = await Promise.all(((data ?? []) as PhotoRow[]).map(async (row): Promise<ReportPhotoData | null> => {
        const file = await bucket().download(row.storage_path);
        if (file.error || !file.data) return null;
        return { id: row.id, unitId: row.unit_id, position: row.position, caption: row.caption, contentType: row.content_type, bytes: row.bytes, url: null, data: new Uint8Array(await file.data.arrayBuffer()) };
      }));
      return loaded.filter((photo): photo is ReportPhotoData => photo !== null);
    },

    async add({ reportId, unitId, photoId, caption, contentType, bytes }) {
      const checked = validatePhotoUpload({ contentType, bytes: bytes.byteLength });
      if (!checked.ok) return { ok: false, reason: "invalid" };
      const report = await client.from("technical_reports").select("org_id").eq("id", reportId).maybeSingle();
      if (report.error) return { ok: false, reason: failure(report.error) };
      if (!report.data) return { ok: false, reason: "not_found" };
      const orgId = (report.data as { org_id: string }).org_id;
      const key = photoStorageKey(orgId, reportId, photoId, checked.contentType);

      const uploaded = await bucket().upload(key, bytes, { contentType: checked.contentType, upsert: false });
      if (uploaded.error) return { ok: false, reason: failure(uploaded.error as Refusal) };

      const last = await client.from("technical_report_photos").select("position").eq("unit_id", unitId).order("position", { ascending: false }).limit(1);
      const position = ((last.data as { position: number }[] | null)?.[0]?.position ?? -1) + 1;
      const row = { id: photoId, org_id: orgId, report_id: reportId, unit_id: unitId, position, caption, storage_path: key, content_type: checked.contentType, bytes: bytes.byteLength };
      const inserted = await client.from("technical_report_photos").insert(row);
      if (inserted.error) {
        await bucket().remove([key]); // do not leave a file no row points at
        return { ok: false, reason: failure(inserted.error) };
      }
      const [photo] = await signed([row]);
      return { ok: true, photo: photo! };
    },

    async remove(photoId) {
      const found = await client.from("technical_report_photos").select("storage_path").eq("id", photoId).maybeSingle();
      if (found.error) return { ok: false, reason: failure(found.error) === "too_many" ? "invalid" : (failure(found.error) as "forbidden") };
      if (!found.data) return { ok: false, reason: "not_found" };
      const path = (found.data as { storage_path: string }).storage_path;
      const deleted = await client.from("technical_report_photos").delete().eq("id", photoId).select("id");
      if (deleted.error) {
        const reason = failure(deleted.error);
        return { ok: false, reason: reason === "too_many" ? "invalid" : reason };
      }
      if ((deleted.data ?? []).length === 0) return { ok: false, reason: "not_found" };
      // A correction copies photo rows and keeps pointing at the same file: remove the file only when no row uses it any more.
      const stillUsed = await client.from("technical_report_photos").select("id", { count: "exact", head: true }).eq("storage_path", path);
      if (!stillUsed.error && (stillUsed.count ?? 0) === 0) await bucket().remove([path]);
      return { ok: true };
    },
  };
}
