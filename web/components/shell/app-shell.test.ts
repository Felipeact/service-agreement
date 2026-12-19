import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

const navigation = vi.hoisted(() => ({ pathname: "/pipeline", search: "" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname, useSearchParams: () => new URLSearchParams(navigation.search), useRouter: () => ({ push: () => {} }) }));

const { AppShell } = await import("./app-shell");

const shell = (props: Partial<ComponentProps<typeof AppShell>> = {}, pathname = "/pipeline", search = "") => {
  navigation.pathname = pathname;
  navigation.search = search;
  const out = renderToStaticMarkup(
    createElement(AppShell, { orgName: "Blue Heron Mechanical", email: "felipe@x.test", signOut: async () => {}, ...props } as ComponentProps<typeof AppShell>, createElement("p", null, "body")),
  );
  navigation.pathname = "/pipeline";
  navigation.search = "";
  return out;
};
const html = shell({ plan: { planName: "Team", used: 23, limit: 60, canManage: true }, reports: true });
const tag = (source: string, pattern: RegExp) => source.match(pattern)?.[0] ?? "";
const aside = html.slice(html.indexOf("<aside"), html.indexOf("</aside>"));

describe("the app frame from the approved redesign mockup (SP-41)", () => {
  test("the sidebar holds the workspace card, the menu in the mockup's order, the quota, the foot links and Sign out", () => {
    expect(aside).toContain('<span class="mark" aria-hidden="true">BH</span>');
    expect(aside).toContain("<b>Blue Heron Mechanical</b><small>Team plan</small>");
    const labels = [...aside.matchAll(/<a class="it"[^>]*>(?:<svg[\s\S]*?<\/svg>)([^<]*)/g)].map((m) => m[1]);
    expect(labels).toEqual(["Pipeline", "Agreements", "Templates", "Customers", "Sites &amp; equipment", "Imports", "Reports", "Settings", "Members", "Billing"]);
    expect(aside).toContain(`<a class="it" aria-current="page" href="/pipeline">`);
    expect(aside).toContain("<b>23 / 60</b>");
    expect(aside).toMatch(/<button type="submit" class="it">[\s\S]*Sign out<\/button>/);
  });

  test("the top bar links to search with ⌘K, then Ask AI and the account avatar", () => {
    const link = tag(html, /<a class="search"[^>]*>/);
    expect(link).toContain('href="/search"');
    expect(link).toContain('aria-label="Search"');
    expect(html).toContain('<button type="button" class="avatar" aria-label="Account menu for felipe@x.test"');
  });

  test("below 1024px the menu button opens the same sidebar in a drawer", () => {
    expect(html).toMatch(/<button class="app-menu" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="app-drawer"/);
    expect(html).toContain('id="app-drawer"');
  });

  test("the page sits in the white panel's main region, after the top bar", () => {
    expect(html).toMatch(/<main id="main-content" tabindex="-1" class="rd-live app-page"[^>]*><p>body<\/p><\/main>/);
    expect(html.indexOf('class="topbar"')).toBeLessThan(html.indexOf("<main"));
  });

  test("Billing and the quota show only for a member who manages the plan", () => {
    const viewer = shell({ plan: { planName: "Team", used: 2, limit: 15, canManage: false } });
    expect(viewer).not.toContain('href="/settings/billing"');
    expect(viewer).toContain('class="quota"');
  });
});

