import { beforeEach, describe, expect, test, vi } from "vitest";
import { blankAssistantDraft } from "@/domain/technical-reports/assistant";

const currentMember = vi.fn();
const reportModules = vi.fn();
const startAssistant = vi.fn();
const assistantTurn = vi.fn();
const speakAssistant = vi.fn();
const readNameplate = vi.fn();
const endAssistant = vi.fn();
const writeUpConversation = vi.fn();
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, reportModules, startAssistant, assistantTurn, speakAssistant, readNameplate, endAssistant, writeUpConversation }) }));

const { endAssistantAction, writeUpConversationAction, readNameplateAction, assistantTurnAction, speakAssistantAction, startAssistantAction } = await import("./assistant");
const member = (role: string) => ({ status: "member", userId: "u1", email: "t@example.test", orgId: "o1", orgName: "Org", role });
const input = { draft: blankAssistantDraft(), turns: [{ role: "technician", text: "RTU-3 at Maple" }] };

beforeEach(() => {
  vi.clearAllMocks();
  currentMember.mockResolvedValue(member("technician"));
  reportModules.mockResolvedValue(["technical_reports"]);
});

describe("who may use the assistant", () => {
  test("refuses signed out, an estimator and a company without the module, and never reaches the AI, the voice or the token", async () => {
    for (const setup of [() => currentMember.mockResolvedValueOnce({ status: "signed_out" }), () => currentMember.mockResolvedValueOnce(member("estimator")), () => reportModules.mockResolvedValueOnce([])]) {
      setup();
      expect((await startAssistantAction()).success).toBe(false);
      setup();
      expect((await assistantTurnAction(input)).success).toBe(false);
      setup();
      expect((await speakAssistantAction("Hi")).success).toBe(false);
    }
    expect(startAssistant).not.toHaveBeenCalled();
    expect(assistantTurn).not.toHaveBeenCalled();
    expect(speakAssistant).not.toHaveBeenCalled();
  });
});

describe("startAssistantAction", () => {
  test("gives the phone the pass and the session length, nothing else", async () => {
    startAssistant.mockResolvedValueOnce({ ok: true, token: "t", expiresInSeconds: 60, maxSessionSeconds: 1200, remainingSeconds: 0 });
    expect(await startAssistantAction()).toEqual({ success: true, token: "t", maxSessionSeconds: 1200, remainingSeconds: 0 });
  });

  test("says it is not available, and offers writing by hand, when no pass could be made", async () => {
    startAssistant.mockResolvedValueOnce({ ok: false });
    const result = await startAssistantAction();
    expect(result.success === false && result.message).toContain("write the report by hand");
  });
});

describe("assistantTurnAction", () => {
  test("returns the reply and the proposed draft", async () => {
    assistantTurn.mockResolvedValueOnce({ ok: true, reply: "Got it.", draft: blankAssistantDraft(), changed: false });
    expect(await assistantTurnAction(input)).toEqual({ success: true, reply: "Got it.", draft: blankAssistantDraft() });
    expect(assistantTurn).toHaveBeenCalledWith(input.draft, input.turns);
  });

  test("rejects a malformed draft, an unknown role, no turns and over-long text before the AI is called", async () => {
    expect((await assistantTurnAction({ ...input, draft: { ...input.draft, kind: "invoice" } })).success).toBe(false);
    expect((await assistantTurnAction({ ...input, turns: [{ role: "system", text: "x" }] })).success).toBe(false);
    expect((await assistantTurnAction({ ...input, turns: [] })).success).toBe(false);
    expect((await assistantTurnAction({ ...input, turns: [{ role: "technician", text: "a".repeat(1501) }] })).success).toBe(false);
    expect((await assistantTurnAction("nope")).success).toBe(false);
    expect(assistantTurn).not.toHaveBeenCalled();
  });

  test("says so when the assistant could not answer", async () => {
    assistantTurn.mockResolvedValueOnce({ ok: false });
    expect((await assistantTurnAction(input)).success).toBe(false);
  });
});

