import { describe, expect, it } from "vitest";
import { itemWords } from "@/domain/org-settings";
import { servicePactsScreen } from "./sp-app";

const ID = "0d6c3f5e-9a51-4c51-8e6b-6f2f3b1b0a11";

describe("servicePactsScreen (SP-22)", () => {
  it("Pipeline, Agreements, Customers and More are tab screens: large title, tab bar, no back arrow", () => {
    expect(servicePactsScreen("/pipeline")).toEqual({ title: "Pipeline", back: null, tab: "pipeline", showTabs: true });
    expect(servicePactsScreen("/agreements/")).toMatchObject({ tab: "agreements", showTabs: true, back: null });
    expect(servicePactsScreen("/customers")).toMatchObject({ tab: "customers", title: "Customers" });
    expect(servicePactsScreen("/more")).toMatchObject({ tab: "more", title: "More" });
  });

  it("the lists More holds keep the tab bar and go back to More", () => {
    expect(servicePactsScreen("/templates")).toEqual({ title: "Templates", back: { href: "/more", label: "More" }, tab: null, showTabs: true });
    expect(servicePactsScreen("/sites", itemWords("unit", "units"))).toMatchObject({ title: "Sites & units", back: { href: "/more" } });
    expect(servicePactsScreen("/settings/billing")).toMatchObject({ title: "Billing", showTabs: true });
    expect(servicePactsScreen("/members").back?.href).toBe("/more");
  });

  it("a record is full screen and goes back to where the person came from, else its list", () => {
    expect(servicePactsScreen(`/agreements/${ID}`)).toEqual({ title: "Agreement", back: { href: "/agreements", label: "Agreements", fromHistory: true }, tab: null, showTabs: false });
    expect(servicePactsScreen(`/customers/${ID}`)).toMatchObject({ title: "Customer", showTabs: false, back: { href: "/customers", fromHistory: true } });
    expect(servicePactsScreen(`/contracts/${ID}`)).toMatchObject({ title: "Contract", back: { href: "/agreements" } });
  });

  it("a record's forms go back to the record", () => {
    expect(servicePactsScreen(`/customers/${ID}/edit`)).toEqual({ title: "Edit customer", back: { href: `/customers/${ID}`, label: "Customer" }, tab: null, showTabs: false });
    expect(servicePactsScreen(`/customers/${ID}/sites/new`)).toMatchObject({ title: "New site", back: { href: `/customers/${ID}`, label: "Customer" } });
    expect(servicePactsScreen(`/customers/${ID}/contacts/new`).title).toBe("New contact");
    expect(servicePactsScreen(`/sites/${ID}/import`)).toMatchObject({ title: "Import a list", back: { href: `/sites/${ID}`, label: "Site" } });
    expect(servicePactsScreen(`/templates/${ID}/preview`)).toMatchObject({ title: "Preview", back: { href: `/templates/${ID}` } });
  });

  it("new records go back to their list; edits of a contact or equipment go back where they were opened", () => {
    expect(servicePactsScreen("/customers/new")).toEqual({ title: "New customer", back: { href: "/customers", label: "Customers" }, tab: null, showTabs: false });
    expect(servicePactsScreen("/templates/new").title).toBe("New template");
    expect(servicePactsScreen("/templates/contract")).toMatchObject({ title: "Contract wording", back: { href: "/templates" } });
    expect(servicePactsScreen(`/contacts/${ID}/edit`)).toMatchObject({ title: "Edit contact", back: { fromHistory: true } });
    expect(servicePactsScreen(`/assets/${ID}/edit`)).toMatchObject({ title: "Edit equipment", back: { fromHistory: true } });
  });
});