describe("Field Reports in the shell", () => {
  const technician = (pathname: string, search = "") =>
    shell({ role: "technician", newReport: createElement("span", null, "New"), technical: { enabled: true, technicianOnly: true } }, pathname, search);

  const tabBar = (out: string) => out.slice(out.lastIndexOf("<nav", out.indexOf("field-tab-bar")), out.indexOf("</nav>", out.indexOf("field-tab-bar")));

  test("the reports list gets the app's tab bar (Reports, +, Me) with Reports current", () => {
    const out = technician("/technical-reports");
    expect(out).toContain("data-field-app");
    expect(out).toContain('class="app fr"');
    const tabs = tabBar(out);
    expect(tabs).toContain(">Reports</a>");
    expect(tabs).toContain('aria-label="New report"');
    expect(tabs).toContain(">Me</a>");
    expect(tag(tabs, /<a [^>]*aria-current="page"[^>]*>/)).toContain('href="/technical-reports"');
  });

  test("Me is its own tab", () => {
    const me = technician("/technical-reports/me");
    const tabs = tabBar(me);
    expect(tag(tabs, /<a [^>]*aria-current="page"[^>]*>/)).toContain('href="/technical-reports/me"');
  });

  test("a report and the typed form are full screen: no tab bar", () => {
    expect(technician("/technical-reports/0d6c3f5e-9a51-4c51-8e6b-6f2f3b1b0a11")).not.toContain("field-tab-bar");
    expect(technician("/technical-reports/new", "by=typing")).not.toContain("field-tab-bar");
  });

  test("the app bar has a large title on a tab and a back arrow on a report (SP-21)", () => {
    const list = technician("/technical-reports");
    const listBar = list.slice(list.indexOf("field-top-bar"), list.indexOf('class="topbar"'));
    expect(listBar).toContain(">Reports</p>");
    expect(listBar).toContain('aria-label="Search reports"');
    const report = technician("/technical-reports/0d6c3f5e-9a51-4c51-8e6b-6f2f3b1b0a11");
    const reportBar = report.slice(report.indexOf("field-top-bar"), report.indexOf('class="topbar"'));
    expect(reportBar).toContain('href="/technical-reports"');
    expect(reportBar).toContain(">Report</p>");
  });

  test("the Field Reports menu follows the mockup: Reports, New report, Hands free, Me", () => {
    const out = technician("/technical-reports");
    const side = out.slice(out.indexOf("<aside"), out.indexOf("</aside>"));
    const labels = [...side.matchAll(/<a class="it"[^>]*>(?:<svg[\s\S]*?<\/svg>)([^<]*)/g)].map((m) => m[1]);
    expect(labels).toEqual(["Reports", "New report", "Hands free", "Me"]);
  });

  test("Service Pacts has its own app bars, not Field Reports' (SP-22)", () => {
    expect(html).not.toContain("data-field-app");
    expect(html).toContain("data-phone-app");
    expect(html).not.toContain('aria-label="New report"');
  });
});

describe("Service Pacts as an app on a phone (SP-22)", () => {
  const office = (pathname: string, newAgreement?: ReturnType<typeof createElement>) => shell({ role: "owner", newAgreement }, pathname);
  const tabBar = (out: string) => out.slice(out.lastIndexOf("<nav", out.indexOf("sp-tab-bar")), out.indexOf("</nav>", out.indexOf("sp-tab-bar")));

  test("Pipeline gets the tab bar (Pipeline, Agreements, +, Customers, More) with Pipeline current and a large title", () => {
    const out = office("/pipeline", createElement("button", { type: "button" }, "New agreement"));
    const tabs = tabBar(out);
    expect([...tabs.matchAll(/<\/svg>([^<]+)<\/a>/g)].map((m) => m[1])).toEqual(["Pipeline", "Agreements", "Customers", "More"]);
    expect(tag(tabs, /<a [^>]*aria-current="page"[^>]*>/)).toContain('href="/pipeline"');
    expect(tabs).toContain('<li class="sp-plus flex justify-center"><button type="button">New agreement</button></li>');
    expect(out).toContain(">Pipeline</p>");
  });

  test("a viewer gets no + on the tab bar", () => {
    expect(tabBar(office("/customers"))).toContain('<span class="block w-14"></span>');
  });

  test("an agreement is full screen: a back arrow, no tab bar", () => {
    const out = office("/agreements/0d6c3f5e-9a51-4c51-8e6b-6f2f3b1b0a11");
    expect(out).not.toContain("sp-tab-bar");
    const bar = out.slice(out.indexOf("field-top-bar"), out.indexOf('class="topbar"'));
    expect(bar).toContain('href="/agreements"');
    expect(bar).toContain(">Agreement</p>");
  });

  test("Templates keeps the tab bar and goes back to More", () => {
    const out = office("/templates");
    expect(out).toContain("sp-tab-bar");
    const bar = out.slice(out.indexOf("field-top-bar"), out.indexOf('class="topbar"'));
    expect(bar).toContain('href="/more"');
  });
});
