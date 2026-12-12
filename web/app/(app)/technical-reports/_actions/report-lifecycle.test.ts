import { beforeEach, describe, expect, test, vi } from "vitest";

const currentMember = vi.fn();
const reportModules = vi.fn();
const getReport = vi.fn();
const sendReport = vi.fn();
const createReportVersion = vi.fn();
const uploadReportSignature = vi.fn();
const attachReportSignature = vi.fn();
const discardReportSignature = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, sendReport, createReportVersion, getReport, uploadReportSignature, attachReportSignature, discardReportSignature }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const deliverConfirmLink = vi.fn();
vi.mock("./deliver-link", () => ({ deliverConfirmLink }));

const { sendReportAction, sendSignedReportAction, createVersionAction, resendConfirmLinkAction } = await import("./report-lifecycle");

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

describe("sendSignedReportAction", () => {
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...new Array(200).fill(1)]);
  const form = (over: { png?: Uint8Array | null; name?: string; role?: string } = {}) => {
    const data = new FormData();
    if (over.png !== null) data.set("signature", new Blob([new Uint8Array(over.png ?? PNG)], { type: "image/png" }));
    data.set("signoffName", over.name ?? "Dana Kerr");
    data.set("signoffRole", over.role ?? "Facilities");
    return data;
  };

  beforeEach(() => {
    uploadReportSignature.mockResolvedValue({ ok: true, path: "o/r/f.png" });
    attachReportSignature.mockResolvedValue({ ok: true });
    sendReport.mockResolvedValue({ ok: true, status: "signed_on_site" });
  });

  test("stores the image while a draft, sends on site with the name, then records the image", async () => {
    const result = await sendSignedReportAction(ID, form());
    expect(result).toMatchObject({ success: true, message: "Report sent." });
    expect(sendReport).toHaveBeenCalledWith(ID, "on_site", "Dana Kerr", "Facilities");
    expect(uploadReportSignature).toHaveBeenCalledWith(ID, expect.stringMatching(/^[0-9a-f-]{36}$/), expect.any(Uint8Array));
    expect(attachReportSignature).toHaveBeenCalledWith(ID, "o/r/f.png");
    expect(uploadReportSignature.mock.invocationCallOrder[0]).toBeLessThan(sendReport.mock.invocationCallOrder[0]!);
    expect(sendReport.mock.invocationCallOrder[0]).toBeLessThan(attachReportSignature.mock.invocationCallOrder[0]!);
  });

  test("throws the image away when the send is refused, and records nothing", async () => {
    sendReport.mockResolvedValueOnce({ ok: false, reason: "not_ready", hint: "unanswered_items" });
    const result = await sendSignedReportAction(ID, form());
    expect(result).toMatchObject({ success: false, message: expect.stringContaining("unanswered") });
    expect(discardReportSignature).toHaveBeenCalledWith("o/r/f.png");
    expect(attachReportSignature).not.toHaveBeenCalled();
  });

  test("still reports the send, and says the image was not saved, when recording it fails", async () => {
    attachReportSignature.mockResolvedValueOnce({ ok: false, reason: "unavailable" });
    expect(await sendSignedReportAction(ID, form())).toMatchObject({ success: true, message: expect.stringContaining("signature image could not be saved") });
  });

  test("refuses no image, a file that is not a PNG, an oversize file, no name, an estimator and a bad id, before storing anything", async () => {
    expect((await sendSignedReportAction(ID, form({ png: null }))).success).toBe(false);
    expect((await sendSignedReportAction(ID, form({ png: new Uint8Array(200).fill(7) }))).success).toBe(false);
    expect((await sendSignedReportAction(ID, form({ png: new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...new Array(301 * 1024).fill(1)]) }))).success).toBe(false);
    expect((await sendSignedReportAction(ID, form({ name: "  " }))).success).toBe(false);
    currentMember.mockResolvedValueOnce(member("estimator"));
    expect((await sendSignedReportAction(ID, form())).success).toBe(false);
    expect((await sendSignedReportAction("nope", form())).success).toBe(false);
    expect(uploadReportSignature).not.toHaveBeenCalled();
  });
});
