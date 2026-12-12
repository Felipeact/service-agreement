import type { ReportPdfDocument, ReportPdfRenderer, ReportRecord, TechnicalReportPdfStore, TechnicalReportPhotos } from "@/application/ports";

export type ReportPdfResult = { ok: true; bytes: Uint8Array; name: string } | { ok: false; reason: "not_found" | "mismatch" | "unavailable" };

type Deps = {
  getReport: (id: string) => Promise<ReportRecord | null>;
  photos: Pick<TechnicalReportPhotos, "load">;
  /** The stored signature image of the report, or null. */
  signature: (reportId: string) => Promise<Uint8Array | null>;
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
      const [tenant, photos, signature] = await Promise.all([deps.tenant(), deps.photos.load(reportId).catch(() => []), deps.signature(reportId).catch(() => null)]);
      const bytes = await deps.renderer.render({ tenant, report, photos, ...(signature ? { signature } : {}) });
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
