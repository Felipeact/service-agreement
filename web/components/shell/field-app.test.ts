import { describe, expect, it } from "vitest";
import { fieldScreen, isKeyboardOpen } from "./field-app";

const ID = "0d6c3f5e-9a51-4c51-8e6b-6f2f3b1b0a11";

describe("fieldScreen (SP-10)", () => {
  it("the reports list is the Reports tab, with the tab bar and no back arrow", () => {
    expect(fieldScreen("/technical-reports")).toEqual({ title: "Reports", back: null, tab: "reports", showTabs: true });
    expect(fieldScreen("/technical-reports/").tab).toBe("reports");
  });

  it("the New report choice is the New tab, and the typed form goes back to it without the tab bar", () => {
    expect(fieldScreen("/technical-reports/new")).toMatchObject({ tab: "new", showTabs: true, back: null });
    expect(fieldScreen("/technical-reports/new", "typing")).toMatchObject({ tab: null, showTabs: false, back: { href: "/technical-reports/new" } });
  });

  it("a report and the assistant are full screen, with a back arrow to the list", () => {
    expect(fieldScreen(`/technical-reports/${ID}`)).toMatchObject({ title: "Report", showTabs: false, back: { href: "/technical-reports", label: "Reports" } });
    expect(fieldScreen("/technical-reports/assistant?mode=hands-free")).toMatchObject({ title: "Pacts", showTabs: false });
  });

  it("the office pages keep the tab bar and go back to the list", () => {
    expect(fieldScreen("/technical-reports/webhook")).toMatchObject({ title: "Webhook", showTabs: true, back: { href: "/technical-reports" } });
    expect(fieldScreen("/technical-reports/retention")).toMatchObject({ title: "Data retention", showTabs: true });
  });

  it("an unknown page under the module still has a way back", () => {
    expect(fieldScreen("/technical-reports/something").back?.href).toBe("/technical-reports");
  });
});

describe("isKeyboardOpen", () => {
  it("is true only when the visible area shrinks by more than a quarter", () => {
    expect(isKeyboardOpen(800, 844)).toBe(false);
    expect(isKeyboardOpen(500, 844)).toBe(true);
    expect(isKeyboardOpen(500, 0)).toBe(false);
  });
});
