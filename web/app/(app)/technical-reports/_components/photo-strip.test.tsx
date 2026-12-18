// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LIMITS } from "@/domain/technical-reports";
import { PhotoStrip } from "./photo-strip";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const reencodeToJpeg = vi.fn(async (file: File) => new Blob([file.name], { type: "image/jpeg" }));
vi.mock("@/lib/reencode-image", () => ({ reencodeToJpeg: (file: File) => reencodeToJpeg(file) }));
const companion = vi.hoisted(() => ({ value: { bridge: null as unknown, status: { glasses: "unregistered", deviceName: "", platform: null as string | null } } }));
vi.mock("@/lib/use-companion", () => ({ useCompanion: () => companion.value }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const upload = vi.fn(async () => ({ success: true as const, message: "" }));
const remove = vi.fn();

const mount = (count = 0) => act(() => root.render(createElement(PhotoStrip, {
  reportId: "r1",
  unitId: "u1",
  unitIndex: 0,
  photos: Array.from({ length: count }, (_, position) => ({ id: `p${position}`, position, caption: "", url: null })) as never,
  actions: { upload, remove },
})));
const button = (label: string) => [...container.querySelectorAll("button")].find((item) => item.textContent?.trim() === label) as HTMLButtonElement;
const pick = (input: HTMLInputElement, names: string[]) => act(async () => {
  Object.defineProperty(input, "files", { configurable: true, value: names.map((name) => new File([name], name, { type: "image/jpeg" })) });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 0));
});

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.clearAllMocks();
  companion.value = { bridge: null, status: { glasses: "unregistered", deviceName: "", platform: null } };
});

describe("PhotoStrip, From your glasses", () => {
  test("opens the library for several photos and says where glasses photos are", async () => {
    mount();
    const glassesInput = container.querySelectorAll("input[type=file]")[1] as HTMLInputElement;
    const clicked = vi.spyOn(glassesInput, "click").mockImplementation(() => undefined);
    await act(async () => button("From your glasses").click());
    expect(clicked).toHaveBeenCalled();
    expect(glassesInput.multiple).toBe(true);
    expect(container.textContent).toContain("Meta AI app");
  });

  test("re-encodes and adds each picked photo, which drops its location", async () => {
    mount();
    await pick(container.querySelectorAll("input[type=file]")[1] as HTMLInputElement, ["a.jpg", "b.jpg"]);
    expect(reencodeToJpeg).toHaveBeenCalledTimes(2);
    expect(upload).toHaveBeenCalledTimes(2);
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("adds only what still fits on the unit and says the rest were left out", async () => {
    mount(LIMITS.photosPerUnit - 1);
    await pick(container.querySelectorAll("input[type=file]")[1] as HTMLInputElement, ["a.jpg", "b.jpg", "c.jpg"]);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(container.querySelector("[role=alert]")?.textContent).toContain("the rest were left out");
  });
});

describe("PhotoStrip, Take with glasses (companion app)", () => {
  const bridge = (capture: () => Promise<Blob>) => ({ capture: vi.fn(capture), connect: vi.fn() });

  test("is not offered in an ordinary browser", () => {
    mount();
    expect(button("Take with glasses")).toBeUndefined();
  });

  test("takes one photo from the glasses and adds it re-encoded", async () => {
    const glasses = bridge(async () => new Blob(["frame"], { type: "image/jpeg" }));
    companion.value = { bridge: glasses, status: { glasses: "connected", deviceName: "Ray-Ban Meta", platform: "android" } };
    mount();
    expect(container.textContent).toContain("Ray-Ban Meta connected");
    await act(async () => { button("Take with glasses").click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(glasses.capture).toHaveBeenCalledWith("photo");
    expect(reencodeToJpeg).toHaveBeenCalledOnce();
    expect(upload).toHaveBeenCalledOnce();
  });

  test("is off while the glasses are not connected and offers to connect them", async () => {
    const glasses = bridge(async () => new Blob());
    companion.value = { bridge: glasses, status: { glasses: "disconnected", deviceName: "", platform: "ios" } };
    mount();
    expect(button("Take with glasses").disabled).toBe(true);
    await act(async () => button("Connect glasses").click());
    expect(glasses.connect).toHaveBeenCalledOnce();
  });

  test("says why when the glasses fail", async () => {
    companion.value = { bridge: bridge(async () => { throw new Error("The glasses are busy with another photo."); }), status: { glasses: "connected", deviceName: "", platform: "android" } };
    mount();
    await act(async () => { button("Take with glasses").click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(upload).not.toHaveBeenCalled();
    expect(container.querySelector("[role=alert]")?.textContent).toContain("busy");
  });
});
