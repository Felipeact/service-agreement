// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ReportEditor } from "./report-editor";
import { blankValues } from "./state";
import type { SaveReportState } from "../_actions/save-report";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn(), back: vi.fn() }) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const save = vi.fn(async (): Promise<SaveReportState> => ({ success: true, id: "r1", message: "Saved." }));

beforeEach(() => {
  window.scrollTo = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(createElement(ReportEditor, { reportId: null, initial: blankValues("sam.lee@example.com"), save })));
});
afterEach(() => { act(() => root.unmount()); container.remove(); window.localStorage.clear(); vi.clearAllMocks(); });

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
const button = (label: string) => [...container.querySelectorAll("button")].find((item) => item.textContent?.trim() === label) as HTMLButtonElement | undefined;
const type = async (id: string, value: string) => {
  const input = container.querySelector<HTMLInputElement>(`#${id}`)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

describe("the five-step report editor", () => {
  test("opens on the first step and shows only its fields", () => {
    expect(container.textContent).toContain("Step 1 of 5");
    expect(container.querySelector("#clientName")).not.toBeNull();
    expect(container.querySelector("#summary")).toBeNull();
  });

  test("stays on the step and shows the error when a required field is empty", async () => {
    await act(async () => button("Next")!.click());
    await settle();
    expect(container.textContent).toContain("Step 1 of 5");
    expect(container.textContent).toContain("Enter the client's name.");
  });

  test("moves forward once the step is valid, then back, keeping what was typed", async () => {
    await type("clientName", "Acme Co");
    await act(async () => button("Next")!.click());
    await settle();
    expect(container.textContent).toContain("Step 2 of 5");
    await act(async () => button("Back")!.click());
    expect((container.querySelector("#clientName") as HTMLInputElement).value).toBe("Acme Co");
  });

  test("does not save when Enter is pressed in a field", async () => {
    await type("clientName", "Acme Co");
    await act(async () => { container.querySelector("#clientName")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Step 2 of 5");
  });

  test("walks to the review and saves from there", async () => {
    await type("clientName", "Acme Co");
    for (let step = 0; step < 4; step += 1) { await act(async () => button("Next")!.click()); await settle(); }
    expect(container.textContent).toContain("Step 5 of 5");
    expect(container.textContent).toContain("Acme Co");
    await act(async () => button("Save draft")!.click());
    await settle();
    expect(save).toHaveBeenCalledTimes(1);
  });

  test("saving from an early step with an invalid field brings the technician back to it", async () => {
    await type("clientName", "Acme Co");
    await act(async () => button("Next")!.click()); await settle();
    await act(async () => button("Add a unit")!.click());
    await act(async () => button("Save draft")!.click()); await settle();
    expect(save).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Enter the type of unit.");
  });
});
