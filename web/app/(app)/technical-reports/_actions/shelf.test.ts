import { beforeEach, describe, expect, test, vi } from "vitest";

const currentMember = vi.fn();
const reportModules = vi.fn();
const getReport = vi.fn();
const deleteDraftReport = vi.fn();
const archiveReport = vi.fn();
const restoreReport = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, getReport, deleteDraftReport, archiveReport, restoreReport }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { deleteDraftAction, archiveReportAction, restoreReportAction } = await import("./shelf");

const ID = "11111111-1111-4111-8111-111111111111";
const member = (role: string, userId = "u1") => ({ status: "member", userId, email: "m@example.test", orgId: "o1", orgName: "Org", role });
const report = (status: string, authorId = "u1") => ({ id: ID, status, authorId });

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue(member("technician"));
  reportModules.mockResolvedValue(["technical_reports"]);
  deleteDraftReport.mockResolvedValue({ ok: true });
  archiveReport.mockResolvedValue({ ok: true });
  restoreReport.mockResolvedValue({ ok: true });
});

describe("deleteDraftAction (SP-19: drafts are deleted for real)", () => {
  test("a technician deletes their own draft", async () => {
    getReport.mockResolvedValue(report("draft"));
    expect(await deleteDraftAction(ID)).toEqual({ success: true, message: "Draft deleted." });
    expect(deleteDraftReport).toHaveBeenCalledWith(ID);
  });

  test("never deletes a finished report, someone else's draft for a technician, or a bad id", async () => {
    getReport.mockResolvedValue(report("sent"));
    expect((await deleteDraftAction(ID)).success).toBe(false);
    getReport.mockResolvedValue(report("draft", "someone-else"));
    expect((await deleteDraftAction(ID)).success).toBe(false);
    expect((await deleteDraftAction("nope")).success).toBe(false);
    expect(deleteDraftReport).not.toHaveBeenCalled();
  });

  test("an owner deletes any draft in the company", async () => {
    currentMember.mockResolvedValue(member("owner", "boss"));
    getReport.mockResolvedValue(report("draft", "someone-else"));
    expect((await deleteDraftAction(ID)).success).toBe(true);
  });
});

describe("archiveReportAction and restoreReportAction (finished reports are archived)", () => {
  test("archives a finished report and restores it", async () => {
    getReport.mockResolvedValue(report("sent"));
    expect(await archiveReportAction(ID)).toEqual({ success: true, message: "Report archived." });
    expect(await restoreReportAction(ID)).toEqual({ success: true, message: "Report restored." });
  });

  test("refuses a draft, and says so plainly before the archive migration is applied", async () => {
    getReport.mockResolvedValue(report("draft"));
    expect((await archiveReportAction(ID)).success).toBe(false);
    expect(archiveReport).not.toHaveBeenCalled();
    getReport.mockResolvedValue(report("sent"));
    archiveReport.mockResolvedValueOnce({ ok: false, reason: "not_set_up" });
    expect(await archiveReportAction(ID)).toEqual({ success: false, message: "Archiving isn't switched on yet. Ask your account owner." });
  });

  test("an estimator can do nothing", async () => {
    currentMember.mockResolvedValue(member("estimator"));
    getReport.mockResolvedValue(report("sent"));
    expect((await archiveReportAction(ID)).success).toBe(false);
    expect((await restoreReportAction(ID)).success).toBe(false);
  });
});
