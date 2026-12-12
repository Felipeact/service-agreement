import { describe, expect, it } from "vitest";
import { DRAFT_MAX_AGE_MS, checkDraft, clearAllDrafts, clearDraft, draftKey, fingerprint, isOfflineFailure, readDraft, writeDraft, type DraftStorage } from "./offline-draft";

function fakeStorage(): DraftStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    get length() { return map.size; },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

const saved = { clientName: "Acme", description: "" };
const typed = { clientName: "Acme", description: "Changed the filters" };
const NOW = 1_800_000_000_000;

describe("local draft copies", () => {
  it("writes and reads a copy per report, and a new report has its own key", () => {
    const storage = fakeStorage();
    expect(writeDraft(storage, "r1", typed, fingerprint(saved), NOW)).toBe(true);
    expect(readDraft(storage, "r1", NOW)?.values).toEqual(typed);
    expect(readDraft(storage, null, NOW)).toBeNull();
    expect(draftKey(null)).not.toBe(draftKey("r1"));
  });

  it("drops a copy older than 30 days, and a copy that is not readable", () => {
    const storage = fakeStorage();
    writeDraft(storage, "r1", typed, "b", NOW);
    expect(readDraft(storage, "r1", NOW + DRAFT_MAX_AGE_MS + 1)).toBeNull();
    expect(storage.map.size).toBe(0);
    storage.setItem(draftKey("r2"), "{not json");
    expect(readDraft(storage, "r2", NOW)).toBeNull();
    expect(storage.map.size).toBe(0);
  });

  it("reports a full or blocked storage instead of throwing", () => {
    const blocked = { ...fakeStorage(), setItem: () => { throw new Error("quota"); } };
    expect(writeDraft(blocked, "r1", typed, "b", NOW)).toBe(false);
  });

  it("clears one copy, or every copy and nothing else", () => {
    const storage = fakeStorage();
    writeDraft(storage, "r1", typed, "b", NOW);
    writeDraft(storage, null, typed, "b", NOW);
    storage.setItem("unrelated", "keep");
    clearDraft(storage, "r1");
    expect(readDraft(storage, "r1", NOW)).toBeNull();
    clearAllDrafts(storage);
    expect([...storage.map.keys()]).toEqual(["unrelated"]);
  });
});

describe("what to do with a copy", () => {
  const draftFrom = (base: string, values = typed) => ({ values, base, savedAt: NOW });

  it("offers nothing when there is no copy or it equals the saved version", () => {
    expect(checkDraft(null, saved).kind).toBe("none");
    expect(checkDraft(draftFrom("x", saved), saved).kind).toBe("same");
  });

  it("offers to restore a copy that started from the saved version", () => {
    expect(checkDraft(draftFrom(fingerprint(saved)), saved).kind).toBe("restore");
  });

  it("asks the technician to choose when the saved version moved since the copy began", () => {
    const moved = { ...saved, summary: "edited elsewhere" };
    expect(checkDraft(draftFrom(fingerprint(saved)), moved).kind).toBe("conflict");
  });
});

describe("telling a missing connection from a refusal", () => {
  it("treats no network as offline and a plain error as not offline", () => {
    expect(isOfflineFailure(new Error("x"), false)).toBe(true);
    expect(isOfflineFailure(new TypeError("Failed to fetch"), true)).toBe(true);
    expect(isOfflineFailure(new Error("Invalid input"), true)).toBe(false);
  });
});
