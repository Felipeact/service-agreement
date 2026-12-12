import { beforeEach, describe, expect, test, vi } from "vitest";

const currentMember = vi.fn();
const reportModules = vi.fn();
const redactReport = vi.fn();
const setReportRetentionYears = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, redactReport, setReportRetentionYears }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { redactReportAction, setRetentionYearsAction } = await import("./redact");
const ID = "22222222-2222-4222-8222-222222222222";
const member = (role: string) => ({ status: "member", userId: "u1", email: "a@example.test", orgId: "o1", orgName: "Org", role });

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue(member("admin"));
  reportModules.mockResolvedValue(["technical_reports"]);
  redactReport.mockResolvedValue({ ok: true });
  setReportRetentionYears.mockResolvedValue({ ok: true });
});

describe("redactReportAction", () => {
  test("removes personal data for an owner or admin with a reason", async () => {
    expect(await redactReportAction(ID, "  Client asked for removal ")).toEqual({ success: true, message: "Personal data removed." });
    expect(redactReport).toHaveBeenCalledWith(ID, "Client asked for removal");
    currentMember.mockResolvedValueOnce(member("owner"));
    expect((await redactReportAction(ID, "Past retention")).success).toBe(true);
  });

  test("refuses a technician, an estimator, signed out and a company without the module, without calling the database", async () => {
    currentMember.mockResolvedValueOnce(member("technician"));
    expect((await redactReportAction(ID, "Reason")).success).toBe(false);
    currentMember.mockResolvedValueOnce(member("estimator"));
    expect((await redactReportAction(ID, "Reason")).success).toBe(false);
    currentMember.mockResolvedValueOnce({ status: "signed_out" });
    expect((await redactReportAction(ID, "Reason")).success).toBe(false);
    reportModules.mockResolvedValueOnce([]);
    expect((await redactReportAction(ID, "Reason")).success).toBe(false);
    expect(redactReport).not.toHaveBeenCalled();
  });

  test("refuses a bad id and a missing or too long reason", async () => {
    expect((await redactReportAction("nope", "Reason")).success).toBe(false);
    expect((await redactReportAction(ID, "ab")).success).toBe(false);
    expect((await redactReportAction(ID, "a".repeat(501))).success).toBe(false);
    expect(redactReport).not.toHaveBeenCalled();
  });

  test("says why the database refused", async () => {
    redactReport.mockResolvedValueOnce({ ok: false, reason: "already" });
    expect(await redactReportAction(ID, "Reason")).toMatchObject({ success: false, message: expect.stringContaining("already removed") });
    redactReport.mockResolvedValueOnce({ ok: false, reason: "invalid" });
    expect(await redactReportAction(ID, "Reason")).toMatchObject({ success: false, message: expect.stringContaining("draft") });
  });
});

describe("setRetentionYearsAction", () => {
  test("saves a valid period for the member's own company", async () => {
    expect(await setRetentionYearsAction("10")).toEqual({ success: true, message: "Retention period set to 10 years." });
    expect(setReportRetentionYears).toHaveBeenCalledWith("o1", 10);
    expect(await setRetentionYearsAction(1)).toEqual({ success: true, message: "Retention period set to 1 year." });
  });

  test("refuses a period outside 1 to 15, a technician and a company without the module, without saving", async () => {
    expect((await setRetentionYearsAction(0)).success).toBe(false);
    expect((await setRetentionYearsAction(16)).success).toBe(false);
    currentMember.mockResolvedValueOnce(member("technician"));
    expect((await setRetentionYearsAction(7)).success).toBe(false);
    reportModules.mockResolvedValueOnce([]);
    expect((await setRetentionYearsAction(7)).success).toBe(false);
    expect(setReportRetentionYears).not.toHaveBeenCalled();
  });

  test("says so when the database refuses", async () => {
    setReportRetentionYears.mockResolvedValueOnce({ ok: false, reason: "forbidden" });
    expect((await setRetentionYearsAction(7)).success).toBe(false);
  });
});
