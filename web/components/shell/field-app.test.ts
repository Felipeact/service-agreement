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

  it("Me is a tab screen like Reports, and its pages go back to it with the tab bar showing", () => {
    expect(fieldScreen("/technical-reports/me")).toEqual({ title: "Me", back: null, tab: "me", showTabs: true });
    expect(fieldScreen("/technical-reports/me/microphone")).toMatchObject({ title: "Microphone and glasses", showTabs: true, back: { href: "/technical-reports/me", label: "Me" } });
    expect(fieldScreen("/technical-reports/me/help")).toMatchObject({ title: "Help", showTabs: true, back: { href: "/technical-reports/me" } });
  });

  it("a draft's Edit and Finish report open on their own screen and go back to the draft", () => {
    expect(fieldScreen(`/technical-reports/${ID}`, null, "edit")).toMatchObject({ title: "Edit report", showTabs: false, back: { href: `/technical-reports/${ID}`, label: "Report" } });
    expect(fieldScreen(`/technical-reports/${ID}`, null, "send")).toMatchObject({ title: "Finish report", back: { href: `/technical-reports/${ID}` } });
    expect(fieldScreen(`/technical-reports/${ID}`, null, "other").back?.href).toBe("/technical-reports");
  });

  it("the office pages are opened from Me, keep the tab bar and go back to Me", () => {
    expect(fieldScreen("/technical-reports/webhook")).toMatchObject({ title: "Webhook", showTabs: true, back: { href: "/technical-reports/me" } });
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
