import { beforeEach, describe, expect, test, vi } from "vitest";

const currentMember = vi.fn();
const reportModules = vi.fn();
const getReport = vi.fn();
const sendReport = vi.fn();
const createReportVersion = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, sendReport, createReportVersion, getReport }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const deliverConfirmLink = vi.fn();
vi.mock("./deliver-link", () => ({ deliverConfirmLink }));

const { sendReportAction, createVersionAction, resendConfirmLinkAction } = await import("./report-lifecycle");

const ID = "11111111-1111-4111-8111-111111111111";
const member = (role: string) => ({ status: "member", userId: "u1", email: "marcus.lee@example.test", orgId: "o1", orgName: "Org", role });

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue(member("technician"));
  reportModules.mockResolvedValue(["technical_reports"]);
});

describe("sendReportAction", () => {
  test("refuses a signed-out caller and a company without the module, without calling the database", async () => {
    currentMember.mockResolvedValueOnce({ status: "signed_out" });
    expect((await sendReportAction(ID, { mode: "none", signoffName: null, signoffRole: null })).success).toBe(false);
    reportModules.mockResolvedValueOnce([]);
    expect((await sendReportAction(ID, { mode: "none", signoffName: null, signoffRole: null })).success).toBe(false);
    expect(sendReport).not.toHaveBeenCalled();
  });

  test("refuses an estimator and a malformed id or mode", async () => {
    currentMember.mockResolvedValueOnce(member("estimator"));
    expect((await sendReportAction(ID, { mode: "none", signoffName: null, signoffRole: null })).success).toBe(false);
    expect((await sendReportAction("not-an-id", { mode: "none", signoffName: null, signoffRole: null })).success).toBe(false);
    expect((await sendReportAction(ID, { mode: "fax", signoffName: null, signoffRole: null })).success).toBe(false);
    expect(sendReport).not.toHaveBeenCalled();
  });

  test("an on-site sign-off needs a name, and the name is dropped for the other modes", async () => {
    expect(await sendReportAction(ID, { mode: "on_site", signoffName: null, signoffRole: null })).toEqual({ success: false, message: "Enter the name of the person who signed." });
    sendReport.mockResolvedValue({ ok: true, status: "sent" });
    await sendReportAction(ID, { mode: "link", signoffName: "Dana", signoffRole: "Manager" });
    expect(sendReport).toHaveBeenCalledWith(ID, "link", null, null);
    await sendReportAction(ID, { mode: "on_site", signoffName: "Dana", signoffRole: "" });
    expect(sendReport).toHaveBeenLastCalledWith(ID, "on_site", "Dana", null);
  });

  test("says what the database found missing, and that a sent report is locked", async () => {
    sendReport.mockResolvedValueOnce({ ok: false, reason: "not_ready", hint: "unanswered_items" });
    expect(await sendReportAction(ID, { mode: "none", signoffName: null, signoffRole: null })).toEqual({ success: false, message: "Some checklist items are still unanswered." });
    sendReport.mockResolvedValueOnce({ ok: false, reason: "locked", hint: "report_locked" });
    expect((await sendReportAction(ID, { mode: "none", signoffName: null, signoffRole: null })).success).toBe(false);
    sendReport.mockResolvedValueOnce({ ok: true, status: "sent" });
    expect(await sendReportAction(ID, { mode: "none", signoffName: null, signoffRole: null })).toEqual({ success: true, id: ID, message: "Report sent." });
  });
});

describe("createVersionAction", () => {
  test("starts a correction under the given name and falls back to the email when it is empty", async () => {
    createReportVersion.mockResolvedValue({ ok: true, id: "22222222-2222-4222-8222-222222222222" });
    expect((await createVersionAction(ID, "Marcus Lee")).success).toBe(true);
    expect(createReportVersion).toHaveBeenCalledWith(ID, "Marcus Lee");
    await createVersionAction(ID, "   ");
    expect(createReportVersion).toHaveBeenLastCalledWith(ID, "marcus.lee@example.test");
  });

  test("reports a newer version and refuses a viewer", async () => {
    createReportVersion.mockResolvedValueOnce({ ok: false, reason: "not_latest" });
    expect(await createVersionAction(ID, "A")).toEqual({ success: false, message: "A newer version of this report already exists." });
    currentMember.mockResolvedValueOnce(member("viewer"));
    expect((await createVersionAction(ID, "A")).success).toBe(false);
  });
});

describe("the confirmation link", () => {
  test("only a link-mode send delivers the email, and the message says what happened", async () => {
    sendReport.mockResolvedValue({ ok: true, status: "awaiting_confirmation" });
    deliverConfirmLink.mockResolvedValue("sent");
    const linked = await sendReportAction(ID, { mode: "link", signoffName: null, signoffRole: null });
    expect(deliverConfirmLink).toHaveBeenCalledWith(expect.anything(), ID, "Org", "marcus.lee@example.test");
    expect(linked.success && linked.message).toContain("email");
    deliverConfirmLink.mockClear();
    await sendReportAction(ID, { mode: "none", signoffName: null, signoffRole: null });
    expect(deliverConfirmLink).not.toHaveBeenCalled();
    deliverConfirmLink.mockResolvedValue("email_failed");
    const failed = await sendReportAction(ID, { mode: "link", signoffName: null, signoffRole: null });
    expect(failed.success).toBe(true);
    expect(failed.message).toContain("could not be delivered");
  });

  test("a resend only works while the report awaits the client", async () => {
    getReport.mockResolvedValueOnce({ status: "confirmed" });
    expect((await resendConfirmLinkAction(ID)).success).toBe(false);
    expect(deliverConfirmLink).not.toHaveBeenCalled();
    getReport.mockResolvedValueOnce({ status: "awaiting_confirmation" });
    deliverConfirmLink.mockResolvedValueOnce("sent");
    expect((await resendConfirmLinkAction(ID)).success).toBe(true);
    getReport.mockResolvedValueOnce({ status: "awaiting_confirmation" });
    deliverConfirmLink.mockResolvedValueOnce("link_failed");
    expect((await resendConfirmLinkAction(ID)).success).toBe(false);
  });
});
