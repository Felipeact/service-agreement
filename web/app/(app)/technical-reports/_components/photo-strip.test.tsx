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