describe("speakAssistantAction", () => {
  test("returns the voice as base64 audio", async () => {
    speakAssistant.mockResolvedValueOnce({ ok: true, audio: new Uint8Array([1, 2, 3]), mime: "audio/mpeg" });
    expect(await speakAssistantAction("Hello")).toEqual({ success: true, audio: "AQID", mime: "audio/mpeg" });
  });

  test("refuses empty or over-long text, and says the words are on screen when the voice is down", async () => {
    expect((await speakAssistantAction("  ")).success).toBe(false);
    expect((await speakAssistantAction("a".repeat(601))).success).toBe(false);
    speakAssistant.mockResolvedValueOnce({ ok: false });
    const result = await speakAssistantAction("Hello");
    expect(result.success === false && result.message).toContain("on screen");
  });
});

describe("readNameplateAction", () => {
  const photo = { mime: "image/jpeg", base64: "AAAA" };
  test("refuses a stranger, a bad picture and a non-image type before the AI is reached", async () => {
    currentMember.mockResolvedValueOnce(member("estimator"));
    expect((await readNameplateAction(photo)).success).toBe(false);
    expect((await readNameplateAction({ mime: "application/pdf", base64: "AAAA" })).success).toBe(false);
    expect((await readNameplateAction({ mime: "image/jpeg", base64: "not base64!" })).success).toBe(false);
    expect(readNameplate).not.toHaveBeenCalled();
  });

  test("returns the proposed plate, or a plain message when it could not be read", async () => {
    readNameplate.mockResolvedValueOnce({ ok: true, plate: { make: "Carrier", model: "48T", serial: "" } });
    expect(await readNameplateAction(photo)).toEqual({ success: true, make: "Carrier", model: "48T", serial: "" });
    readNameplate.mockResolvedValueOnce({ ok: false, reason: "unreadable" });
    expect((await readNameplateAction(photo)).success).toBe(false);
  });
});

describe("the daily time", () => {
  test("says so when today's time is used up", async () => {
    startAssistant.mockResolvedValueOnce({ ok: false, reason: "exhausted" });
    const result = await startAssistantAction();
    expect(result.success).toBe(false);
    if (!result.success) expect(result.message).toContain("today's 20 minutes");
  });

  test("gives back unused seconds, only for a member and only sane numbers", async () => {
    await endAssistantAction(300);
    expect(endAssistant).toHaveBeenCalledWith(300);
    await endAssistantAction(-1);
    await endAssistantAction(99999);
    await endAssistantAction("5");
    expect(endAssistant).toHaveBeenCalledTimes(1);
    currentMember.mockResolvedValueOnce(member("estimator"));
    await endAssistantAction(60);
    expect(endAssistant).toHaveBeenCalledTimes(1);
  });
});

describe("writeUpConversationAction (SP-11)", () => {
  test("returns the written draft from the whole conversation; nothing is saved here", async () => {
    const written = { ...blankAssistantDraft(), summary: "PM on RTU-3." };
    writeUpConversation.mockResolvedValueOnce({ ok: true, draft: written, changed: true });
    expect(await writeUpConversationAction(input)).toEqual({ success: true, draft: written, changed: true });
    expect(writeUpConversation).toHaveBeenCalledWith(input.draft, input.turns);
  });

  test("refuses an estimator and a malformed input before the AI, and says the conversation is kept when the AI fails", async () => {
    currentMember.mockResolvedValueOnce(member("estimator"));
    expect((await writeUpConversationAction(input)).success).toBe(false);
    expect((await writeUpConversationAction({ ...input, turns: [] })).success).toBe(false);
    expect(writeUpConversation).not.toHaveBeenCalled();
    writeUpConversation.mockResolvedValueOnce({ ok: false });
    const failed = await writeUpConversationAction(input);
    expect(failed.success === false && failed.message).toContain("conversation is kept");
  });
});
