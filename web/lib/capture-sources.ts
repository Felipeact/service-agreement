import { captureSources, classifyMicrophone, type AudioCaptureSource, type CaptureSource } from "@/domain/technical-reports/capture-source";

/**
 * The browser side of capture sources: the microphones the phone can see (its own, a Bluetooth headset, a pair of smart glasses),
 * the technician's choice remembered on this device, and opening one. Every call fails soft so the assistant still starts on the
 * phone's own microphone.
 */

const KEY = "sp-assistant-mic";

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

/** The microphone picked last time on this device, or null for the phone's default. */
export function loadMicrophoneChoice(storage: Storage): string | null {
  try {
    const value = storage.getItem(KEY);
    return value && value.length <= 512 ? value : null;
  } catch {
    return null;
  }
}

/** Remembers the technician's choice on this device; null goes back to the phone's default. */
export function saveMicrophoneChoice(storage: Storage, id: string | null): void {
  try {
    if (id === null) storage.removeItem(KEY);
    else storage.setItem(KEY, id);
  } catch {
    // No room: the choice is simply not remembered.
  }
}

/** The microphones the browser can see. Names appear only once the site has been allowed the microphone. */
export async function listMicrophones(devices: Pick<MediaDevices, "enumerateDevices"> | undefined): Promise<CaptureSource[]> {
  if (!devices?.enumerateDevices) return [];
  try {
    const all = await devices.enumerateDevices();
    return captureSources(all.filter((device) => device.kind === "audioinput").map((device) => ({ id: device.deviceId, label: device.label })));
  } catch {
    return [];
  }
}

const VOICE: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, channelCount: 1 };

/** What a microphone track says it is: its kind from its name, for the live screen. */
export function sourceOfTrack(track: MediaStreamTrack | undefined, id: string | null): CaptureSource {
  const label = track?.label ?? "";
  return { id: id ?? "default", kind: classifyMicrophone(label), label };
}

/**
 * Opens a microphone as a capture source. A chosen device that is off or out of range falls back to the phone's default instead of
 * failing, and `onLost` runs once if the track ends mid-session (glasses taken off, out of range, flat battery).
 */
export function browserMicrophone(devices: Pick<MediaDevices, "getUserMedia">, id: string | null): AudioCaptureSource<MediaStream> {
  return {
    source: { id: id ?? "default", kind: "phone", label: "" },
    async open(onLost) {
      let stream: MediaStream;
      try {
        stream = await devices.getUserMedia({ audio: id ? { ...VOICE, deviceId: { exact: id } } : VOICE });
      } catch (err) {
        if (!id) throw err;
        stream = await devices.getUserMedia({ audio: VOICE });
      }
      const track = stream.getAudioTracks()[0];
      let isLost = false;
      track?.addEventListener("ended", () => {
        if (isLost) return;
        isLost = true;
        onLost();
      });
      return stream;
    },
  };
}

type WakeLockSentinelLike = { release: () => Promise<void>; addEventListener?: (type: "release", listener: () => void) => void };
type WakeLockLike = { request: (type: "screen") => Promise<WakeLockSentinelLike> };

/**
 * Keeps the screen on while a session runs, so the phone in a pocket does not lock and stop the microphone. The browser drops the
 * lock whenever the page is hidden, so it is taken again when the app comes back. Returns false when the browser has no wake lock.
 */
export function keepScreenOn(target: { wakeLock?: WakeLockLike } | undefined, page: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener"> | undefined) {
  const wakeLock = target?.wakeLock;
  if (!wakeLock || !page) return { isSupported: false, release: () => undefined };
  let sentinel: WakeLockSentinelLike | null = null;
  let isReleased = false;
  const take = () => {
    if (isReleased || page.visibilityState !== "visible") return;
    void wakeLock.request("screen").then((lock) => {
      if (isReleased) return void lock.release().catch(() => undefined);
      sentinel = lock;
    }).catch(() => undefined);
  };
  const handleVisibility = () => take();
  page.addEventListener("visibilitychange", handleVisibility);
  take();
  return {
    isSupported: true,
    release: () => {
      isReleased = true;
      page.removeEventListener("visibilitychange", handleVisibility);
      void sentinel?.release().catch(() => undefined);
      sentinel = null;
    },
  };
}

/**
 * The microphones the browser can see, and whether it showed their names. Without names (the microphone not allowed yet) a pair of
 * glasses cannot be told from the phone's own microphone, so the glasses status says "not checked yet" instead of "no glasses".
 */
export async function scanMicrophones(devices: Pick<MediaDevices, "enumerateDevices"> | undefined): Promise<{ sources: CaptureSource[]; areNamesShown: boolean }> {
  if (!devices?.enumerateDevices) return { sources: [], areNamesShown: false };
  try {
    const inputs = (await devices.enumerateDevices()).filter((device) => device.kind === "audioinput");
    return {
      sources: captureSources(inputs.map((device) => ({ id: device.deviceId, label: device.label }))),
      areNamesShown: inputs.some((device) => device.label.trim() !== ""),
    };
  } catch {
    return { sources: [], areNamesShown: false };
  }
}

const PROMPT_KEY = "sp-glasses-prompt";

/** True when the technician said on this device that they don't use glasses, so the connect prompt stays folded. */
export function isGlassesPromptHidden(storage: Pick<globalThis.Storage, "getItem">): boolean {
  try {
    return storage.getItem(PROMPT_KEY) === "hidden";
  } catch {
    return false;
  }
}

/** Remembers on this device whether to fold the glasses connect prompt. */
export function setGlassesPromptHidden(storage: Pick<globalThis.Storage, "setItem" | "removeItem">, isHidden: boolean): void {
  try {
    if (isHidden) storage.setItem(PROMPT_KEY, "hidden");
    else storage.removeItem(PROMPT_KEY);
  } catch {
    // No room: the prompt simply shows again next time.
  }
}
