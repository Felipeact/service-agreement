import { describe, expect, test, vi } from "vitest";
import { ASSISTANT_DID_NOT_CATCH, blankAssistantDraft } from "@/domain/technical-reports/assistant";
import { makeAssistantTurn, makeEndAssistant, makeReadNameplate, makeSpeakAssistant, makeStartAssistant, makeWriteUpConversation } from "./field-assistant";
import { applyPatch } from "@/domain/technical-reports/assistant";

const brainSaying = (answer: unknown) => ({ respond: vi.fn(async () => ({ ok: true as const, answer })) });
const said = (text: string) => ({ role: "technician" as const, text });

describe("makeStartAssistant", () => {
  const issue = vi.fn(async (seconds: number) => ({ ok: true as const, token: "t", expiresInSeconds: 60, maxSessionSeconds: seconds }));
  const allowance = (over: Partial<{ take: unknown }> = {}) => ({ take: vi.fn(async () => ({ ok: true as const, granted: 600, remaining: 600 })), giveBack: vi.fn(async () => undefined), ...over }) as never;

  test("takes the session's time first and asks for a pass that cannot outlast it", async () => {
    const taken = allowance();
    expect(await makeStartAssistant({ tokens: { issue }, allowance: taken })()).toMatchObject({ ok: true, token: "t", maxSessionSeconds: 600, remainingSeconds: 600 });
    expect(issue).toHaveBeenCalledWith(600);
  });

  test("no time left means no pass is issued", async () => {
    issue.mockClear();
    const none = allowance({ take: vi.fn(async () => ({ ok: false as const, reason: "exhausted" as const })) });
    expect(await makeStartAssistant({ tokens: { issue }, allowance: none })()).toEqual({ ok: false, reason: "exhausted" });
    expect(issue).not.toHaveBeenCalled();
  });

  test("if the pass cannot be issued the time is given back", async () => {
    const taken = allowance();
    expect(await makeStartAssistant({ tokens: { issue: async () => ({ ok: false, code: "unavailable" }) }, allowance: taken })()).toEqual({ ok: false, reason: "unavailable" });
    expect((taken as unknown as { giveBack: ReturnType<typeof vi.fn> }).giveBack).toHaveBeenCalledWith(600);
  });
});

describe("makeEndAssistant", () => {
  test("gives back what was not used, within one session's worth, and nothing for nothing", async () => {
    const giveBack = vi.fn(async () => undefined);
    const end = makeEndAssistant({ allowance: { take: vi.fn(), giveBack } as never });
    await end(300.7);
    await end(99999);
    await end(0);
    await end(-5);
    expect(giveBack.mock.calls).toEqual([[300], [1200]]);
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

describe("makeWriteUpConversation (SP-11)", () => {
  const turns = [
    { role: "assistant" as const, text: "What job are you on?" },
    { role: "technician" as const, text: "Maple Dental, RTU-3. Replaced filters. Belt is cracked, needs replacing. Delta T 16." },
  ];
  const draft = applyPatch(blankAssistantDraft(), { clientName: "Maple Dental", units: [{ tag: "RTU-3", items: [{ description: "Belt", result: "needs_work" }] }] });

  test("writes the summary, description, recommended work and work needed from the whole conversation, dropping invented numbers", async () => {
    const writeUp = vi.fn(async () => ({ ok: true as const, answer: { summary: "PM on RTU-3, Delta T 16.", description: "The technician replaced the filters and added 5 pounds.", recommended: ["Replace the supply fan belt"], workNeeded: [{ unit: "RTU-3", item: "Belt", note: "Replace the cracked belt" }] } }));
    const result = await makeWriteUpConversation({ writer: { writeUp } })(draft, turns);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.summary).toBe("PM on RTU-3, Delta T 16.");
    expect(result.draft.description).toBe("");
    expect(result.draft.recommended).toBe("Replace the supply fan belt");
    expect(result.draft.units[0]!.items[0]!.note).toBe("Replace the cracked belt");
    expect(result.changed).toBe(true);
    expect(writeUp).toHaveBeenCalledWith({ draft, turns });
  });

  test("does not call the AI with nothing the technician said, and fails plainly when the AI does", async () => {
    const writeUp = vi.fn(async () => ({ ok: false as const, code: "unavailable" as const }));
    const run = makeWriteUpConversation({ writer: { writeUp } });
    expect(await run(draft, [{ role: "assistant", text: "Hi" }])).toEqual({ ok: false });
    expect(writeUp).not.toHaveBeenCalled();
    expect(await run(draft, turns)).toEqual({ ok: false });
  });
});
