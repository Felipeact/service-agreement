import { beforeEach, describe, expect, test, vi } from "vitest";
import type { NextRequest } from "next/server";

const currentMember = vi.fn();
const reportModules = vi.fn();
const getReport = vi.fn();
const logReportExport = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, getReport, logReportExport }) }));

const { GET } = await import("./route");

const ID = "11111111-1111-4111-8111-111111111111";
const call = (query = "", id = ID) => GET({ nextUrl: new URL(`https://app.test/technical-reports/${id}/export${query}`), url: "https://app.test/x" } as unknown as NextRequest, { params: Promise.resolve({ id }) });
const report = { number: 7, version: 2, status: "confirmed", kind: "diagnostic", workDate: "2026-12-11", clientName: "=cmd|' /C calc'!A0", siteAddress: null, clientEmail: null, summary: "", description: "Fixed.", recommendedWork: [], units: [{ tag: null, type: "Rooftop unit", model: null, serial: null, assetId: null, items: [], photoCaptions: [] }], technicianName: "Marcus", agreementNumber: null, signoff: null, pdfSha256: null };

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue({ status: "member", role: "admin", userId: "u1", email: "a@example.test", orgId: "o1", orgName: "Org" });
  reportModules.mockResolvedValue(["technical_reports"]);
  getReport.mockResolvedValue(report);
  logReportExport.mockResolvedValue(true);
});

describe("report export", () => {
  test("JSON is schema 1, named after the report, and the export is logged", async () => {
    const response = await call();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="TR-0007-v2.json"');
    expect(JSON.parse(await response.text())).toMatchObject({ schema: 1, report: "TR-0007", version: 2 });
    expect(logReportExport).toHaveBeenCalledWith(ID);
  });

  test("CSV neutralises a cell that starts like a formula", async () => {
    const response = await call("?format=csv");
    expect(response.headers.get("Content-Type")).toContain("text/csv");
    expect(await response.text()).toContain("'=cmd");
  });

  test("no file for a draft, a technician, an estimator, a company without the module, a bad id or a bad format; nothing is logged", async () => {
    getReport.mockResolvedValueOnce({ ...report, status: "draft" });
    expect((await call()).status).toBe(404);
    currentMember.mockResolvedValueOnce({ status: "member", role: "technician", userId: "u1", email: "t@example.test", orgId: "o1", orgName: "Org" });
    expect((await call()).status).toBe(404);
    currentMember.mockResolvedValueOnce({ status: "member", role: "estimator", userId: "u1", email: "e@example.test", orgId: "o1", orgName: "Org" });
    expect((await call()).status).toBe(404);
    reportModules.mockResolvedValueOnce([]);
    expect((await call()).status).toBe(404);
    expect((await call("", "not-a-uuid")).status).toBe(404);
    expect((await call("?format=xml")).status).toBe(400);
    expect(logReportExport).not.toHaveBeenCalled();
  });

  test("a signed-out visitor goes to sign in, and a failed log gives no file", async () => {
    currentMember.mockResolvedValueOnce({ status: "signed_out" });
    expect((await call()).status).toBe(307);
    logReportExport.mockResolvedValueOnce(false);
    expect((await call()).status).toBe(503);
  });
});
