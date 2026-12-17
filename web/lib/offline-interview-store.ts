/**
 * The offline interview kept on the phone (SP-8): each answer, and the audio of each spoken answer, in IndexedDB, which holds files. The
 * photos go with the assistant's session photos (lib/session-photos.ts) under the answer's id, so they are added to the report after it
 * is saved, like any photo from a live session. Everything here is cleared once the report draft is made, on Discard and on sign-out.
 * Every call fails soft: with no storage the screen says so instead of recording.
 */
import type { InterviewAnswer } from "@/domain/technical-reports/offline-interview";

const DATABASE = "sp-offline-interview";
const ANSWERS = "answers";
const AUDIO = "audio";

/** An answer's recording: the audio as the browser made it (webm or mp4). */
export type AnswerAudio = { id: string; blob: Blob };

/** Answers older than this are dropped when the interview is opened: a week is long enough to find signal. */
export const INTERVIEW_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(ANSWERS, { keyPath: "id" });
      request.result.createObjectStore(AUDIO, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

async function run<T>(stores: string[], mode: IDBTransactionMode, fallback: T, work: (transaction: IDBTransaction) => IDBRequest | void): Promise<T> {
  const db = await open();
  if (!db) return fallback;
  return new Promise<T>((resolve) => {
    const transaction = db.transaction(stores, mode);
    const request = work(transaction);
    transaction.oncomplete = () => { db.close(); resolve(request ? (request.result as T) : (true as T)); };
    transaction.onerror = () => { db.close(); resolve(fallback); };
    transaction.onabort = () => { db.close(); resolve(fallback); };
  });
}

/** Keeps one answer, with its recording when it has one. False when the phone could not keep it. */
export async function keepAnswer(answer: InterviewAnswer, audio?: Blob): Promise<boolean> {
  return run<boolean>([ANSWERS, AUDIO], "readwrite", false, (transaction) => {
    transaction.objectStore(ANSWERS).put(answer);
    if (audio) transaction.objectStore(AUDIO).put({ id: answer.id, blob: audio } satisfies AnswerAudio);
  });
}

/** The answers in the order they were given, without answers older than a week. */
export async function listAnswers(now: number = Date.now()): Promise<InterviewAnswer[]> {
  const all = await run<InterviewAnswer[]>([ANSWERS], "readonly", [], (transaction) => transaction.objectStore(ANSWERS).getAll());
  const fresh = all.filter((answer) => now - answer.takenAt < INTERVIEW_MAX_AGE_MS);
  if (fresh.length !== all.length && fresh.length === 0) await clearInterview();
  return [...fresh].sort((a, b) => a.takenAt - b.takenAt);
}

export async function readAudio(id: string): Promise<Blob | null> {
  const found = await run<AnswerAudio | undefined>([AUDIO], "readonly", undefined, (transaction) => transaction.objectStore(AUDIO).get(id));
  return found?.blob ?? null;
}

/** Stores the words of an answer once they are known, so a second try never transcribes the same audio again. */
export async function saveTranscript(answer: InterviewAnswer, transcript: string): Promise<boolean> {
  return run<boolean>([ANSWERS], "readwrite", false, (transaction) => {
    transaction.objectStore(ANSWERS).put({ ...answer, transcript });
  });
}

/** Removes the last answer, for Back. */
export async function removeAnswer(id: string): Promise<void> {
  await run<boolean>([ANSWERS, AUDIO], "readwrite", false, (transaction) => {
    transaction.objectStore(ANSWERS).delete(id);
    transaction.objectStore(AUDIO).delete(id);
  });
}

export async function clearInterview(): Promise<void> {
  await run<boolean>([ANSWERS, AUDIO], "readwrite", false, (transaction) => {
    transaction.objectStore(ANSWERS).clear();
    transaction.objectStore(AUDIO).clear();
  });
}
