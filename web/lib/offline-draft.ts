/**
 * A technician's unsent edits, kept on the phone so a report written with no signal is not lost.
 *
 * Pure logic over a storage-like object (the browser's `localStorage` in the app, a fake in tests).
 * Each copy remembers a fingerprint of the saved version it was started from, so a later change
 * made elsewhere is noticed and the technician chooses which one to keep.
 */

/** The part of `Storage` this module needs. */
export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

export const DRAFT_PREFIX = "sp-report-draft:";

/** Local copies older than this are dropped when read: a draft left for a month is stale. */
export const DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export type LocalDraft<T> = {
  /** What the technician typed. */
  values: T;
  /** Fingerprint of the saved version this copy started from; "new" has none. */
  base: string;
  /** When it was written, in epoch milliseconds. */
  savedAt: number;
};

/** What the editor should do with the copy it found. */
export type DraftCheck<T> =
  | { kind: "none" }
  | { kind: "same" }
  | { kind: "restore"; draft: LocalDraft<T> }
  | { kind: "conflict"; draft: LocalDraft<T> };

export const draftKey = (reportId: string | null): string => `${DRAFT_PREFIX}${reportId ?? "new"}`;

/** A stable text for a set of values, used to tell whether the saved version moved. */
export const fingerprint = (values: unknown): string => JSON.stringify(values);

export function writeDraft<T>(storage: DraftStorage, reportId: string | null, values: T, base: string, now: number): boolean {
  try {
    storage.setItem(draftKey(reportId), JSON.stringify({ values, base, savedAt: now } satisfies LocalDraft<T>));
    return true;
  } catch {
    // Storage full or blocked: the caller shows that nothing was kept on the phone.
    return false;
  }
}

export function readDraft<T>(storage: DraftStorage, reportId: string | null, now: number): LocalDraft<T> | null {
  const key = draftKey(reportId);
  const raw = storage.getItem(key);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LocalDraft<T>>;
    const isValid = parsed && typeof parsed.base === "string" && typeof parsed.savedAt === "number" && parsed.values !== undefined;
    if (!isValid || now - (parsed.savedAt as number) > DRAFT_MAX_AGE_MS) {
      storage.removeItem(key);
      return null;
    }
    return parsed as LocalDraft<T>;
  } catch {
    storage.removeItem(key);
    return null;
  }
}

export function clearDraft(storage: DraftStorage, reportId: string | null): void {
  storage.removeItem(draftKey(reportId));
}

/** Removes every local copy; used on sign-out so a shared phone keeps no one's report. */
export function clearAllDrafts(storage: DraftStorage): void {
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key !== null && key.startsWith(DRAFT_PREFIX)) keys.push(key);
  }
  for (const key of keys) storage.removeItem(key);
}

/**
 * Compares a stored copy with the version the server just gave us.
 * - nothing stored, or identical to the saved version: nothing to offer;
 * - started from this same saved version: offer to restore;
 * - started from an older saved version: the report changed since, so the technician chooses.
 */
export function checkDraft<T>(draft: LocalDraft<T> | null, serverValues: T): DraftCheck<T> {
  if (draft === null) return { kind: "none" };
  const server = fingerprint(serverValues);
  if (fingerprint(draft.values) === server) return { kind: "same" };
  return draft.base === server ? { kind: "restore", draft } : { kind: "conflict", draft };
}

/** True when a failed save looks like a missing connection rather than a refusal. */
export function isOfflineFailure(error: unknown, isOnline: boolean): boolean {
  if (!isOnline) return true;
  return error instanceof TypeError || (error instanceof Error && /fetch|network|load failed/i.test(error.message));
}
