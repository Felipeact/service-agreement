/**
 * Photos the technician kept during a live assistant session. A report photo belongs to a saved unit, and the assistant's draft is not
 * saved until the technician saves it in the editor, so the pictures wait on the phone (IndexedDB, which holds files) and are added to
 * the report afterwards. Every call fails soft: with no storage the session still works, it just cannot keep photos.
 */

const DATABASE = "sp-session-photos";
const STORE = "photos";

/** One kept photo: a metadata-free JPEG and the position of the unit it was taken for in the draft. */
export type SessionPhoto = { id: string; unit: number; blob: Blob; takenAt: number };

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

async function run<T, R extends T = T>(mode: IDBTransactionMode, fallback: T, work: (store: IDBObjectStore) => IDBRequest<R>): Promise<T> {
  const db = await open();
  if (!db) return fallback;
  return new Promise<T>((resolve) => {
    const request = work(db.transaction(STORE, mode).objectStore(STORE));
    request.onsuccess = () => { db.close(); resolve(request.result); };
    request.onerror = () => { db.close(); resolve(fallback); };
  });
}

export async function keepSessionPhoto(photo: SessionPhoto): Promise<boolean> {
  return (await run<IDBValidKey | null, IDBValidKey>("readwrite", null, (store) => store.put(photo))) !== null;
}

export async function listSessionPhotos(): Promise<SessionPhoto[]> {
  const all = await run<SessionPhoto[]>("readonly", [], (store) => store.getAll());
  return [...all].sort((a, b) => a.takenAt - b.takenAt);
}

export async function removeSessionPhoto(id: string): Promise<void> {
  await run<undefined, undefined>("readwrite", undefined, (store) => store.delete(id));
}

/** Removes only the named photos, so discarding one conversation leaves photos waiting for another report alone (SP-29). */
export async function removeSessionPhotos(ids: string[]): Promise<void> {
  for (const id of ids) await removeSessionPhoto(id);
}

export async function clearSessionPhotos(): Promise<void> {
  await run<undefined, undefined>("readwrite", undefined, (store) => store.clear());
}

/**
 * Which kept photos can go onto which saved unit. `unitIds[i]` is the saved id of the draft's unit i (null while unsaved). A photo for a
 * unit that has no id yet, or past the unit's limit, is left waiting rather than lost.
 */
export function planUploads(photos: SessionPhoto[], unitIds: (string | null)[], alreadyOnUnit: (unitId: string) => number, limit: number): { photo: SessionPhoto; unitId: string }[] {
  const added = new Map<string, number>();
  const plan: { photo: SessionPhoto; unitId: string }[] = [];
  for (const photo of photos) {
    const unitId = unitIds[photo.unit];
    if (!unitId) continue;
    const count = alreadyOnUnit(unitId) + (added.get(unitId) ?? 0);
    if (count >= limit) continue;
    added.set(unitId, (added.get(unitId) ?? 0) + 1);
    plan.push({ photo, unitId });
  }
  return plan;
}
