import { beforeEach, describe, expect, test, vi } from "vitest";

const currentMember = vi.fn();
const reportModules = vi.fn();
const tidyReportDescription = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, tidyReportDescription }) }));

const { tidyDescriptionAction } = await import("./tidy-description");
const member = (role: string) => ({ status: "member", userId: "u1", email: "t@example.test", orgId: "o1", orgName: "Org", role });
const NOTES = "changed filters on 3 and 4, belt on 3 cracked";

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue(member("technician"));
  reportModules.mockResolvedValue(["technical_reports"]);
});

describe("tidyDescriptionAction", () => {
  test("returns the proposal when every number is kept, and sends the notes alone", async () => {
    tidyReportDescription.mockResolvedValueOnce({ ok: true, text: "The filters on units 3 and 4 were replaced. The belt on unit 3 is cracked." });
    expect(await tidyDescriptionAction(NOTES)).toEqual({ success: true, text: "The filters on units 3 and 4 were replaced. The belt on unit 3 is cracked." });
    expect(tidyReportDescription).toHaveBeenCalledWith(NOTES);
  });

  test("drops a proposal that adds or changes a number, and says the words are unchanged", async () => {
    tidyReportDescription.mockResolvedValueOnce({ ok: true, text: "Filters on 3, 4 and 5 were replaced." });
    const result = await tidyDescriptionAction(NOTES);
    expect(result.success).toBe(false);
    expect(result.success === false && result.message).toContain("changed your numbers");
  });

  test("refuses signed out, an estimator, a company without the module, thin notes and over-long notes, without calling the AI", async () => {
    currentMember.mockResolvedValueOnce({ status: "signed_out" });
    expect((await tidyDescriptionAction(NOTES)).success).toBe(false);
    currentMember.mockResolvedValueOnce(member("estimator"));
    expect((await tidyDescriptionAction(NOTES)).success).toBe(false);
    reportModules.mockResolvedValueOnce([]);
    expect((await tidyDescriptionAction(NOTES)).success).toBe(false);
    expect((await tidyDescriptionAction("short")).success).toBe(false);
    expect((await tidyDescriptionAction("a".repeat(4001))).success).toBe(false);
    expect((await tidyDescriptionAction(42)).success).toBe(false);
    expect(tidyReportDescription).not.toHaveBeenCalled();
  });

  test("an unavailable AI leaves the technician's words alone", async () => {
    tidyReportDescription.mockResolvedValueOnce({ ok: false, code: "unavailable" });
    expect(await tidyDescriptionAction(NOTES)).toEqual({ success: false, message: "The suggestion is not available right now. Your words are unchanged." });
  });
});
