import { beforeEach, describe, expect, test, vi } from "vitest";

const currentMember = vi.fn();
const reportModules = vi.fn();
const reportPdf = vi.fn();
const logReportExport = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, reportPdf, logReportExport }) }));

const { GET } = await import("./route");
const ID = "22222222-2222-4222-8222-222222222222";
const call = (id = ID) => GET(new Request(`http://localhost/technical-reports/${id}/pdf`) as never, { params: Promise.resolve({ id }) });
const member = (role: string) => ({ status: "member", userId: "u1", email: "a@example.test", orgId: "o1", orgName: "Org", role });

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue(member("owner"));
  reportModules.mockResolvedValue(["technical_reports"]);
  reportPdf.mockResolvedValue({ ok: true, bytes: new Uint8Array([37, 80, 68, 70]), name: "TR-0007-v1.pdf" });
  logReportExport.mockResolvedValue(true);
});

describe("GET /technical-reports/[id]/pdf", () => {
  test("returns the PDF as a private attachment and records the download", async () => {
    const response = await call();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="TR-0007-v1.pdf"');
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(logReportExport).toHaveBeenCalledWith(ID);
  });

  test("gives nothing to a technician, an estimator, a company without the module, or a bad id, and never draws the file", async () => {
    currentMember.mockResolvedValueOnce(member("technician"));
    expect((await call()).status).toBe(404);
    currentMember.mockResolvedValueOnce(member("estimator"));
    expect((await call()).status).toBe(404);
    reportModules.mockResolvedValueOnce([]);
    expect((await call()).status).toBe(404);
    expect((await call("nope")).status).toBe(404);
    expect(reportPdf).not.toHaveBeenCalled();
  });

  test("sends a signed-out visitor to sign in", async () => {
    currentMember.mockResolvedValueOnce({ status: "signed_out" });
    const response = await call();
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/login");
  });

  test("404 for a draft or missing report, 503 when the file cannot be produced or the audit cannot be written", async () => {
    reportPdf.mockResolvedValueOnce({ ok: false, reason: "not_found" });
    expect((await call()).status).toBe(404);
    reportPdf.mockResolvedValueOnce({ ok: false, reason: "mismatch" });
    expect((await call()).status).toBe(503);
    logReportExport.mockResolvedValueOnce(false);
    expect((await call()).status).toBe(503);
  });
});
