import type { ReportPdfDocument, ReportPdfRenderer, ReportRecord, TechnicalReportPdfStore, TechnicalReportPhotos } from "@/application/ports";

export type ReportPdfResult = { ok: true; bytes: Uint8Array; name: string } | { ok: false; reason: "not_found" | "mismatch" | "unavailable" };

type Deps = {
  getReport: (id: string) => Promise<ReportRecord | null>;
  photos: Pick<TechnicalReportPhotos, "load">;
  store: TechnicalReportPdfStore;
  renderer: ReportPdfRenderer;
  /** The company letterhead for the signed-in member's own organization. */
  tenant: () => Promise<ReportPdfDocument["tenant"]>;
  sha256: (bytes: Uint8Array) => string;
  /** Formats `TR-0007`; passed in so this file stays free of the domain's numbering. */
  nameOf: (report: ReportRecord) => string;
};

/**
 * The PDF of a sent report. The first request draws it from the locked report and the company letterhead, stores it and records its
 * fingerprint; every later request returns the stored file, after checking the fingerprint still matches. A draft has none.
 */
export function makeReportPdf(deps: Deps) {
  return async function reportPdf(reportId: string): Promise<ReportPdfResult> {
    const report = await deps.getReport(reportId).catch(() => null);
    if (!report || report.status === "draft") return { ok: false, reason: "not_found" };
    const name = `${deps.nameOf(report)}-v${report.version}.pdf`;

    const stored = await deps.store.read(reportId);
    if (stored.ok) return { ok: true, bytes: stored.bytes, name };
    if (stored.reason !== "none") return { ok: false, reason: stored.reason };

    try {
      const [tenant, photos] = await Promise.all([deps.tenant(), deps.photos.load(reportId).catch(() => [])]);
      const bytes = await deps.renderer.render({ tenant, report, photos });
      const written = await deps.store.store(reportId, bytes, deps.sha256(bytes));
      if (written.ok) return { ok: true, bytes, name };
      if (written.reason === "exists") {
        // Someone stored it between our read and our write: theirs is the record, so return theirs.
        const again = await deps.store.read(reportId);
        return again.ok ? { ok: true, bytes: again.bytes, name } : { ok: false, reason: again.reason === "mismatch" ? "mismatch" : "unavailable" };
      }
      // The file could not be kept, but the report is intact: hand over what was drawn and try to keep it next time.
      console.error(`The PDF of report ${reportId} was drawn but not stored: ${written.reason}`);
      return { ok: true, bytes, name };
    } catch (cause) {
      console.error(`Drawing the PDF of report ${reportId} failed: ${cause instanceof Error ? cause.message : String(cause)}`);
      return { ok: false, reason: "unavailable" };
    }
  };
}

type PreviewDeps = Pick<Deps, "getReport" | "photos" | "renderer" | "tenant" | "nameOf"> & { reportPdf: (reportId: string) => Promise<ReportPdfResult> };

export type ReportPreviewResult = (ReportPdfResult & { isDraft?: boolean }) | { ok: false; reason: "not_found" | "mismatch" | "unavailable" };

/**
 * The PDF to look at (SP-12). A draft is drawn on the fly from what was last saved, marked as a preview, and never stored, so the
 * technician sees the finished layout before sending. A sent report returns its stored record, exactly as `reportPdf` does.
 */
export function makeReportPreview(deps: PreviewDeps) {
  return async function reportPreview(reportId: string): Promise<ReportPreviewResult> {
    const report = await deps.getReport(reportId).catch(() => null);
    if (!report) return { ok: false, reason: "not_found" };
    if (report.status !== "draft") return deps.reportPdf(reportId);
    try {
      const [tenant, photos] = await Promise.all([deps.tenant(), deps.photos.load(reportId).catch(() => [])]);
      const bytes = await deps.renderer.render({ tenant, report, photos });
      return { ok: true, bytes, name: `${deps.nameOf(report)}-draft.pdf`, isDraft: true };
    } catch (cause) {
      console.error(`Drawing the preview of report ${reportId} failed: ${cause instanceof Error ? cause.message : String(cause)}`);
      return { ok: false, reason: "unavailable" };
    }
  };
}
