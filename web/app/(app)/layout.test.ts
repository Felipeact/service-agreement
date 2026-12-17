import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { CurrentMember } from "@/application/ports";

const currentMember = vi.fn<() => Promise<CurrentMember>>();
const signOut = vi.fn(async () => {});
const redirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT ${path}`);
});

const pipelineBoard = vi.fn(async () => [] as unknown[]);
const workspaceState = vi.fn<() => Promise<"none" | "pending" | "refused">>();
const getItemWords = vi.fn(async () => ({ singular: "equipment", plural: "equipment", Singular: "Equipment", Plural: "Equipment" }));
const loadBillingUsage = vi.fn(async (_member: { orgId: string; role: string }) => null as unknown);
vi.mock("@/composition", () => ({ getContainer: async () => ({ currentMember, workspaceState, signOut, pipelineBoard, getItemWords, loadBillingUsage, reportModules: async () => [] as string[], clock: { now: () => new Date("2027-12-01T17:00:00Z") } }) }));
vi.mock("next/navigation", () => ({ redirect, usePathname: () => "/pipeline", useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: () => {}, refresh: () => {} }) }));

const { MemberGate } = await import("./member-gate");
const { signOutAction } = await import("./actions");

async function renderLayout() {
  const element = await MemberGate({ children: createElement("p", null, "page body") });
  return renderToStaticMarkup(element).replace(/&#x27;/g, "'");
}

beforeEach(() => {
  vi.clearAllMocks();
  getItemWords.mockResolvedValue({ singular: "equipment", plural: "equipment", Singular: "Equipment", Plural: "Equipment" });
  workspaceState.mockResolvedValue("none");
  loadBillingUsage.mockResolvedValue(null);
});

describe("(app) layout", () => {
  test("C16: a signed-out request is sent to /login", async () => {
    currentMember.mockResolvedValue({ status: "signed_out" });

    await expect(renderLayout()).rejects.toThrow("NEXT_REDIRECT /login");
    expect(redirect).toHaveBeenCalledWith("/login");
  });

  test("C18: a member sees their company and email in the shell", async () => {
    currentMember.mockResolvedValue({
      status: "member",
      userId: "u1",
      email: "owner@example.com",
      orgId: "o1",
      orgName: "Service Pacts",
      role: "owner",
    });
    const html = await renderLayout();

    expect(html).toContain("Service Pacts");
    expect(html).toContain("owner@example.com");
    expect(html).toContain("page body");
  });

  const owner: CurrentMember = { status: "member", userId: "u1", email: "owner@example.com", orgId: "o1", orgName: "Service Pacts", role: "owner" };

  test("the bell links to the follow-ups with their count", async () => {
    currentMember.mockResolvedValue(owner);
    pipelineBoard.mockResolvedValue([
      { stage: "sent", ageDays: 12 }, // sat past the Sent limit
      { stage: "in_progress", ageDays: 1, attention: "Changes requested" },
      { stage: "sent", ageDays: 1 }, // fresh
      { stage: "completed", ageDays: 90 }, // closed, never due
    ]);
    const html = await renderLayout();
    expect(html).toMatch(/<a(?=[^>]*href="\/pipeline\?followups=1")(?=[^>]*aria-label="2 agreements need follow-up")[^>]*>/);
  });

  test("a board that cannot be read leaves the shell up with no count", async () => {
    currentMember.mockResolvedValue(owner);
    pipelineBoard.mockRejectedValue(new Error("down"));
    const html = await renderLayout();
    expect(html).toContain("page body");
    expect(html).toContain("Follow-ups: none due");
  });

  test("C19: a user with no membership sees No workspace yet, a Sign out button and no navigation", async () => {
    currentMember.mockResolvedValue({ status: "no_membership", email: "owner@example.com" });
    const html = await renderLayout();

    expect(html).toContain("No workspace yet");
    expect(html).toContain("Your account isn't part of a company workspace. Ask your company's owner to invite you.");
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Sign out<\/button>/);
    expect(html).not.toContain('href="/pipeline"');
    expect(html).not.toContain("page body");
  });
});

describe("(app) layout, paid workspace state", () => {
  const NO_MEMBERSHIP: CurrentMember = { status: "no_membership", email: "owner@example.com" };
  const MEMBER: CurrentMember = { status: "member", userId: "u1", email: "owner@example.com", orgId: "o1", orgName: "Service Pacts", role: "owner" };

  test("C4220: no membership asks workspaceState once and shows what it answers", async () => {
    currentMember.mockResolvedValue(NO_MEMBERSHIP);
    workspaceState.mockResolvedValue("pending");
    expect(await renderLayout()).toContain("Setting up your workspace");
    expect(workspaceState).toHaveBeenCalledTimes(1);
    workspaceState.mockResolvedValue("refused");
    expect(await renderLayout()).toContain("Your payment was received");
  });

  test("C4220: a member never asks workspaceState", async () => {
    currentMember.mockResolvedValue(MEMBER);
    await renderLayout();
    expect(workspaceState).not.toHaveBeenCalled();
  });

  test("C4220: a signed-out request never asks workspaceState", async () => {
    currentMember.mockResolvedValue({ status: "signed_out" });
    await expect(renderLayout()).rejects.toThrow("NEXT_REDIRECT /login");
    expect(workspaceState).not.toHaveBeenCalled();
  });

  test("C4220: a failing workspaceState leaves today's No workspace yet copy", async () => {
    currentMember.mockResolvedValue(NO_MEMBERSHIP);
    workspaceState.mockRejectedValue(new Error("my_workspace_state failed: 57014"));
    const html = await renderLayout();
    expect(html).toContain("No workspace yet");
    expect(html).not.toContain("Setting up your workspace");
  });
});

describe("sign out", () => {
  test("C21: signs out, then redirects to /login", async () => {
    await expect(signOutAction()).rejects.toThrow("NEXT_REDIRECT /login");
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(redirect).toHaveBeenCalledWith("/login");
    expect(signOut.mock.invocationCallOrder[0]).toBeLessThan(redirect.mock.invocationCallOrder[0]);
  });
});

describe("(app) layout, item words", () => {
  test("C2011: the shell gets the member's org words from the container: the Sites link and a client screen under it say them", async () => {
    const { itemWords } = await import("@/domain/org-settings");
    getItemWords.mockResolvedValue(itemWords("station", "stations"));
    currentMember.mockResolvedValue({ status: "member", userId: "u1", email: "owner@example.com", orgId: "org-9", orgName: "Kettle", role: "owner" });
    const out = await renderLayout();
    expect(out).toContain("Sites &amp; stations");
    expect(getItemWords).toHaveBeenCalledWith("org-9");
  });
});

describe("(app) layout, plan card and counts", () => {
  const owner: CurrentMember = { status: "member", userId: "u1", email: "owner@example.com", orgId: "o1", orgName: "Service Pacts", role: "owner" };
  const card = (stage: string) => ({ stage, id: stage, annualCents: 1000, updatedAt: "2027-11-30T00:00:00Z" });

  test("an owner sees their plan, its live-agreement use and a Manage link to billing", async () => {
    currentMember.mockResolvedValue(owner);
    loadBillingUsage.mockResolvedValue({ plan: "pro", liveAgreements: { used: 4, limit: 50 }, aiImports: { used: 0, limit: 10 }, resetsOn: "2027-12-01" });
    const html = await renderLayout();

    expect(loadBillingUsage).toHaveBeenCalledWith({ orgId: "o1", role: "owner" });
    expect(html).toContain("Agreements made");
    expect(html).toContain("4 / 50");
    expect(html).toMatch(/<a[^>]*href="\/settings\/billing"[^>]*>Manage<\/a>/);
  });

  test("a member the usage reader returns nothing for sees no plan card", async () => {
    currentMember.mockResolvedValue(owner);
    loadBillingUsage.mockResolvedValue(null);

    expect(await renderLayout()).not.toContain("Agreements made");
  });

  test("a plan with no live-agreement limit shows no card, and a failed read leaves the shell up", async () => {
    currentMember.mockResolvedValue(owner);
    loadBillingUsage.mockResolvedValue({ plan: "pro", liveAgreements: { used: 4, limit: null }, aiImports: { used: 0, limit: null }, resetsOn: "2027-12-01" });
    expect(await renderLayout()).not.toContain("Agreements made");

    loadBillingUsage.mockRejectedValue(new Error("down"));
    expect(await renderLayout()).toContain("page body");
  });

  test("Pipeline's badge counts the open agreements, not the closed ones", async () => {
    currentMember.mockResolvedValue(owner);
    pipelineBoard.mockResolvedValue([card("in_progress"), card("sent"), card("accepted"), card("completed"), card("refused")]);

    expect(await renderLayout()).toContain('aria-label="Pipeline, 3"');
  });

  test("the account row shows the role and the avatar initials", async () => {
    currentMember.mockResolvedValue(owner);
    const html = await renderLayout();

    expect(html).toContain("Owner");
    expect(html).toContain(">OW<");
  });
});

describe("(app) layout, Ask AI", () => {
  test("the top bar carries the Ask AI button for every member", async () => {
    currentMember.mockResolvedValue({ status: "member", userId: "u1", email: "v@example.com", orgId: "o1", orgName: "Acme", role: "viewer" });
    expect(await renderLayout()).toContain("Ask AI");
  });
});

describe("the API & MCP portal", () => {
  test("is not in the app's navigation for any role: it lives on its own site", async () => {
    for (const role of ["owner", "admin", "estimator", "viewer"] as const) {
      currentMember.mockResolvedValue({ status: "member", userId: "u1", email: "o@example.com", orgId: "org-1", orgName: "Org", role });
      expect(await renderLayout()).not.toContain("API &amp; MCP");
    }
  });
});

describe("(app) layout, technical reports", () => {
  test("Field Reports is a module in the switcher, not a link among the office links", async () => {
    const { mainNav } = await import("@/components/shell/nav-items");
    const { availableModules } = await import("@/components/shell/modules");
    const words = { singular: "site", plural: "equipment" } as never;
    expect(mainNav(words, true).map((item) => item.label)).not.toContain("Field Reports");
    expect(availableModules({ enabled: true, technicianOnly: false }).map((item) => item.name)).toEqual(["Service Pacts", "Field Reports"]);
    expect(availableModules({ enabled: true, technicianOnly: true }).map((item) => item.name)).toEqual(["Field Reports"]);
    expect(availableModules({ enabled: false, technicianOnly: false }).map((item) => item.name)).toEqual(["Service Pacts"]);
  });
});
