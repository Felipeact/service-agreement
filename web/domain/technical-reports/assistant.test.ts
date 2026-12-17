import { describe, expect, test } from "vitest";
import { applyNameplate, applyPatch, blankAssistantDraft, heardWakePhrase, isBargeIn, isEcho, isStandbyRequest, isNameplateRequest, isPhotoRequest, nameplateIsEmpty, readNameplate, keepWhatWasHeard, missingFromDraft, readAssistantAnswer, replyIsFaithful, type AssistantTurn } from "./assistant";

const said = (text: string): AssistantTurn => ({ role: "technician", text });

describe("readAssistantAnswer", () => {
  test("needs a spoken reply, because the technician must always hear something back", () => {
    expect(readAssistantAnswer({ reply: "  ", patch: {} })).toBeNull();
    expect(readAssistantAnswer(null)).toBeNull();
    expect(readAssistantAnswer({ patch: {} })).toBeNull();
  });

  test("keeps only well-typed fields and cuts text to the editor's limits", () => {
    const answer = readAssistantAnswer({
      reply: "Got it.",
      patch: { kind: "diagnostic", clientName: "  Maple   Clinic ", summary: 4, description: "x".repeat(20_000), units: [{ tag: "RTU-3", items: [{ description: "Filters", result: "done" }, { description: "Belt", result: "broken" }, { result: "done" }] }, "nope"] },
    });
    expect(answer?.patch.kind).toBe("diagnostic");
    expect(answer?.patch.clientName).toBe("Maple Clinic");
    expect(answer?.patch.summary).toBeUndefined();
    expect(answer?.patch.description).toHaveLength(10_000);
    expect(answer?.patch.units).toEqual([{ tag: "RTU-3", items: [{ description: "Filters", result: "done" }, { description: "Belt" }] }]);
  });

  test("ignores a report kind it does not know", () => {
    expect(readAssistantAnswer({ reply: "ok", patch: { kind: "invoice" } })?.patch.kind).toBeUndefined();
  });
});

describe("keepWhatWasHeard: the AI cannot invent a number", () => {
  const turns = [said("I'm on RTU-3, the belt is cracked and I replaced 2 filters")];

  test("keeps values whose numbers the technician said", () => {
    const patch = keepWhatWasHeard({ units: [{ tag: "RTU-3", items: [{ description: "Replaced 2 filters", result: "done" }] }] }, turns, blankAssistantDraft());
    expect(patch.units?.[0]?.tag).toBe("RTU-3");
    expect(patch.units?.[0]?.items).toHaveLength(1);
  });

  test("drops a serial, a model or a reading nobody said, and keeps the rest", () => {
    const patch = keepWhatWasHeard({ description: "Belt replaced. Pressure was 118 psi.", units: [{ tag: "RTU-3", serial: "SN48213", model: "Carrier 50TC" }] }, turns, blankAssistantDraft());
    expect(patch.description).toBeUndefined();
    expect(patch.units?.[0]).toEqual({ tag: "RTU-3" });
  });

  test("a number already in the draft counts as known; only the technician's own words add new ones", () => {
    const draft = { ...blankAssistantDraft(), units: [{ tag: "RTU-7", type: "Rooftop unit", model: "", serial: "", items: [] }] };
    expect(keepWhatWasHeard({ units: [{ tag: "RTU-7", model: "50TC" }] }, [said("model fifty")], draft).units?.[0]?.model).toBeUndefined();
    expect(keepWhatWasHeard({ units: [{ tag: "RTU-7" }] }, [{ role: "assistant", text: "RTU-9?" }], draft).units?.[0]?.tag).toBe("RTU-7");
    expect(keepWhatWasHeard({ units: [{ tag: "RTU-9" }] }, [{ role: "assistant", text: "Is it RTU-9?" }], draft).units).toBeUndefined();
  });

  test("a number written with a decimal point or a comma is compared as digits", () => {
    expect(keepWhatWasHeard({ description: "Superheat 12.5" }, [said("superheat is 12.5 degrees")], blankAssistantDraft()).description).toBe("Superheat 12.5");
  });
});

describe("replyIsFaithful", () => {
  test("a reply may repeat what was said but never state a number nobody said", () => {
    expect(replyIsFaithful("So that's RTU-3, right?", [said("RTU-3")], blankAssistantDraft())).toBe(true);
    expect(replyIsFaithful("So that's RTU-4, right?", [said("RTU-3")], blankAssistantDraft())).toBe(false);
    expect(replyIsFaithful("What is the unit's tag?", [], blankAssistantDraft())).toBe(true);
  });
});

