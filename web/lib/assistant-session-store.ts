import { ASSISTANT_MAX_TURNS, ASSISTANT_RESUME_MAX_AGE_MS, type AssistantDraft, type AssistantTurn } from "@/domain/technical-reports/assistant";

/**
 * The assistant's conversation and draft, kept on the phone as it goes, so a dropped signal, a locked screen or a reload does not lose
 * the job. It is only offered back for a few hours, and only ever as the technician's own words and the proposed draft.
 */
const KEY = "sp-assistant-session";

/** `reportId` is the draft report the conversation is saved as, once it knows the client (SP-10); absent before that. */
export type SavedSession = { savedAt: number; draft: AssistantDraft; turns: AssistantTurn[]; reportId?: string };

const REPORT_ID = /^[0-9a-f-]{36}$/i;

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

export function saveSession(storage: Storage, draft: AssistantDraft, turns: AssistantTurn[], now: number, reportId: string | null = null): void {
  try {
    storage.setItem(KEY, JSON.stringify({ savedAt: now, draft, turns: turns.slice(-ASSISTANT_MAX_TURNS), ...(reportId ? { reportId } : {}) } satisfies SavedSession));
  } catch {
    // No room on the phone: the session still works, it just cannot be resumed.
  }
}

export function clearSession(storage: Storage): void {
  try {
    storage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

/** The saved session if it is recent and has the right shape; otherwise null. The caller re-checks everything it uses. */
export function loadSession(storage: Storage, now: number): SavedSession | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<SavedSession>;
    if (typeof value.savedAt !== "number" || now - value.savedAt > ASSISTANT_RESUME_MAX_AGE_MS || now < value.savedAt) return null;
    if (!value.draft || !Array.isArray(value.draft.units) || !Array.isArray(value.turns)) return null;
    if (!value.turns.every((turn) => (turn?.role === "technician" || turn?.role === "assistant") && typeof turn.text === "string")) return null;
    const reportId = typeof value.reportId === "string" && REPORT_ID.test(value.reportId) ? value.reportId : undefined;
    return { savedAt: value.savedAt, draft: value.draft, turns: value.turns, ...(reportId ? { reportId } : {}) };
  } catch {
    return null;
  }
}

/** True when there is something worth resuming. */
export const isWorthResuming = (session: SavedSession): boolean => session.turns.some((turn) => turn.role === "technician");
