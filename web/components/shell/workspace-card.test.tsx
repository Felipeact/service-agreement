// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { FIELD_REPORTS, SERVICE_PACTS } from "./modules";

let pathname = "/pipeline";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const { WorkspaceCard } = await import("./workspace-card");

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  pathname = "/pipeline";
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  // Radix measures its trigger; jsdom has no layout.
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never;
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.scrollIntoView ??= () => {};
});
afterEach(() => { act(() => root.unmount()); container.remove(); document.body.innerHTML = ""; });

const render = (props: Parameters<typeof WorkspaceCard>[0]) => act(() => root.render(createElement(WorkspaceCard, props)));

describe("WorkspaceCard", () => {
  test("with one module it is a plain card, not a menu", async () => {
    await render({ orgName: "Acme HVAC", planName: "Business", modules: [SERVICE_PACTS] });
    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).toContain("Service Pacts");
    expect(container.textContent).toContain("Business");
    expect(container.textContent).toContain("Acme HVAC");
  });

  test("with Field Reports switched on it is a menu button named after the current module", async () => {
    await render({ orgName: "Acme HVAC", planName: "Business", modules: [SERVICE_PACTS, FIELD_REPORTS] });
    const trigger = container.querySelector("button")!;
    expect(trigger.getAttribute("aria-label")).toBe("Switch module. Current: Service Pacts");
    expect(container.textContent).toContain("Business");
  });

  test("on a Field Reports page the card says Field Reports, with a Module badge in place of the plan", async () => {
    pathname = "/technical-reports/webhook";
    await render({ orgName: "Acme HVAC", planName: "Business", modules: [SERVICE_PACTS, FIELD_REPORTS] });
    expect(container.querySelector("button")!.getAttribute("aria-label")).toBe("Switch module. Current: Field Reports");
    expect(container.textContent).toContain("Field Reports");
    expect(container.textContent).toContain("Module");
    expect(container.textContent).not.toContain("Business");
  });

  test("opening the menu lists both modules as links, the current one marked", async () => {
    await render({ orgName: "Acme HVAC", planName: "Business", modules: [SERVICE_PACTS, FIELD_REPORTS] });
    const trigger = container.querySelector("button")!;
    await act(async () => { trigger.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" })); });
    const links = [...document.body.querySelectorAll('[role="menuitem"] a, a[role="menuitem"]')] as HTMLAnchorElement[];
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/pipeline", "/technical-reports"]);
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual(["true", null]);
    expect(document.body.textContent).toContain("Technical reports from the job site");
  });
});
