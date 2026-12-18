import type { PhotoCaptureSource } from "@/domain/technical-reports/capture-source";
import {
  captureErrorText,
  captureRequest,
  COMPANION_VERSION,
  parseCompanionMessage,
  type CapturePurpose,
  type CompanionMessage,
  type CompanionRequest,
  type GlassesState,
} from "@/domain/technical-reports/companion";

/**
 * The browser side of the companion bridge (SP-6). Inside the native glasses app the page finds a message port the app put on
 * `window` (Android: `ServicePactsCompanion.postMessage`, iOS: `webkit.messageHandlers.servicePacts.postMessage`) and hears back
 * through `sp-companion` events on `window`. In an ordinary browser there is no port, so `findCompanion` returns null and nothing
 * changes. Contract: docs/companion/bridge.md.
 */

/** The event the native app dispatches on `window`, with one message (a JSON string) as `detail`. */
export const COMPANION_EVENT = "sp-companion";

/** How long to wait for a photo before giving up. The glasses wake the camera first, which can take a few seconds. */
export const CAPTURE_TIMEOUT_MS = 20_000;

type Poster = { postMessage: (message: string) => void };
type CompanionWindow = Pick<Window, "addEventListener" | "removeEventListener"> & {
  ServicePactsCompanion?: Poster;
  webkit?: { messageHandlers?: { servicePacts?: Poster } };
};

/** The state of the glasses as the page last heard it. */
export type CompanionStatus = { glasses: GlassesState; deviceName: string; platform: "ios" | "android" | null };

/** The companion as the page uses it: its status, a way to follow it, a photo on request, and photos taken on the glasses alone. */
export type CompanionBridge = {
  status(): CompanionStatus;
  subscribe(listener: (status: CompanionStatus) => void): () => void;
  onGlassesPhoto(listener: (photo: Blob) => void): () => void;
  capture(purpose: CapturePurpose, timeoutMs?: number): Promise<Blob>;
  connect(): void;
  close(): void;
};

/** Decodes the photo's base64 into a JPEG Blob. */
export function photoBlob(data: string): Blob {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: "image/jpeg" });
}

function findPoster(target: CompanionWindow): Poster | null {
  const android = target.ServicePactsCompanion;
  if (android && typeof android.postMessage === "function") return android;
  const ios = target.webkit?.messageHandlers?.servicePacts;
  if (ios && typeof ios.postMessage === "function") return ios;
  return null;
}

/** True when the page runs inside the companion app. */
export function isInCompanion(target: CompanionWindow | undefined): boolean {
  return target !== undefined && findPoster(target) !== null;
}

let counter = 0;
const nextId = () => `c${Date.now().toString(36)}-${(counter += 1).toString(36)}`;

/**
 * Connects to the companion app, or returns null in an ordinary browser. It says hello, keeps the glasses' status, answers each
 * capture with the photo of the same id (or a plain-words error), and hands photos taken on the glasses alone to `onGlassesPhoto`.
 */
export function findCompanion(target: CompanionWindow | undefined, makeId: () => string = nextId): CompanionBridge | null {
  if (!target) return null;
  const poster = findPoster(target);
  if (!poster) return null;
  let status: CompanionStatus = { glasses: "unregistered", deviceName: "", platform: null };
  const listeners = new Set<(status: CompanionStatus) => void>();
  const photoListeners = new Set<(photo: Blob) => void>();
  const pending = new Map<string, { resolve: (photo: Blob) => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> }>();

  const send = (request: CompanionRequest) => {
    try {
      poster.postMessage(JSON.stringify(request));
    } catch {
      // The app went away; pending captures time out.
    }
  };
  const setStatus = (next: CompanionStatus) => {
    status = next;
    for (const listener of listeners) listener(status);
  };
  const settle = (id: string, outcome: { photo: Blob } | { error: Error }) => {
    const waiting = pending.get(id);
    if (!waiting) return;
    pending.delete(id);
    clearTimeout(waiting.timer);
    if ("photo" in outcome) waiting.resolve(outcome.photo);
    else waiting.reject(outcome.error);
  };
  const handle = (message: CompanionMessage) => {
    switch (message.type) {
      case "hello":
        setStatus({ ...status, platform: message.platform });
        return;
      case "state":
        setStatus({ ...status, glasses: message.glasses, deviceName: message.deviceName });
        if (message.glasses !== "connected") for (const id of [...pending.keys()]) settle(id, { error: new Error(captureErrorText("not-connected")) });
        return;
      case "photo": {
        const photo = photoBlob(message.data);
        if (message.id === null) for (const listener of photoListeners) listener(photo);
        else settle(message.id, { photo });
        return;
      }
      case "error":
        if (message.id !== null) settle(message.id, { error: new Error(captureErrorText(message.code)) });
        return;
    }
  };
  const handleEvent = (event: Event) => {
    const message = parseCompanionMessage((event as CustomEvent<unknown>).detail);
    if (message) handle(message);
  };
  target.addEventListener(COMPANION_EVENT, handleEvent);
  send({ v: COMPANION_VERSION, type: "hello" });

  return {
    status: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onGlassesPhoto(listener) {
      photoListeners.add(listener);
      return () => photoListeners.delete(listener);
    },
    capture(purpose, timeoutMs = CAPTURE_TIMEOUT_MS) {
      if (status.glasses !== "connected") return Promise.reject(new Error(captureErrorText("not-connected")));
      const id = makeId();
      return new Promise<Blob>((resolve, reject) => {
        const timer = setTimeout(() => settle(id, { error: new Error(captureErrorText("timeout")) }), timeoutMs);
        pending.set(id, { resolve, reject, timer });
        send(captureRequest(id, purpose));
      });
    },
    connect: () => send({ v: COMPANION_VERSION, type: "connect" }),
    close() {
      target.removeEventListener(COMPANION_EVENT, handleEvent);
      for (const id of [...pending.keys()]) settle(id, { error: new Error("The glasses connection was closed.") });
      listeners.clear();
      photoListeners.clear();
    },
  };
}

/** The companion as a photo source for a unit: one photo from the glasses' camera per pick. Each is re-encoded before upload. */
export function companionPhotoSource(bridge: CompanionBridge): PhotoCaptureSource<Blob> {
  return { kind: "companion", pick: async () => [await bridge.capture("photo")] };
}

let shared: CompanionBridge | null | undefined;

/** The one bridge for this page, made on first use; null in an ordinary browser or on the server. */
export function sharedCompanion(): CompanionBridge | null {
  if (typeof window === "undefined") return null;
  if (shared === undefined) shared = findCompanion(window as unknown as CompanionWindow);
  return shared;
}
