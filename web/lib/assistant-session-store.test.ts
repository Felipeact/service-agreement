import { describe, expect, test } from "vitest";
import { blankAssistantDraft, ASSISTANT_RESUME_MAX_AGE_MS } from "@/domain/technical-reports/assistant";
import { clearSession, isWorthResuming, loadSession, saveSession } from "./assistant-session-store";

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), removeItem: (key: string) => void data.delete(key) };
};
const turns = [{ role: "technician" as const, text: "RTU-3 at Maple" }];

describe("assistant session store", () => {
  test("keeps the draft and the words, and offers them back while they are recent", () => {
    const storage = memory();
    saveSession(storage, blankAssistantDraft(), turns, 1000);
    const loaded = loadSession(storage, 2000);
    expect(loaded?.turns).toEqual(turns);
    expect(isWorthResuming(loaded!)).toBe(true);
  });

  test("remembers which draft report the conversation is saved as, and ignores an id that is not one", () => {
    const storage = memory();
    const id = "0d6c3f5e-9a51-4c51-8e6b-6f2f3b1b0a11";
    saveSession(storage, blankAssistantDraft(), turns, 1000, id);
    expect(loadSession(storage, 2000)?.reportId).toBe(id);
    saveSession(storage, blankAssistantDraft(), turns, 1000);
    expect(loadSession(storage, 2000)?.reportId).toBeUndefined();
    storage.setItem("sp-assistant-session", JSON.stringify({ savedAt: 1000, draft: blankAssistantDraft(), turns, reportId: "../x" }));
    expect(loadSession(storage, 2000)?.reportId).toBeUndefined();
  });

  test("remembers which photos were taken in the conversation, and drops anything that is not an id (SP-29)", () => {
    const storage = memory();
    saveSession(storage, blankAssistantDraft(), turns, 1000, null, ["a", "b"]);
    expect(loadSession(storage, 2000)?.photoIds).toEqual(["a", "b"]);
    storage.setItem("sp-assistant-session", JSON.stringify({ savedAt: 1000, draft: blankAssistantDraft(), turns, photoIds: ["a", 4, null] }));
    expect(loadSession(storage, 2000)?.photoIds).toEqual(["a"]);
    storage.setItem("sp-assistant-session", JSON.stringify({ savedAt: 1000, draft: blankAssistantDraft(), turns, photoIds: "a" }));
    expect(loadSession(storage, 2000)?.photoIds).toBeUndefined();
  });

  test("forgets a session that is old, from the future, malformed, or cleared", () => {
    const storage = memory();
    saveSession(storage, blankAssistantDraft(), turns, 1000);
    expect(loadSession(storage, 1000 + ASSISTANT_RESUME_MAX_AGE_MS + 1)).toBeNull();
    expect(loadSession(storage, 500)).toBeNull();
    storage.setItem("sp-assistant-session", JSON.stringify({ savedAt: 1000, draft: {}, turns: "x" }));
    expect(loadSession(storage, 2000)).toBeNull();
    storage.setItem("sp-assistant-session", "not json");
    expect(loadSession(storage, 2000)).toBeNull();
    saveSession(storage, blankAssistantDraft(), turns, 1000);
    clearSession(storage);
    expect(loadSession(storage, 2000)).toBeNull();
  });

  test("a session of only the assistant's greeting is not worth resuming", () => {
    const storage = memory();
    saveSession(storage, blankAssistantDraft(), [{ role: "assistant", text: "Hi" }], 1000);
    expect(isWorthResuming(loadSession(storage, 2000)!)).toBe(false);
  });
});
