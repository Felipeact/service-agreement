import { describe, expect, test, vi } from "vitest";
import { browserMicrophone, keepScreenOn, listMicrophones, loadMicrophoneChoice, saveMicrophoneChoice, sourceOfTrack } from "./capture-sources";

function memoryStorage() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value), removeItem: (key: string) => void values.delete(key) };
}

function fakeStream() {
  const listeners: Array<() => void> = [];
  const track = { label: "Ray-Ban Meta", addEventListener: (_type: string, listener: () => void) => listeners.push(listener) };
  return { stream: { getAudioTracks: () => [track] } as unknown as MediaStream, end: () => listeners.forEach((listener) => listener()) };
}

describe("microphone choice", () => {
  test("is remembered on this device and cleared back to the phone", () => {
    const storage = memoryStorage();
    expect(loadMicrophoneChoice(storage)).toBeNull();
    saveMicrophoneChoice(storage, "rb");
    expect(loadMicrophoneChoice(storage)).toBe("rb");
    saveMicrophoneChoice(storage, null);
    expect(loadMicrophoneChoice(storage)).toBeNull();
  });

  test("survives storage that throws", () => {
    const broken = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); }, removeItem: () => { throw new Error("no"); } };
    expect(loadMicrophoneChoice(broken)).toBeNull();
    expect(() => saveMicrophoneChoice(broken, "rb")).not.toThrow();
  });
});

describe("listMicrophones", () => {
  test("lists only microphones, glasses first", async () => {
    const devices = { enumerateDevices: async () => [
      { kind: "audioinput", deviceId: "phone", label: "Bottom microphone" },
      { kind: "videoinput", deviceId: "cam", label: "Back camera" },
      { kind: "audioinput", deviceId: "rb", label: "Ray-Ban Meta" },
    ] as MediaDeviceInfo[] };
    expect((await listMicrophones(devices)).map((source) => source.id)).toEqual(["rb", "phone"]);
  });

  test("is empty when the browser cannot list devices", async () => {
    expect(await listMicrophones(undefined)).toEqual([]);
    expect(await listMicrophones({ enumerateDevices: async () => { throw new Error("no"); } })).toEqual([]);
  });
});

describe("browserMicrophone", () => {
  test("opens the chosen device and tells once when it is lost", async () => {
    const { stream, end } = fakeStream();
    const getUserMedia = vi.fn(async () => stream);
    const onLost = vi.fn();
    await browserMicrophone({ getUserMedia }, "rb").open(onLost);
    expect(getUserMedia).toHaveBeenCalledWith({ audio: expect.objectContaining({ deviceId: { exact: "rb" }, echoCancellation: true }) });
    end();
    end();
    expect(onLost).toHaveBeenCalledTimes(1);
  });

  test("falls back to the phone's default when the chosen glasses are off", async () => {
    const { stream } = fakeStream();
    const getUserMedia = vi.fn().mockRejectedValueOnce(new Error("OverconstrainedError")).mockResolvedValueOnce(stream);
    await browserMicrophone({ getUserMedia }, "rb").open(() => undefined);
    expect(getUserMedia).toHaveBeenLastCalledWith({ audio: expect.not.objectContaining({ deviceId: expect.anything() }) });
  });

  test("passes the refusal on when even the default microphone is not allowed", async () => {
    const getUserMedia = vi.fn().mockRejectedValue(new Error("NotAllowedError"));
    await expect(browserMicrophone({ getUserMedia }, null).open(() => undefined)).rejects.toThrow("NotAllowedError");
  });

  test("a track's name says what kind of microphone it is", () => {
    expect(sourceOfTrack({ label: "Oakley Meta HSTN" } as MediaStreamTrack, "x").kind).toBe("glasses");
    expect(sourceOfTrack(undefined, null)).toEqual({ id: "default", kind: "phone", label: "" });
  });
});

describe("keepScreenOn", () => {
  function fakePage() {
    const listeners: Array<() => void> = [];
    const page = { visibilityState: "visible" as DocumentVisibilityState, addEventListener: (_type: string, listener: () => void) => listeners.push(listener), removeEventListener: vi.fn() };
    return { page: page as unknown as Document, show: () => { page.visibilityState = "visible"; listeners.forEach((listener) => listener()); }, hide: () => { page.visibilityState = "hidden"; } };
  }

  test("takes the lock, takes it again when the app comes back, and lets it go at the end", async () => {
    const release = vi.fn(async () => undefined);
    const request = vi.fn(async () => ({ release }));
    const { page, show, hide } = fakePage();
    const lock = keepScreenOn({ wakeLock: { request } }, page);
    expect(lock.isSupported).toBe(true);
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(1);
    hide();
    show();
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(2);
    await Promise.resolve();
    lock.release();
    expect(release).toHaveBeenCalled();
    expect(page.removeEventListener).toHaveBeenCalled();
  });

  test("says so when the browser has no wake lock", () => {
    expect(keepScreenOn({}, fakePage().page).isSupported).toBe(false);
  });
});
