import { describe, expect, test } from "vitest";
import { applyPatch, blankAssistantDraft } from "./assistant";
import { ASKS_PER_UNIT, ASK_GAP_MS, LOOKS_BEFORE_ASKING, READS_PER_UNIT, afterLook, canRead, freshLook, isConfirmation, isRejection, askForOverview, newNeedsWork, newUnits, readBack, unitNeedingPlate, type LookState } from "./camera-coach";

describe("unitNeedingPlate", () => {
  test("wants the last unit's nameplate while its model or serial is missing", () => {
    expect(unitNeedingPlate(blankAssistantDraft())).toBeNull();
    const draft = applyPatch(blankAssistantDraft(), { units: [{ tag: "RTU-1", model: "A1", serial: "S1" }, { tag: "RTU-2" }] });
    expect(unitNeedingPlate(draft)).toEqual({ index: 1, key: "1:rtu-2" });
    expect(unitNeedingPlate(applyPatch(draft, { units: [{ tag: "RTU-2", model: "B2", serial: "S2" }] }))).toBeNull();
  });
});

describe("afterLook", () => {
  const run = (outcomes: Parameters<typeof afterLook>[1][], start: LookState = freshLook("0:rtu-1"), step = ASK_GAP_MS) => {
    let state = start;
    const actions: string[] = [];
    outcomes.forEach((outcome, index) => {
      const next = afterLook(state, outcome, (index + 1) * step);
      state = next.state;
      actions.push(next.action);
    });
    return { state, actions };
  };

  test("asks to point the camera after a run of misses, then gives up after a few asks", () => {
    const misses = Array.from({ length: LOOKS_BEFORE_ASKING * (ASKS_PER_UNIT + 1) }, () => "unusable" as const);
    const { state, actions } = run(misses);
    expect(actions.filter((action) => action === "ask_to_point")).toHaveLength(ASKS_PER_UNIT);
    expect(actions.at(-1)).toBe("give_up");
    expect(state.isDone).toBe(true);
    expect(canRead(state)).toBe(false);
  });

  test("does not ask twice within the gap", () => {
    const { actions } = run(Array.from({ length: LOOKS_BEFORE_ASKING * 2 }, () => "unreadable" as const), freshLook("k"), 1_000);
    expect(actions.filter((action) => action === "ask_to_point")).toHaveLength(1);
  });

  test("a read ends the looking for that unit; only sent looks count against the read limit", () => {
    expect(run(["unreadable", "read"]).state).toMatchObject({ isDone: true, reads: 2 });
    expect(run(["unusable", "unusable"]).state.reads).toBe(0);
    const capped = run(Array.from({ length: READS_PER_UNIT }, () => "unreadable" as const), freshLook("k"), 1);
    expect(capped.actions.at(-1)).toBe("give_up");
  });
});

describe("voice answers and read-back", () => {
  test("yes keeps it, no turns it down, and longer talk is neither", () => {
    expect(isConfirmation("Yes")).toBe(true);
    expect(isConfirmation("yep that's right")).toBe(true);
    expect(isConfirmation("yes and the belt on unit two is cracked as well today")).toBe(false);
    expect(isRejection("no, try again")).toBe(true);
    expect(isRejection("nothing else")).toBe(false);
  });

  test("reads back only what was read", () => {
    expect(readBack({ make: "Carrier", model: "48TC", serial: "" })).toBe("I read make Carrier, model 48TC. Say yes to keep it, or no.");
  });
});

describe("newNeedsWork", () => {
  test("finds checks that just became Needs work, not ones already marked", () => {
    const before = applyPatch(blankAssistantDraft(), { units: [{ tag: "RTU-1", items: [{ description: "Belt", result: "needs_work" }, { description: "Coil", result: "done" }] }] });
    const after = applyPatch(before, { units: [{ tag: "RTU-1", items: [{ description: "Coil", result: "needs_work" }, { description: "Fan", result: "needs_work" }] }] });
    expect(newNeedsWork(before, after)).toEqual([{ unit: 0, item: "Coil" }, { unit: 0, item: "Fan" }]);
  });
});

describe("newUnits (SP-18)", () => {
  test("lists only the units a turn added, by tag, then type", () => {
    const before = applyPatch(blankAssistantDraft(), { units: [{ tag: "RTU-1" }] });
    expect(newUnits(before, before)).toEqual([]);
    const after = applyPatch(before, { units: [{ tag: "RTU-2" }] });
    expect(newUnits(before, after)).toEqual([{ unit: 1, name: "RTU-2" }]);
    expect(newUnits(blankAssistantDraft(), applyPatch(blankAssistantDraft(), { units: [{ type: "Boiler" }] }))).toEqual([{ unit: 0, name: "Boiler" }]);
    expect(askForOverview("RTU-2")).toBe("Show me the whole RTU-2, I'll take a photo of it.");
  });
});
