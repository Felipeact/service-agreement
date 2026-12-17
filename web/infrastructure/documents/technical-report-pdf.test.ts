import { describe, expect, test } from "vitest";
import type { ReportPdfDocument } from "@/application/ports";
import { reactPdfTechnicalReportRenderer } from "./technical-report-pdf";
import { hasImage } from "./logo-fallback";
import { pdfPages, winAnsi } from "./pdf-text.testing";
import { pngBytes } from "./logo.testing";

const document: ReportPdfDocument = {
  tenant: { name: "Harbour Air Services", address: "100 Sample Street", phone: "604-555-0100", accent: "#1f6f8b" },
  photos: [],
  report: {
    id: "r1", authorId: "u1", customerId: null, siteId: null, agreementId: null, pdfPath: null, pdfSha256: null, agreementNumber: null,
    number: 7, version: 2, status: "confirmed", kind: "preventive_maintenance", workDate: "2026-12-11", clientName: "Tidewater Hotel", siteAddress: "1200 Harbour Rd",
    clientEmail: "dana@tidewater.example", summary: "Serviced and found one issue.", description: "Replaced the filters on RTU-3.", recommendedWork: ["Replace the belt on RTU-3"],
    technicianName: "Marcus Lee",
    units: [{ id: "u1", tag: "RTU-3", type: "Rooftop unit", model: "X100", serial: "SN-9", assetId: null, photoCaptions: [], items: [
      { description: "Replace filters", result: "done", note: "Two filters" },
      { description: "Check belt", result: "needs_work", note: null },
      { description: "Clean coil", result: null, note: null },
    ] }],
    signoff: { name: "Dana Kerr", role: "Facilities", at: "2026-12-12T17:00:00Z", mode: "link" },
  },
};

async function text(over: Partial<ReportPdfDocument> = {}) {
  return pdfPages(await reactPdfTechnicalReportRenderer.render({ ...document, ...over })).join("\n");
}

describe("the technical report PDF", () => {
  test("a needs-work task prints the work needed in its row and in the Needs work box (SP-14)", async () => {
    const units = [{ ...document.report.units[0]!, items: [{ description: "Check belt", result: "needs_work" as const, note: "Replace the cracked supply fan belt" }] }];
    const out = winAnsi(await text({ report: { ...document.report, units } }));
    expect(out).toContain("Work needed: Replace the cracked supply fan belt");
    expect(out).toContain("RTU-3, Check belt:");
  });

  test("a draft is marked as a preview, and a diagnostic report leads with its description", async () => {
    const out = winAnsi(await text({ report: { ...document.report, status: "draft", kind: "diagnostic", signoff: null } }));
    expect(out).toContain("DRAFT PREVIEW");
    expect(out).toContain("Diagnostic or repair");
    expect(out).toContain("Replaced the filters on RTU-3.");
  });

  test("prints the letterhead, number, version, facts, checklist results, recommended work and the sign-off", async () => {
    const out = await text();
    for (const expected of ["Harbour Air Services", "Job Report #TR-0007", "Version 2", "Preventive maintenance", "Tidewater Hotel", "1200 Harbour Rd", "Marcus Lee",
      "Job Summary", "Tasks Completed", "WORK SUMMARY", "RTU-3", "X100", "SN-9", "Replace filters", "Done", "Needs work", "Not answered", "Two filters", "Recommended Work", "Replace the belt on RTU-3", "Confirmed by the client", "Dana Kerr, Facilities"]) {
      expect(winAnsi(out), expected).toContain(expected);
    }
  });

  test("does not print the client's email, which belongs to the confirmation, not the document", async () => {
    expect(await text()).not.toContain("dana@tidewater.example");
  });

  test("says 'Signed on site' for an on-site sign-off, and prints no sign-off block for none", async () => {
    expect(await text({ report: { ...document.report, signoff: { ...document.report.signoff!, mode: "on_site" } } })).toContain("Signed on site");
    const none = await text({ report: { ...document.report, signoff: null } });
    expect(none).not.toContain("Signed on site");
    expect(none).not.toContain("Confirmed by the client");
  });

  test("draws a unit's photos and the logo, and leaves out a format it cannot draw", async () => {
    const png = pngBytes(40, 30);
    const withPhoto = await reactPdfTechnicalReportRenderer.render({
      ...document,
      tenant: { ...document.tenant, logo: { bytes: png, format: "png" } },
      photos: [{ id: "p1", unitId: "u1", position: 0, caption: "Cracked belt", contentType: "image/png", bytes: png.length, url: null, data: png }],
    });
    expect(hasImage(withPhoto)).toBe(true);
    expect(pdfPages(withPhoto).join("\n")).toContain("Cracked belt");
    const webpOnly = await reactPdfTechnicalReportRenderer.render({ ...document, photos: [{ id: "p2", unitId: "u1", position: 0, caption: "Nope", contentType: "image/webp", bytes: 3, url: null, data: new Uint8Array([1, 2, 3]) }] });
    expect(pdfPages(webpOnly).join("\n")).not.toContain("Nope");
  });
});
