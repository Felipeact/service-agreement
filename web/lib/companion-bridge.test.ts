import { afterEach, describe, expect, test, vi } from "vitest";
import { COMPANION_VERSION } from "@/domain/technical-reports/companion";
import { COMPANION_EVENT, companionPhotoSource, findCompanion, isInCompanion } from "./companion-bridge";

function fakeWindow(kind: "android" | "ios" | "browser") {
  const target = new EventTarget();
  const sent: Record<string, unknown>[] = [];
  const poster = { postMessage: (message: string) => sent.push(JSON.parse(message)) };
  const win = Object.assign(target, kind === "android" ? { ServicePactsCompanion: poster } : kind === "ios" ? { webkit: { messageHandlers: { servicePacts: poster } } } : {});
  const reply = (body: Record<string, unknown>) => target.dispatchEvent(new CustomEvent(COMPANION_EVENT, { detail: JSON.stringify({ v: COMPANION_VERSION, ...body }) }));
  return { win: win as never, sent, reply };
}

afterEach(() => vi.useRealTimers());

describe("findCompanion", () => {
  test("is null in an ordinary browser", () => {
    const { win } = fakeWindow("browser");
    expect(findCompanion(win)).toBeNull();
    expect(isInCompanion(win)).toBe(false);
    expect(findCompanion(undefined)).toBeNull();
  });

  test("says hello on Android and on iOS", () => {
    for (const kind of ["android", "ios"] as const) {
      const { win, sent } = fakeWindow(kind);
      expect(isInCompanion(win)).toBe(true);
      findCompanion(win);
      expect(sent).toEqual([{ v: COMPANION_VERSION, type: "hello" }]);
    }
  });

  test("keeps the glasses' status and tells subscribers", () => {
    const { win, reply } = fakeWindow("android");
    const bridge = findCompanion(win)!;
    const seen = vi.fn();
    bridge.subscribe(seen);
    reply({ type: "hello", platform: "android", app: "x" });
    reply({ type: "state", glasses: "connected", deviceName: "Ray-Ban Meta" });
    expect(bridge.status()).toEqual({ glasses: "connected", deviceName: "Ray-Ban Meta", platform: "android" });
    expect(seen).toHaveBeenCalledTimes(2);
  });

  test("ignores broken messages", () => {
    const { win } = fakeWindow("android");
    const bridge = findCompanion(win)!;
    (win as EventTarget).dispatchEvent(new CustomEvent(COMPANION_EVENT, { detail: "{oops" }));
    expect(bridge.status().glasses).toBe("unregistered");
  });
});

describe("capture", () => {
  test("refuses when the glasses are not connected", async () => {
    const { win, sent } = fakeWindow("android");
    const bridge = findCompanion(win)!;
    await expect(bridge.capture("photo")).rejects.toThrow("not connected");
    expect(sent).toHaveLength(1);
  });

  test("asks for a photo and resolves with the JPEG of the same id", async () => {
    const { win, sent, reply } = fakeWindow("android");
    const bridge = findCompanion(win, () => "c1")!;
    reply({ type: "state", glasses: "connected", deviceName: "" });
    const photo = companionPhotoSource(bridge).pick();
    expect(sent.at(-1)).toEqual({ v: COMPANION_VERSION, type: "capture", id: "c1", purpose: "photo" });
    reply({ type: "photo", id: "other", mime: "image/jpeg", data: "AAAA" });
    reply({ type: "photo", id: "c1", mime: "image/jpeg", data: btoa("jpeg") });
    const [blob] = await photo;
    expect(blob.type).toBe("image/jpeg");
    expect(await blob.text()).toBe("jpeg");
  });

  test("rejects with plain words on an error, a drop or a timeout", async () => {
    vi.useFakeTimers();
    const { win, reply } = fakeWindow("ios");
    let n = 0;
    const bridge = findCompanion(win, () => `c${(n += 1)}`)!;
    reply({ type: "state", glasses: "connected", deviceName: "" });
    const failed = bridge.capture("photo");
    reply({ type: "error", id: "c1", code: "busy" });
    await expect(failed).rejects.toThrow("busy");
    const late = bridge.capture("nameplate", 1000);
    vi.advanceTimersByTime(1001);
    await expect(late).rejects.toThrow("in time");
    const dropped = bridge.capture("photo");
    reply({ type: "state", glasses: "disconnected", deviceName: "" });
    await expect(dropped).rejects.toThrow("not connected");
  });

  test("hands photos taken on the glasses alone to their listeners, and stops after close", () => {
    const { win, reply } = fakeWindow("android");
    const bridge = findCompanion(win)!;
    const heard = vi.fn();
    bridge.onGlassesPhoto(heard);
    reply({ type: "photo", mime: "image/jpeg", data: "AAAA" });
    expect(heard).toHaveBeenCalledOnce();
    bridge.close();
    reply({ type: "photo", mime: "image/jpeg", data: "AAAA" });
    expect(heard).toHaveBeenCalledOnce();
  });
});
