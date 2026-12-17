import type { AssistantDraft } from "./assistant";

/**
 * Pacts looks by itself (SP-15): while the camera is on and a unit still lacks its model or serial, the phone takes a still every few
 * seconds and sends the sharp ones to be read. When it keeps failing, Pacts asks the technician to point the camera at the nameplate;
 * after a few asks it stops and asks for the model and serial by voice instead. These are the rules, kept pure; the screen does the I/O.
 */

/** How often the phone looks while a nameplate is wanted. */
export const LOOK_EVERY_MS = 4_000;
/** Failed looks in a row before Pacts asks to point the camera. */
export const LOOKS_BEFORE_ASKING = 3;
/** The shortest gap between two "point the camera" asks, so it does not nag. */
export const ASK_GAP_MS = 20_000;
/** Asks per unit before Pacts gives up looking and asks for the model and serial by voice. */
export const ASKS_PER_UNIT = 3;
/** Reads sent per unit at most: each one is a call to the AI. */
export const READS_PER_UNIT = 12;

export const ASK_TO_POINT = "Please point the camera at the nameplate so I can read it.";
export const ASK_TO_GIVE_UP = "I still can't read the nameplate. Say the model and serial and I'll note them.";
export const ASK_FOR_CAMERA = "Turn the camera on and point it at the nameplate so I can read it, or say the model and serial.";
export const CAMERA_REFUSED = "I can't use the camera. Allow it in your browser settings, or say the model and serial.";

/** The unit whose nameplate is wanted: the last unit worked on, while it lacks its model or its serial. Null when none is wanted. */
export function unitNeedingPlate(draft: AssistantDraft): { index: number; key: string } | null {
  const index = draft.units.length - 1;
  const unit = draft.units[index];
  if (!unit || (unit.model.trim() !== "" && unit.serial.trim() !== "")) return null;
  return { index, key: `${index}:${unit.tag.trim().toLowerCase() || unit.type.trim().toLowerCase()}` };
}

export type LookState = { unitKey: string | null; misses: number; asks: number; reads: number; lastAskAt: number; isDone: boolean };
export const freshLook = (unitKey: string | null = null): LookState => ({ unitKey, misses: 0, asks: 0, reads: 0, lastAskAt: 0, isDone: false });

/** What one look came to: nothing usable in the frame (dark or blurry, never sent), a read that found nothing, or a read with text. */
export type LookOutcome = "unusable" | "unreadable" | "read";
export type LookAction = "none" | "ask_to_point" | "give_up";

/** Whether the phone should send this look to be read: a nameplate is wanted, the unit has reads left, and Pacts has not given up. */
export const canRead = (state: LookState): boolean => !state.isDone && state.reads < READS_PER_UNIT;

/** Counts a look and says whether Pacts should speak: ask to point the camera after a run of misses, then give up after a few asks. */
export function afterLook(state: LookState, outcome: LookOutcome, now: number): { state: LookState; action: LookAction } {
  if (state.isDone) return { state, action: "none" };
  const reads = outcome === "unusable" ? state.reads : state.reads + 1;
  if (outcome === "read") return { state: { ...state, reads, misses: 0, isDone: true }, action: "none" };
  const misses = state.misses + 1;
  if (reads >= READS_PER_UNIT || (misses >= LOOKS_BEFORE_ASKING && state.asks >= ASKS_PER_UNIT)) return { state: { ...state, reads, misses, isDone: true }, action: "give_up" };
  if (misses >= LOOKS_BEFORE_ASKING && (state.asks === 0 || now - state.lastAskAt >= ASK_GAP_MS)) return { state: { ...state, reads, misses: 0, asks: state.asks + 1, lastAskAt: now }, action: "ask_to_point" };
  return { state: { ...state, reads, misses }, action: "none" };
}

/** True when the technician accepts what Pacts read ("yes", "yep, that's right", "keep it", "use those"). */
export function isConfirmation(heard: string): boolean {
  return /^\s*(yes|yeah|yep|yup|correct|right|that's right|that is right|sure|ok|okay|keep (it|that|those)|use (it|that|these|those)|save (it|that))\b/i.test(heard) && heard.trim().split(/\s+/).length <= 6;
}

/** True when the technician turns it down ("no", "wrong", "that's not it"). */
export function isRejection(heard: string): boolean {
  return /^\s*(no|nope|wrong|that's wrong|that's not (it|right)|not right|try again)\b/i.test(heard) && heard.trim().split(/\s+/).length <= 6;
}

/** What Pacts says after a read, for the technician to confirm by voice. */
export function readBack(plate: { make: string; model: string; serial: string }): string {
  const parts = [plate.make && `make ${plate.make}`, plate.model && `model ${plate.model}`, plate.serial && `serial ${plate.serial}`].filter(Boolean);
  return `I read ${parts.join(", ")}. Say yes to keep it, or no.`;
}

/** Checks newly marked Needs work since the last draft, by unit and wording, so Pacts can take a photo of each. */
export function newNeedsWork(before: AssistantDraft, after: AssistantDraft): { unit: number; item: string }[] {
  const found: { unit: number; item: string }[] = [];
  after.units.forEach((unit, unitIndex) => {
    for (const item of unit.items) {
      if (item.result !== "needs_work") continue;
      const was = before.units[unitIndex]?.items.find((old) => old.description.trim().toLowerCase() === item.description.trim().toLowerCase());
      if (!was || was.result !== "needs_work") found.push({ unit: unitIndex, item: item.description });
    }
  });
  return found;
}

/**
 * The units a turn just started, for an overview photo of each (SP-18): Pacts asks to see the whole unit and keeps one picture, the
 * way a technician photographs a unit before working on it. Only the units added at the end count, never a renamed one.
 */
export function newUnits(before: AssistantDraft, after: AssistantDraft): { unit: number; name: string }[] {
  const added: { unit: number; name: string }[] = [];
  for (let index = before.units.length; index < after.units.length; index += 1) {
    const unit = after.units[index]!;
    added.push({ unit: index, name: unit.tag.trim() || unit.type.trim() || "unit" });
  }
  return added;
}

/** What Pacts says to take the overview photo of a unit just started. */
export const askForOverview = (name: string): string => `Show me the whole ${name === "unit" ? "unit" : name}, I'll take a photo of it.`;
