import { beforeEach, describe, expect, test, vi } from "vitest";

const currentMember = vi.fn();
const reportModules = vi.fn();
const transcribeDictation = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, transcribeDictation }) }));

const { dictateAction } = await import("./dictate");
const member = (role: string) => ({ status: "member", userId: "u1", email: "t@example.test", orgId: "o1", orgName: "Org", role });
const form = (blob?: Blob) => { const data = new FormData(); if (blob) data.set("audio", blob); return data; };
const clip = (type = "audio/webm", size = 100) => new Blob([new Uint8Array(size)], { type });

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue(member("technician"));
  reportModules.mockResolvedValue(["technical_reports"]);
});

describe("dictateAction", () => {
  test("returns the transcript and sends only the audio", async () => {
    transcribeDictation.mockResolvedValueOnce({ ok: true, text: "Replaced two filters." });
    expect(await dictateAction(form(clip("audio/webm;codecs=opus")))).toEqual({ success: true, text: "Replaced two filters." });
    expect(transcribeDictation).toHaveBeenCalledWith({ bytes: expect.any(Uint8Array), mime: "audio/webm;codecs=opus" });
  });

  test("refuses signed out, an estimator and a company without the module, without calling the speech service", async () => {
    currentMember.mockResolvedValueOnce({ status: "signed_out" });
    expect((await dictateAction(form(clip()))).success).toBe(false);
    currentMember.mockResolvedValueOnce(member("estimator"));
    expect((await dictateAction(form(clip()))).success).toBe(false);
    reportModules.mockResolvedValueOnce([]);
    expect((await dictateAction(form(clip()))).success).toBe(false);
    expect(transcribeDictation).not.toHaveBeenCalled();
  });

  test("refuses a missing, empty, oversized or non-audio file", async () => {
    expect((await dictateAction(form())).success).toBe(false);
    expect((await dictateAction(form(clip("audio/webm", 0)))).success).toBe(false);
    expect((await dictateAction(form(clip("audio/webm", 4 * 1024 * 1024 + 1)))).success).toBe(false);
    expect((await dictateAction(form(clip("text/html")))).success).toBe(false);
    expect(transcribeDictation).not.toHaveBeenCalled();
  });

  test("tells the technician when nothing was heard or the service is down", async () => {
    transcribeDictation.mockResolvedValueOnce({ ok: false, code: "no_speech" });
    expect(await dictateAction(form(clip()))).toMatchObject({ success: false, message: expect.stringContaining("No speech") });
    transcribeDictation.mockResolvedValueOnce({ ok: false, code: "unavailable" });
    expect(await dictateAction(form(clip()))).toMatchObject({ success: false, message: expect.stringContaining("type instead") });
  });
});
