import { describe, expect, test, vi } from "vitest";
import { ASSISTANT_DID_NOT_CATCH, blankAssistantDraft } from "@/domain/technical-reports/assistant";
import { makeAssistantTurn, makeReadNameplate, makeSpeakAssistant, makeStartAssistant } from "./field-assistant";

const brainSaying = (answer: unknown) => ({ respond: vi.fn(async () => ({ ok: true as const, answer })) });
const said = (text: string) => ({ role: "technician" as const, text });

describe("makeStartAssistant", () => {
  test("asks for a pass that cannot outlast one session", async () => {
    const issue = vi.fn(async () => ({ ok: true as const, token: "t", expiresInSeconds: 60, maxSessionSeconds: 1200 }));
    expect(await makeStartAssistant({ tokens: { issue } })()).toMatchObject({ ok: true, token: "t" });
    expect(issue).toHaveBeenCalledWith(1200);
    expect(await makeStartAssistant({ tokens: { issue: async () => ({ ok: false, code: "unavailable" }) } })()).toEqual({ ok: false });
  });
});

describe("makeAssistantTurn", () => {
  test("applies what the AI proposed and says what it said", async () => {
    const turn = makeAssistantTurn({ brain: brainSaying({ reply: "Got it. What did you check?", patch: { clientName: "Maple Clinic", units: [{ tag: "RTU-3" }] } }) });
    const result = await turn(blankAssistantDraft(), [said("Rooftop unit RTU-3 at Maple Clinic")]);
    expect(result).toMatchObject({ ok: true, reply: "Got it. What did you check?", changed: true });
    if (result.ok) {
      expect(result.draft.clientName).toBe("Maple Clinic");
      expect(result.draft.units[0]?.tag).toBe("RTU-3");
    }
  });

  test("a value with a number nobody said never reaches the draft", async () => {
    const turn = makeAssistantTurn({ brain: brainSaying({ reply: "Recorded.", patch: { units: [{ tag: "RTU-3", serial: "SN9921" }] } }) });
    const result = await turn(blankAssistantDraft(), [said("RTU-3")]);
    expect(result.ok && result.draft.units[0]).toMatchObject({ tag: "RTU-3", serial: "" });
  });

  test("a reply that states a number nobody said is replaced by a request to repeat, and the draft is untouched", async () => {
    const turn = makeAssistantTurn({ brain: brainSaying({ reply: "So the pressure was 118?", patch: { description: "Pressure 118" } }) });
    const result = await turn(blankAssistantDraft(), [said("the pressure looked fine")]);
    expect(result).toEqual({ ok: true, reply: ASSISTANT_DID_NOT_CATCH, draft: blankAssistantDraft(), changed: false });
  });

  test("does not call the AI unless the technician spoke last", async () => {
    const brain = brainSaying({ reply: "x", patch: {} });
    const turn = makeAssistantTurn({ brain });
    expect(await turn(blankAssistantDraft(), [])).toEqual({ ok: false });
    expect(await turn(blankAssistantDraft(), [{ role: "assistant", text: "Hi" }])).toEqual({ ok: false });
    expect(brain.respond).not.toHaveBeenCalled();
  });

  test("fails quietly when the AI is down or answers nonsense", async () => {
    expect(await makeAssistantTurn({ brain: { respond: async () => ({ ok: false, code: "unavailable" }) } })(blankAssistantDraft(), [said("hi")])).toEqual({ ok: false });
    expect(await makeAssistantTurn({ brain: brainSaying({ patch: {} }) })(blankAssistantDraft(), [said("hi")])).toEqual({ ok: false });
  });

  test("tells the AI what is still missing and sends a long conversation cut to the latest turns", async () => {
    const brain = brainSaying({ reply: "ok", patch: {} });
    const turns = Array.from({ length: 100 }, (_, index) => said(`turn ${index}`));
    await makeAssistantTurn({ brain })(blankAssistantDraft(), turns);
    const sent = (brain.respond.mock.calls[0] as unknown as [{ turns: unknown[]; missing: string[] }])[0];
    expect(sent.turns).toHaveLength(40);
    expect(sent.missing[0]).toBe("the client's name");
  });
});

describe("makeSpeakAssistant", () => {
  test("speaks short text and refuses nothing", async () => {
    const speak = vi.fn(async () => ({ ok: true as const, audio: new Uint8Array([1]), mime: "audio/mpeg" }));
    const say = makeSpeakAssistant({ voice: { speak } });
    expect(await say("  Hello  ")).toMatchObject({ ok: true });
    expect(speak).toHaveBeenCalledWith("Hello");
    expect(await say("   ")).toEqual({ ok: false });
  });
});

describe("makeReadNameplate", () => {
  const photo = { mime: "image/jpeg" as const, base64: "AAAA" };
  test("returns the cleaned plate, and reports an empty or failed read without inventing anything", async () => {
    const read = (result: unknown) => makeReadNameplate({ reader: { read: async () => result as never } })(photo);
    expect(await read({ ok: true, answer: { make: "Carrier", model: "48T", serial: null } })).toEqual({ ok: true, plate: { make: "Carrier", model: "48T", serial: "" } });
    expect(await read({ ok: true, answer: { make: null, model: null, serial: null } })).toEqual({ ok: false, reason: "unreadable" });
    expect(await read({ ok: false, code: "unavailable" })).toEqual({ ok: false, reason: "unavailable" });
    expect(await makeReadNameplate({ reader: { read: async () => ({ ok: true, answer: {} }) } })({ ...photo, base64: "" })).toEqual({ ok: false, reason: "unreadable" });
  });
});
