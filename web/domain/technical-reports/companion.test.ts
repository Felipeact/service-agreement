import { describe, expect, test } from "vitest";
import { captureErrorText, captureRequest, COMPANION_VERSION, glassesStatusText, MAX_PHOTO_BASE64, parseCompanionMessage } from "./companion";

const msg = (body: Record<string, unknown>) => JSON.stringify({ v: COMPANION_VERSION, ...body });

describe("parseCompanionMessage", () => {
  test("reads hello, state, photo and error", () => {
    expect(parseCompanionMessage(msg({ type: "hello", app: "Service Pacts Glasses", platform: "android", version: 1 }))).toEqual({ type: "hello", app: "Service Pacts Glasses", platform: "android", version: 1 });
    expect(parseCompanionMessage(msg({ type: "state", glasses: "connected", deviceName: " Ray-Ban Meta " }))).toEqual({ type: "state", glasses: "connected", deviceName: "Ray-Ban Meta" });
    expect(parseCompanionMessage(msg({ type: "photo", id: "c1", mime: "image/jpeg", data: "AAAA", width: 1280, height: 960 }))).toEqual({ type: "photo", id: "c1", mime: "image/jpeg", data: "AAAA", width: 1280, height: 960 });
    expect(parseCompanionMessage(msg({ type: "error", id: "c1", code: "busy", message: "busy" }))).toEqual({ type: "error", id: "c1", code: "busy", message: "busy" });
  });

  test("accepts an object as well as a JSON string", () => {
    expect(parseCompanionMessage({ v: COMPANION_VERSION, type: "state", glasses: "disconnected", deviceName: "" })).toEqual({ type: "state", glasses: "disconnected", deviceName: "" });
  });

  test("a photo taken on the glasses alone has no id", () => {
    expect(parseCompanionMessage(msg({ type: "photo", mime: "image/jpeg", data: "AAAA" }))).toMatchObject({ id: null, width: 0, height: 0 });
  });

  test("an unknown error code becomes failed", () => {
    expect(parseCompanionMessage(msg({ type: "error", id: "c2", code: "weird" }))).toMatchObject({ code: "failed", message: "" });
  });

  test("drops anything that is not a valid message of this version", () => {
    expect(parseCompanionMessage("not json")).toBeNull();
    expect(parseCompanionMessage(null)).toBeNull();
    expect(parseCompanionMessage(JSON.stringify({ v: 2, type: "hello", platform: "ios" }))).toBeNull();
    expect(parseCompanionMessage(msg({ type: "hello", platform: "windows" }))).toBeNull();
    expect(parseCompanionMessage(msg({ type: "state", glasses: "maybe" }))).toBeNull();
    expect(parseCompanionMessage(msg({ type: "photo", mime: "image/png", data: "AAAA" }))).toBeNull();
    expect(parseCompanionMessage(msg({ type: "photo", mime: "image/jpeg", data: "<script>" }))).toBeNull();
    expect(parseCompanionMessage(msg({ type: "photo", mime: "image/jpeg", data: "A".repeat(MAX_PHOTO_BASE64 + 4) }))).toBeNull();
    expect(parseCompanionMessage(msg({ type: "launch-rockets" }))).toBeNull();
  });

  test("ignores an id that is not a plain token", () => {
    expect(parseCompanionMessage(msg({ type: "photo", id: "../etc", mime: "image/jpeg", data: "AAAA" }))).toMatchObject({ id: null });
  });
});

describe("requests and words", () => {
  test("a capture request carries its id and purpose", () => {
    expect(captureRequest("c9", "nameplate")).toEqual({ v: COMPANION_VERSION, type: "capture", id: "c9", purpose: "nameplate" });
  });

  test("errors are said in plain words", () => {
    expect(captureErrorText("not-connected")).toContain("Meta AI app");
    expect(captureErrorText("failed")).toContain("Add a photo");
  });

  test("status line names the glasses", () => {
    expect(glassesStatusText("connected", "Ray-Ban Meta")).toBe("Ray-Ban Meta connected");
    expect(glassesStatusText("disconnected", "")).toBe("Glasses not connected");
    expect(glassesStatusText("unregistered", "Ray-Ban Meta")).toBe("Glasses not set up");
  });
});
