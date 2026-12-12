import { beforeEach, describe, expect, test, vi } from "vitest";

const currentMember = vi.fn();
const reportModules = vi.fn();
const reportContractOptions = vi.fn();
const reportContractPrefill = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, reportContractOptions, reportContractPrefill }) }));

const { searchContractsAction, loadPrefillAction } = await import("./contract-prefill");

const ID = "11111111-1111-4111-8111-111111111111";
const member = (role: string) => ({ status: "member", userId: "u1", email: "t@example.test", orgId: "o1", orgName: "Org", role });

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue(member("technician"));
  reportModules.mockResolvedValue(["technical_reports"]);
});

describe("contract search and prefill", () => {
  test("refuses signed out, an estimator and a company without the module before touching the database", async () => {
    currentMember.mockResolvedValueOnce({ status: "signed_out" });
    expect((await searchContractsAction("x")).success).toBe(false);
    currentMember.mockResolvedValueOnce(member("estimator"));
    expect((await searchContractsAction("x")).success).toBe(false);
    reportModules.mockResolvedValueOnce([]);
    expect((await loadPrefillAction(ID, "2026-12-11")).success).toBe(false);
    expect(reportContractOptions).not.toHaveBeenCalled();
    expect(reportContractPrefill).not.toHaveBeenCalled();
  });

  test("search trims the query to 100 characters and reports a failed read as a message", async () => {
    reportContractOptions.mockResolvedValueOnce([]);
    await searchContractsAction("a".repeat(300));
    expect(reportContractOptions).toHaveBeenCalledWith("a".repeat(100));
    reportContractOptions.mockRejectedValueOnce(new Error("down"));
    expect((await searchContractsAction("x")).success).toBe(false);
  });

  test("prefill needs a real id and date, then builds the draft for the month of the work", async () => {
    expect((await loadPrefillAction("nope", "2026-12-11")).success).toBe(false);
    expect((await loadPrefillAction(ID, "2026-13-11")).success).toBe(false);
    reportContractPrefill.mockResolvedValueOnce({
      agreementId: ID, agreementNumber: null, customerId: "c", customerName: "Tidewater", siteId: "s", siteName: null, siteAddress: "1 Rd", clientEmail: null,
      units: [{ assetId: "x", tag: "RTU-3", type: "Rooftop unit", model: null, tasks: [{ description: "Coil", visitMonths: [4] }, { description: "Filters", visitMonths: null }] }],
    });
    const loaded = await loadPrefillAction(ID, "2026-12-11");
    expect(loaded.success && loaded.draft.units[0].items.map((item) => item.description)).toEqual(["Filters"]);
    reportContractPrefill.mockResolvedValueOnce(null);
    expect(await loadPrefillAction(ID, "2026-12-11")).toEqual({ success: false, message: "That contract could not be found." });
  });
});
