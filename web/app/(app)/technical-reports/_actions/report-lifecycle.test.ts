import { beforeEach, describe, expect, test, vi } from "vitest";

const currentMember = vi.fn();
const reportModules = vi.fn();
const getReport = vi.fn();
const sendReport = vi.fn();
const createReportVersion = vi.fn();
const reportPdf = vi.fn();
const sendEmail = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, sendReport, createReportVersion, getReport, reportPdf, sendEmail }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const deliverConfirmLink = vi.fn();
vi.mock("./deliver-link", () => ({ deliverConfirmLink }));

const { sendReportAction, emailReportAction, createVersionAction, resendConfirmLinkAction } = await import("./report-lifecycle");

const ready = {
  id: "11111111-1111-4111-8111-111111111111", number: 7, version: 1, status: "draft", kind: "preventive_maintenance", workDate: "2026-12-11", clientName: "Tidewater", siteAddress: null,
  clientEmail: null, summary: "PM done.", description: "Replaced filters.", recommendedWork: [], technicianName: "Marcus Lee",
  units: [{ tag: "RTU-3", type: "Rooftop unit", model: null, serial: null, assetId: null, photoCaptions: [], items: [{ description: "Filters", result: "done", note: null }] }],
};
const PDF = { ok: true, bytes: new Uint8Array([37, 80, 68, 70]), name: "TR-0007-v1.pdf" };

const ID = "11111111-1111-4111-8111-111111111111";
const member = (role: string) => ({ status: "member", userId: "u1", email: "marcus.lee@example.test", orgId: "o1", orgName: "Org", role });

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue(member("technician"));
  reportModules.mockResolvedValue(["technical_reports"]);
});

describe("sendReportAction (SP-13: type the email and send, no confirmation link)", () => {
  const to = { recipients: "dana@tidewater.example, ops@tidewater.example" };
  beforeEach(() => {
    getReport.mockResolvedValue(ready);
    reportPdf.mockResolvedValue(PDF);
    sendEmail.mockResolvedValue({ ok: true, providerMessageId: "m1" });
  });

  test("refuses a signed-out caller, a company without the module and an estimator, without calling the database", async () => {
    currentMember.mockResolvedValueOnce({ status: "signed_out" });
    expect((await sendReportAction(ID, to)).success).toBe(false);
    reportModules.mockResolvedValueOnce([]);
    expect((await sendReportAction(ID, to)).success).toBe(false);
    currentMember.mockResolvedValueOnce(member("estimator"));
    expect((await sendReportAction(ID, to)).success).toBe(false);
    expect((await sendReportAction("not-an-id", to)).success).toBe(false);
    expect(sendReport).not.toHaveBeenCalled();
  });

  test("needs a typed address, and refuses one that is not an email", async () => {
    expect(await sendReportAction(ID, { recipients: " " })).toEqual({ success: false, message: "Type the client's email address." });
    expect((await sendReportAction(ID, { recipients: "dana" })).success).toBe(false);
    expect((await sendReportAction(ID, {})).success).toBe(false);
    expect(sendReport).not.toHaveBeenCalled();
  });

  test("refuses a report with a needs-work check that does not say what work is needed (SP-14)", async () => {
    getReport.mockResolvedValueOnce({ ...ready, units: [{ ...ready.units[0], items: [{ description: "Belt", result: "needs_work", note: null }] }] });
    const result = await sendReportAction(ID, to);
    expect(result.success === false && result.message).toContain('say what work is needed for "Belt"');
    expect(sendReport).not.toHaveBeenCalled();
  });

  test("sends without a sign-off and emails the PDF to every typed address", async () => {
    sendReport.mockResolvedValueOnce({ ok: true, status: "sent" });
    expect(await sendReportAction(ID, to)).toEqual({ success: true, id: ID, message: "Report sent. The client has it by email, with the PDF attached." });
    expect(sendReport).toHaveBeenCalledWith(ID, "none", null, null);
    const email = sendEmail.mock.calls[0]![0];
    expect(email.to).toEqual(["dana@tidewater.example", "ops@tidewater.example"]);
    expect(email.replyTo).toBe("marcus.lee@example.test");
    expect(email.attachments).toEqual([{ filename: "TR-0007-v1.pdf", contentBase64: "JVBERg==" }]);
  });

  test("the report stays sent when the PDF or the email fails, and says so", async () => {
    sendReport.mockResolvedValue({ ok: true, status: "sent" });
    reportPdf.mockResolvedValueOnce({ ok: false, reason: "unavailable" });
    expect(await sendReportAction(ID, to)).toMatchObject({ success: true, message: expect.stringContaining("PDF could not be made") });
    sendEmail.mockResolvedValueOnce({ ok: false, code: "unavailable" });
    expect(await sendReportAction(ID, to)).toMatchObject({ success: true, message: expect.stringContaining("email could not be delivered") });
  });

  test("says what the database found missing, and that a sent report is locked", async () => {
    sendReport.mockResolvedValueOnce({ ok: false, reason: "not_ready", hint: "unanswered_items" });
    expect(await sendReportAction(ID, to)).toEqual({ success: false, message: "Some checklist items are still unanswered." });
    sendReport.mockResolvedValueOnce({ ok: false, reason: "locked", hint: "report_locked" });
    expect((await sendReportAction(ID, to)).success).toBe(false);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("emailReportAction", () => {
  test("emails a sent report again to the addresses typed now; a draft is refused", async () => {
    reportPdf.mockResolvedValue(PDF);
    sendEmail.mockResolvedValue({ ok: true, providerMessageId: "m1" });
    getReport.mockResolvedValue({ ...ready, status: "sent" });
    expect(await emailReportAction(ID, { recipients: "boss@tidewater.example" })).toEqual({ success: true, id: ID, message: "Emailed, with the PDF attached." });
    expect(sendEmail.mock.calls[0]![0].to).toEqual(["boss@tidewater.example"]);
    getReport.mockResolvedValue(ready);
    expect((await emailReportAction(ID, { recipients: "boss@tidewater.example" })).success).toBe(false);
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

describe("the confirmation link (kept only for reports already awaiting it)", () => {
  test("sending never makes a confirmation link any more", async () => {
    getReport.mockResolvedValue(ready);
    reportPdf.mockResolvedValue(PDF);
    sendEmail.mockResolvedValue({ ok: true, providerMessageId: "m1" });
    sendReport.mockResolvedValue({ ok: true, status: "sent" });
    await sendReportAction(ID, { recipients: "dana@tidewater.example" });
    expect(deliverConfirmLink).not.toHaveBeenCalled();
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
