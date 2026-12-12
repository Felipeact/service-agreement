import { beforeEach, describe, expect, test, vi } from "vitest";

const currentMember = vi.fn();
const reportModules = vi.fn();
const addReportPhoto = vi.fn();
const removeReportPhoto = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, addReportPhoto, removeReportPhoto }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const { uploadPhotoAction, removePhotoAction } = await import("./photos");
const member = (role: string) => ({ status: "member", userId: "u1", email: "t@example.test", orgId: "o1", orgName: "Org", role });
const REPORT = "22222222-2222-4222-8222-222222222222";
const UNIT = "33333333-3333-4333-8333-333333333333";
const form = (over: { type?: string; size?: number; caption?: string; omit?: "photo" | "reportId" } = {}) => {
  const data = new FormData();
  data.set("reportId", over.omit === "reportId" ? "nope" : REPORT);
  data.set("unitId", UNIT);
  data.set("caption", over.caption ?? "Cracked belt");
  if (over.omit !== "photo") data.set("photo", new Blob([new Uint8Array(over.size ?? 100)], { type: over.type ?? "image/jpeg" }));
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue(member("technician"));
  reportModules.mockResolvedValue(["technical_reports"]);
  addReportPhoto.mockResolvedValue({ ok: true, photo: {} });
  removeReportPhoto.mockResolvedValue({ ok: true });
});

describe("uploadPhotoAction", () => {
  test("stores a valid photo with a tidy caption and a fresh id", async () => {
    expect(await uploadPhotoAction(form({ caption: "  Cracked \n belt " }))).toEqual({ success: true, message: "Photo added." });
    expect(addReportPhoto).toHaveBeenCalledWith(expect.objectContaining({ reportId: REPORT, unitId: UNIT, caption: "Cracked belt", contentType: "image/jpeg", photoId: expect.stringMatching(/^[0-9a-f-]{36}$/) }));
  });

  test("refuses signed out, an estimator and a company without the module", async () => {
    currentMember.mockResolvedValueOnce({ status: "signed_out" });
    expect((await uploadPhotoAction(form())).success).toBe(false);
    currentMember.mockResolvedValueOnce(member("estimator"));
    expect((await uploadPhotoAction(form())).success).toBe(false);
    reportModules.mockResolvedValueOnce([]);
    expect((await uploadPhotoAction(form())).success).toBe(false);
    expect(addReportPhoto).not.toHaveBeenCalled();
  });

  test("refuses bad ids, a missing file, another type and a file over 10 MB", async () => {
    expect((await uploadPhotoAction(form({ omit: "reportId" }))).success).toBe(false);
    expect((await uploadPhotoAction(form({ omit: "photo" }))).success).toBe(false);
    expect((await uploadPhotoAction(form({ type: "image/heic" }))).success).toBe(false);
    expect((await uploadPhotoAction(form({ size: 10 * 1024 * 1024 + 1 }))).success).toBe(false);
    expect(addReportPhoto).not.toHaveBeenCalled();
  });

  test("says why the store refused", async () => {
    addReportPhoto.mockResolvedValueOnce({ ok: false, reason: "too_many" });
    expect(await uploadPhotoAction(form())).toMatchObject({ success: false, message: expect.stringContaining("up to 20") });
    addReportPhoto.mockResolvedValueOnce({ ok: false, reason: "locked" });
    expect(await uploadPhotoAction(form())).toMatchObject({ success: false, message: expect.stringContaining("already sent") });
  });
});

describe("removePhotoAction", () => {
  test("removes by id, and refuses a bad id or a refusal from the store", async () => {
    expect((await removePhotoAction(REPORT, UNIT)).success).toBe(true);
    expect(removeReportPhoto).toHaveBeenCalledWith(UNIT);
    expect((await removePhotoAction("x", UNIT)).success).toBe(false);
    removeReportPhoto.mockResolvedValueOnce({ ok: false, reason: "locked" });
    expect((await removePhotoAction(REPORT, UNIT)).success).toBe(false);
  });
});
