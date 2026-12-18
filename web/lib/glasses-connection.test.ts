import { describe, expect, test } from "vitest";
import { isGlassesPromptHidden, scanMicrophones, setGlassesPromptHidden } from "./capture-sources";

const device = (deviceId: string, label: string, kind: MediaDeviceKind = "audioinput") => ({ deviceId, label, kind, groupId: "", toJSON: () => ({}) }) as MediaDeviceInfo;

describe("scanMicrophones", () => {
  test("lists microphones and says whether names were shown", async () => {
    const result = await scanMicrophones({ enumerateDevices: async () => [device("p", "iPhone Microphone"), device("g", "Ray-Ban Meta"), device("c", "Back camera", "videoinput")] });
    expect(result.areNamesShown).toBe(true);
    expect(result.sources.map((source) => source.kind)).toEqual(["glasses", "phone"]);
  });

  test("hidden names, no media devices and errors fail soft", async () => {
    expect((await scanMicrophones({ enumerateDevices: async () => [device("x", "")] })).areNamesShown).toBe(false);
    expect(await scanMicrophones(undefined)).toEqual({ sources: [], areNamesShown: false });
    expect(await scanMicrophones({ enumerateDevices: async () => { throw new Error("no"); } })).toEqual({ sources: [], areNamesShown: false });
  });
});

describe("glasses prompt", () => {
  test("is folded and shown again on this device, and survives broken storage", () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value), removeItem: (key: string) => void values.delete(key) };
    expect(isGlassesPromptHidden(storage)).toBe(false);
    setGlassesPromptHidden(storage, true);
    expect(isGlassesPromptHidden(storage)).toBe(true);
    setGlassesPromptHidden(storage, false);
    expect(isGlassesPromptHidden(storage)).toBe(false);
    const broken = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); }, removeItem: () => { throw new Error("no"); } };
    expect(isGlassesPromptHidden(broken)).toBe(false);
    expect(() => setGlassesPromptHidden(broken, true)).not.toThrow();
  });
});
