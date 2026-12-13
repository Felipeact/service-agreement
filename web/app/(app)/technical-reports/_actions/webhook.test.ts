import { beforeEach, describe, expect, test, vi } from "vitest";

const currentMember = vi.fn();
const reportModules = vi.fn();
const configureReportWebhook = vi.fn();
const clearReportWebhook = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, configureReportWebhook, clearReportWebhook }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { saveWebhookAction, removeWebhookAction } = await import("./webhook");
const member = (role: string) => ({ status: "member", userId: "u1", email: "o@example.test", orgId: "o1", orgName: "Org", role });

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue(member("owner"));
  reportModules.mockResolvedValue(["technical_reports"]);
});

describe("saveWebhookAction", () => {
  test("returns the address and the new secret once", async () => {
    configureReportWebhook.mockResolvedValueOnce({ success: true, url: "https://hooks.example.com/in", secret: "whsec_abc" });
    const result = await saveWebhookAction("https://hooks.example.com/in");
    expect(result).toMatchObject({ success: true, url: "https://hooks.example.com/in", secret: "whsec_abc" });
    expect(configureReportWebhook).toHaveBeenCalledWith("https://hooks.example.com/in");
  });

  test("lets an admin in and refuses everyone else, a signed-out caller and a company without the module", async () => {
    currentMember.mockResolvedValueOnce(member("admin"));
    configureReportWebhook.mockResolvedValueOnce({ success: true, url: "https://hooks.example.com/in", secret: "s" });
    expect((await saveWebhookAction("https://hooks.example.com/in")).success).toBe(true);
    for (const who of [member("technician"), member("estimator"), member("viewer"), { status: "signed_out" }]) {
      currentMember.mockResolvedValueOnce(who);
      expect((await saveWebhookAction("https://hooks.example.com/in")).success).toBe(false);
    }
    reportModules.mockResolvedValueOnce([]);
    expect((await saveWebhookAction("https://hooks.example.com/in")).success).toBe(false);
    expect(configureReportWebhook).toHaveBeenCalledTimes(1);
  });

  test("passes a refusal message through without a secret", async () => {
    configureReportWebhook.mockResolvedValueOnce({ success: false, message: "That address is on a private network. Use a public address." });
    const result = await saveWebhookAction("https://localhost/in");
    expect(result).toEqual({ success: false, message: "That address is on a private network. Use a public address." });
  });

  test("an unexpected failure is a plain message", async () => {
    configureReportWebhook.mockRejectedValueOnce(new Error("db down"));
    const result = await saveWebhookAction("https://hooks.example.com/in");
    expect(result.success).toBe(false);
    expect(JSON.stringify(result)).not.toContain("db down");
  });
});

describe("removeWebhookAction", () => {
  test("removes the address and shows no secret", async () => {
    clearReportWebhook.mockResolvedValueOnce({ ok: true });
    expect(await removeWebhookAction()).toMatchObject({ success: true, url: null, secret: null });
  });

  test("only an owner or admin can remove it", async () => {
    currentMember.mockResolvedValueOnce(member("technician"));
    expect((await removeWebhookAction()).success).toBe(false);
    expect(clearReportWebhook).not.toHaveBeenCalled();
  });

  test("reports a refusal or a failure from the store", async () => {
    clearReportWebhook.mockResolvedValueOnce({ ok: false, reason: "forbidden" });
    expect((await removeWebhookAction()).success).toBe(false);
    clearReportWebhook.mockResolvedValueOnce({ ok: false, reason: "unavailable" });
    expect((await removeWebhookAction()).success).toBe(false);
  });
});