describe("applyPatch", () => {
  test("fills the draft and finds a unit by its tag, whatever the case", () => {
    let draft = applyPatch(blankAssistantDraft(), { clientName: "Maple Clinic", units: [{ tag: "RTU-3", type: "Rooftop unit", items: [{ description: "Filters", result: "done" }] }] });
    draft = applyPatch(draft, { units: [{ tag: "rtu-3", model: "50TC", items: [{ description: "filters", note: "two replaced" }, { description: "Belt", result: "needs_work" }] }] });
    expect(draft.units).toHaveLength(1);
    expect(draft.units[0]).toMatchObject({ tag: "rtu-3", type: "Rooftop unit", model: "50TC" });
    expect(draft.units[0]?.items).toEqual([{ description: "Filters", result: "done", note: "two replaced" }, { description: "Belt", result: "needs_work", note: "" }]);
  });

  test("never mutates the draft it was given", () => {
    const before = applyPatch(blankAssistantDraft(), { units: [{ tag: "A", items: [{ description: "x" }] }] });
    const snapshot = JSON.stringify(before);
    applyPatch(before, { units: [{ tag: "A", items: [{ description: "x", result: "done" }] }] });
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  test("a recommended line is added once, and a field left out is left alone", () => {
    let draft = applyPatch({ ...blankAssistantDraft(), summary: "Kept" }, { addRecommended: "Replace the coil" });
    draft = applyPatch(draft, { addRecommended: "replace the coil" });
    expect(draft.recommended).toBe("Replace the coil");
    expect(draft.summary).toBe("Kept");
  });

  test("a correction replaces the earlier statement", () => {
    expect(applyPatch({ ...blankAssistantDraft(), clientName: "Maple" }, { clientName: "Maple Street Clinic" }).clientName).toBe("Maple Street Clinic");
  });
});

describe("missingFromDraft", () => {
  test("lists what to ask next, in order", () => {
    expect(missingFromDraft(blankAssistantDraft())).toEqual(["the client's name", "which unit you worked on", "a short description of the work"]);
    const filled = applyPatch(blankAssistantDraft(), { clientName: "A", description: "Done.", units: [{ tag: "RTU-1" }] });
    expect(missingFromDraft(filled)).toEqual(["what you checked or did on each unit"]);
  });
});

describe("isBargeIn", () => {
  test("the technician's own words stop the assistant; its echo, a noise or one word do not", () => {
    const reply = "Got it. What did you find on RTU-2?";
    expect(isBargeIn("wait the belt is worn", reply)).toBe(true);
    expect(isBargeIn("what did you find on", reply)).toBe(false);
    expect(isBargeIn("uh", reply)).toBe(false);
    expect(isBargeIn("", reply)).toBe(false);
    expect(isBargeIn("  ...  ", reply)).toBe(false);
  });
});

describe("isEcho", () => {
  test("recognises the assistant's own words coming back through the microphone", () => {
    expect(isEcho("What job are you on", "Hi, I'm listening. What job are you on?")).toBe(true);
    expect(isEcho("The belt is cracked", "Hi, I'm listening. What job are you on?")).toBe(false);
    expect(isEcho("ok", "ok then")).toBe(false);
  });
});

describe("nameplate", () => {
  test("keeps only plate characters, trims, and treats non-text as unreadable", () => {
    expect(readNameplate({ make: " Carrier<b> ", model: "48TCED08", serial: 42 })).toEqual({ make: "Carrierb", model: "48TCED08", serial: "" });
    expect(readNameplate("x")).toBeNull();
    expect(nameplateIsEmpty({ make: "", model: "", serial: "" })).toBe(true);
  });

  test("applies only what was read to the unit being worked on, or starts one", () => {
    const draft = { ...blankAssistantDraft(), units: [{ tag: "RTU-3", type: "Rooftop unit", model: "old", serial: "S1", items: [] }] };
    const next = applyNameplate(draft, { make: "Carrier", model: "48TCED08", serial: "" });
    expect(next.units[0]).toMatchObject({ tag: "RTU-3", model: "Carrier 48TCED08", serial: "S1" });
    expect(draft.units[0]!.model).toBe("old");
    expect(applyNameplate(blankAssistantDraft(), { make: "", model: "X1", serial: "9" }).units).toEqual([{ tag: "", type: "", model: "X1", serial: "9", items: [] }]);
  });
});

describe("isNameplateRequest", () => {
  test("hears a request to look at the plate, not talk about one", () => {
    for (const said of ["read the nameplate", "Can you scan the data plate?", "check the label please"]) expect(isNameplateRequest(said)).toBe(true);
    for (const said of ["the belt is cracked", "the plate was rusty yesterday"]) expect(isNameplateRequest(said)).toBe(false);
  });
});

describe("isPhotoRequest", () => {
  test("hears a request to keep a picture, not a mention of one", () => {
    for (const said of ["take a photo", "keep that picture", "Snap a pic of the coil"]) expect(isPhotoRequest(said)).toBe(true);
    for (const said of ["the photo is blurry", "belt is cracked"]) expect(isPhotoRequest(said)).toBe(false);
  });
});

describe("wake phrase and standby", () => {
  test("wakes on its name with a greeting, keeping what came after", () => {
    expect(heardWakePhrase("Hey Pacts")).toEqual({ woke: true, rest: "" });
    expect(heardWakePhrase("Okay, pax. The belt is cracked")).toEqual({ woke: true, rest: "The belt is cracked" });
    expect(heardWakePhrase("the belt is cracked")).toEqual({ woke: false, rest: "" });
    expect(heardWakePhrase("hey buddy hand me the pacts")).toEqual({ woke: false, rest: "" });
  });

  test("hears a short request to stand by, not a long sentence that mentions a pause", () => {
    expect(isStandbyRequest("stand by")).toBe(true);
    expect(isStandbyRequest("Go to sleep")).toBe(true);
    expect(isStandbyRequest("the compressor will pause when the pressure switch trips and then restart after a minute")).toBe(false);
  });
});
