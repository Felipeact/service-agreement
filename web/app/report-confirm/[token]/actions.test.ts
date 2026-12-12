import { beforeEach, describe, expect, test, vi } from "vitest";
import { hashReportToken, issueReportToken } from "@/application/report-link";

const confirm = vi.fn();
vi.mock("@/composition", () => ({ getReportConfirmationContainer: () => ({ confirm }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { confirmReportAction } = await import("./actions");
const form = (name: string, role = "") => {
  const data = new FormData();
  data.set("name", name);
  data.set("role", role);
  return data;
};

beforeEach(() => vi.clearAllMocks());

describe("confirmReportAction", () => {
  test("a token of the wrong shape never reaches the database", async () => {
    expect(await confirmReportAction("short", { status: "idle" }, form("Dana"))).toEqual({ status: "error", message: "This link does not work." });
    expect(confirm).not.toHaveBeenCalled();
  });

  test("a name is required, and the database receives the hash, never the token", async () => {
    const { token } = issueReportToken();
    expect((await confirmReportAction(token, { status: "idle" }, form("  "))).status).toBe("error");
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockResolvedValueOnce("ok");
    expect(await confirmReportAction(token, { status: "idle" }, form(" Dana ", "Manager"))).toEqual({ status: "done" });
    expect(confirm).toHaveBeenCalledWith(hashReportToken(token), "Dana", "Manager");
    expect(JSON.stringify(confirm.mock.calls)).not.toContain(token);
  });

  test("each refusal reads as its own plain message", async () => {
    const { token } = issueReportToken();
    for (const [outcome, text] of [["expired", "expired"], ["used", "already confirmed"], ["invalid", "does not work"], ["unavailable", "Try again"]] as const) {
      confirm.mockResolvedValueOnce(outcome);
      const result = await confirmReportAction(token, { status: "idle" }, form("Dana"));
      expect(result.status === "error" && result.message).toContain(text);
    }
  });
});
