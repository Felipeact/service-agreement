// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { WebhookSettings } from "./webhook-settings";
import type { WebhookState } from "../_actions/webhook";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
const save = vi.fn(async (): Promise<WebhookState> => ({ success: true, message: "Saved.", url: "https://hooks.example.com/in", secret: "whsec_abc" }));
const remove = vi.fn(async (): Promise<WebhookState> => ({ success: true, message: "Webhook removed.", url: null, secret: null }));

const render = (url: string | null) => act(() => root.render(createElement(WebhookSettings, { url, save, remove })));
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
const button = (label: string) => [...container.querySelectorAll("button")].find((item) => item.textContent?.trim() === label) as HTMLButtonElement | undefined;
const type = async (value: string) => {
  const input = container.querySelector<HTMLInputElement>("#webhook-url")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.clearAllMocks(); });

describe("WebhookSettings", () => {
  test("starts with nothing to save and no remove button", async () => {
    await render(null);
    expect(button("Save and send a test")!.disabled).toBe(true);
    expect(button("Remove webhook")).toBeUndefined();
  });

  test("saving shows the secret once, and a copy button copies it", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await render(null);
    await type("https://hooks.example.com/in");
    await act(async () => button("Save and send a test")!.click());
    await settle();
    expect(save).toHaveBeenCalledWith("https://hooks.example.com/in");
    expect(container.querySelector('[data-testid="webhook-secret"]')?.textContent).toBe("whsec_abc");
    expect(container.textContent).toContain("We can't show it again");
    await act(async () => button("Copy secret")!.click());
    expect(writeText).toHaveBeenCalledWith("whsec_abc");
    expect(button("Copied")).toBeDefined();
    expect(refresh).toHaveBeenCalled();
  });

  test("a refusal shows its message and no secret", async () => {
    save.mockResolvedValueOnce({ success: false, message: "That address is on a private network. Use a public address." });
    await render(null);
    await type("https://localhost/in");
    await act(async () => button("Save and send a test")!.click());
    await settle();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("private network");
    expect(container.querySelector('[data-testid="webhook-secret"]')).toBeNull();
  });

  test("with a saved address the same address makes a new secret", async () => {
    await render("https://hooks.example.com/in");
    expect(button("Make a new secret")).toBeDefined();
    await type("https://other.example.com/in");
    expect(button("Save and send a test")).toBeDefined();
  });

  test("removing takes a second tap, and Keep it backs out", async () => {
    await render("https://hooks.example.com/in");
    await act(async () => button("Remove webhook")!.click());
    expect(remove).not.toHaveBeenCalled();
    await act(async () => button("Keep it")!.click());
    expect(button("Remove webhook")).toBeDefined();
    await act(async () => button("Remove webhook")!.click());
    await act(async () => button("Yes, remove it")!.click());
    await settle();
    expect(remove).toHaveBeenCalledTimes(1);
    expect((container.querySelector("#webhook-url") as HTMLInputElement).value).toBe("");
  });
});
