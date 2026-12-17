// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AssistantSession, spokenNotes } from "./assistant-session";
import { blankValues } from "./state";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const blank = blankValues("tech@example.test");
let container: HTMLDivElement;
let root: Root;
const start = vi.fn(async () => ({ success: false as const, message: "The assistant is not available right now. You can write the report by hand." }));
const getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop: vi.fn() }], getAudioTracks: () => [{ label: "Bottom microphone", addEventListener: vi.fn() }] }));

const REPORT_ID = "0d6c3f5e-9a51-4c51-8e6b-6f2f3b1b0a11";
const save = vi.fn(async () => ({ success: true as const, id: REPORT_ID, message: "Saved." }));
const mount = () => act(() => root.render(createElement(AssistantSession, { blank, start, turn: vi.fn(), speak: vi.fn(), readPlate: vi.fn(), end: vi.fn(), save })));
const keptSession = (clientName: string, reportId?: string) => window.localStorage.setItem("sp-assistant-session", JSON.stringify({
  savedAt: Date.now(),
  draft: { kind: "preventive_maintenance", clientName, siteAddress: "", summary: "", description: "", recommended: "", units: [{ tag: "RTU-2", type: "", model: "", serial: "", items: [] }] },
  turns: [{ role: "technician", text: `Rooftop unit two at ${clientName || "the dentist"}` }],
  ...(reportId ? { reportId } : {}),
}));
const waitForSave = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 1400)); });
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
const button = (label: string) => [...container.querySelectorAll("button")].find((item) => item.textContent?.trim() === label) as HTMLButtonElement | undefined;
const click = (label: string) => act(async () => button(label)!.click());

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  vi.stubGlobal("AudioWorkletNode", class {});
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  window.localStorage.clear();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("AssistantSession", () => {
  test("starts idle with the microphone off and says what it does", () => {
    mount();
    expect(container.querySelector("[role=status]")!.textContent).toBe("Ready");
    expect(button("Start talking")).toBeDefined();
    expect(button("End session")).toBeUndefined();
  });

  test("shows the notice about recording near people on the first start, before anything is captured", async () => {
    mount();
    await click("Start talking");
    expect(container.querySelector("[role=dialog]")?.textContent).toContain("get their agreement first");
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
    await click("Not now");
    expect(container.querySelector("[role=dialog]")).toBeNull();
  });

  test("after the notice is accepted it asks for the microphone, then the pass; a refused pass says so and stays off", async () => {
    mount();
    await click("Start talking");
    await click("Continue");
    await settle();
    expect(window.localStorage.getItem("sp-assistant-notice")).toBe("yes");
    expect(getUserMedia).toHaveBeenCalledOnce();
    expect(start).toHaveBeenCalledOnce();
    expect(container.querySelector("[role=alert]")!.textContent).toContain("write the report by hand");
    expect(container.querySelector("[role=status]")!.textContent).toBe("Ready");
  });

  test("does not show the notice again once accepted", async () => {
    window.localStorage.setItem("sp-assistant-notice", "yes");
    mount();
    await click("Start talking");
    await settle();
    expect(container.querySelector("[role=dialog]")).toBeNull();
    expect(start).toHaveBeenCalled();
  });

  test("a refused microphone says how to allow it and never asks for a pass", async () => {
    window.localStorage.setItem("sp-assistant-notice", "yes");
    getUserMedia.mockRejectedValueOnce(new Error("denied"));
    mount();
    await click("Start talking");
    await settle();
    expect(container.querySelector("[role=alert]")!.textContent).toContain("Allow the microphone");
    expect(start).not.toHaveBeenCalled();
  });

  test("a browser that cannot do live audio says so instead of failing", async () => {
    vi.stubGlobal("AudioWorkletNode", undefined);
    window.localStorage.setItem("sp-assistant-notice", "yes");
    mount();
    await click("Start talking");
    await settle();
    expect(container.querySelector("[role=alert]")!.textContent).toContain("can't run the assistant");
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  test("a refused start offers typing the report instead", async () => {
    window.localStorage.setItem("sp-assistant-notice", "yes");
    mount();
    await click("Start talking");
    await settle();
    const link = [...container.querySelectorAll("a")].find((item) => item.textContent === "Type the report instead");
    expect(link?.getAttribute("href")).toBe("/technical-reports/new?by=typing");
  });

  test("with only the phone's microphone it offers to find paired glasses", async () => {
    mount();
    await settle();
    expect(button("Find my glasses")).toBeDefined();
    expect(container.querySelector("select")).toBeNull();
  });

  test("lists paired glasses, remembers the choice on this phone and listens through them", async () => {
    const enumerateDevices = vi.fn(async () => [
      { kind: "audioinput", deviceId: "phone-mic", label: "Bottom microphone" },
      { kind: "audioinput", deviceId: "rb", label: "Ray-Ban Meta" },
    ]);
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia, enumerateDevices } });
    window.localStorage.setItem("sp-assistant-notice", "yes");
    mount();
    await settle();
    const select = container.querySelector("select") as HTMLSelectElement;
    expect([...select.options].map((option) => option.textContent)).toEqual(["This phone (default)", "Glasses · Ray-Ban Meta", "Bottom microphone"]);
    await act(async () => {
      select.value = "rb";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(window.localStorage.getItem("sp-assistant-mic")).toBe("rb");
    await click("Start talking");
    await settle();
    expect(getUserMedia).toHaveBeenCalledWith({ audio: expect.objectContaining({ deviceId: { exact: "rb" } }) });
  });

  test("tells the technician what to know before using glasses", () => {
    mount();
    const help = [...container.querySelectorAll("details")].find((item) => item.textContent?.includes("Using smart glasses"));
    expect(help?.textContent).toContain("Hey Meta");
    expect(help?.textContent).toContain("Keep this app open");
  });

  test("a conversation that knows the client is saved as a draft report, and the phone remembers which one (SP-10)", async () => {
    keptSession("Harbour View Dental");
    mount();
    await settle();
    await click("Resume");
    await waitForSave();
    expect(save).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledWith(null, expect.objectContaining({ clientName: "Harbour View Dental", units: [expect.objectContaining({ tag: "RTU-2", type: "Unit" })] }));
    expect(JSON.parse(window.localStorage.getItem("sp-assistant-session")!).reportId).toBe(REPORT_ID);
  });

  test("a resumed conversation keeps updating the same draft, and one with no client yet stays on the phone", async () => {
    keptSession("Harbour View Dental", REPORT_ID);
    mount();
    await settle();
    await click("Resume");
    await waitForSave();
    expect(save).toHaveBeenCalledWith(REPORT_ID, expect.objectContaining({ clientName: "Harbour View Dental" }));
    act(() => root.unmount());
    root = createRoot(container);
    save.mockClear();
    keptSession("");
    mount();
    await settle();
    await click("Resume");
    await waitForSave();
    expect(save).not.toHaveBeenCalled();
  });

  test("spokenNotes keeps only what the technician said, one line each, so their words survive a failed assistant", () => {
    expect(spokenNotes([
      { role: "assistant", text: "Hi, what are we working on?" },
      { role: "technician", text: " Rooftop unit two at Harbour Street " },
      { role: "assistant", text: "Got it." },
      { role: "technician", text: "Filters changed, belt is worn." },
    ])).toBe("Rooftop unit two at Harbour Street\nFilters changed, belt is worn.");
  });
});
