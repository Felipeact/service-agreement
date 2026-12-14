import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
let pathname = "/pipeline";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const { itemWords } = await import("@/domain/org-settings");
const { SidebarNav } = await import("./sidebar-nav");
const { FOOTER_NAV, MAIN_NAV } = await import("./nav-items");

const hrefOf = (label: string) => [...MAIN_NAV, ...FOOTER_NAV].find((item) => item.label === label)?.href;

describe("navigation", () => {
  test.each([
    ["Pipeline", "/pipeline"],
    ["Agreements", "/agreements"],
    ["Customers", "/customers"],
    ["Sites & equipment", "/sites"],
    ["Settings", "/settings"],
  ])("C156: %s links to %s", (label, href) => {
    expect(hrefOf(label)).toBe(href);
  });

  test("C5348: Templates links to /templates directly after Agreements, with every other link in its place", () => {
    expect(hrefOf("Templates")).toBe("/templates");
    expect(MAIN_NAV.map((item) => item.label)).toEqual(["Pipeline", "Agreements", "Templates", "Customers", "Sites & equipment", "Imports"]);
  });

  test.each([
    ["/templates", true],
    ["/templates/new", true],
    ["/templates/t-1", true],
    ["/agreements", false],
    ["/pipeline", false],
  ])("C5348: on %s the Templates item is current: %s", (path, current) => {
    pathname = path;
    const html = renderToStaticMarkup(createElement(SidebarNav, {}));
    const link = /<a\b[^>]*href="\/templates"[^>]*>(?:<span[^>]*><\/span>)?(?:<svg[\s\S]*?<\/svg>)?Templates<\/a>/.exec(html)?.[0] ?? "";
    expect(link).not.toBe("");
    expect(link.includes('aria-current="page"')).toBe(current);
  });

  test("C1393: Imports links to /imports", () => {
    expect(hrefOf("Imports")).toBe("/imports");
  });

  test("the Task library is gone from the navigation", () => {
    expect([...MAIN_NAV, ...FOOTER_NAV].map((item) => item.label)).not.toContain("Task library");
  });

  test.each([
    ["/agreements", true],
    ["/agreements/ag-1", true],
    ["/pipeline", false],
  ])("C1358: on %s the Agreements item is current: %s", (path, current) => {
    pathname = path;
    const html = renderToStaticMarkup(createElement(SidebarNav, {}));
    const link = /<a\b[^>]*href="\/agreements"[^>]*>(?:<span[^>]*><\/span>)?(?:<svg[\s\S]*?<\/svg>)?Agreements<\/a>/.exec(html)?.[0] ?? "";
    expect(link).not.toBe("");
    expect(link.includes('aria-current="page"')).toBe(current);
  });

  test.each([
    ["/sites", true],
    ["/sites/s-1", true],
    ["/pipeline", false],
    ["/customers", false],
  ])("C1376: on %s the Sites & equipment item is current: %s", (path, current) => {
    pathname = path;
    const html = renderToStaticMarkup(createElement(SidebarNav, {}));
    const link = /<a\b[^>]*href="\/sites"[^>]*>(?:<span[^>]*><\/span>)?(?:<svg[\s\S]*?<\/svg>)?Sites &amp; equipment<\/a>/.exec(html)?.[0] ?? "";
    expect(link).not.toBe("");
    expect(link.includes('aria-current="page"')).toBe(current);
  });

  test.each([
    ["/imports", true],
    ["/imports/j-1", true],
    ["/pipeline", false],
    ["/sites", false],
  ])("C1394: on %s the Imports item is current: %s", (path, current) => {
    pathname = path;
    const html = renderToStaticMarkup(createElement(SidebarNav, {}));
    const link = /<a\b[^>]*href="\/imports"[^>]*>(?:<span[^>]*><\/span>)?(?:<svg[\s\S]*?<\/svg>)?Imports<\/a>/.exec(html)?.[0] ?? "";
    expect(link).not.toBe("");
    expect(link.includes('aria-current="page"')).toBe(current);
  });

  test("C1504: Members links to /members and comes after Settings in the footer navigation", () => {
    expect(hrefOf("Members")).toBe("/members");
    expect(FOOTER_NAV.map((item) => item.label)).toEqual(["Settings", "Members"]);
  });

  test("C1504: Settings and Members are not nav items: the mockup shows them as icons in the account row", () => {
    pathname = "/pipeline";
    const html = renderToStaticMarkup(createElement(SidebarNav, {}));
    expect(html).not.toContain('href="/members"');
    expect(html).not.toContain('href="/settings"');
  });
});

describe("navigation, item words", () => {
  test("C2011: the Sites link is named after the org's plural, and still goes to /sites", () => {
    pathname = "/sites";
    const html = renderToStaticMarkup(createElement(SidebarNav, { words: itemWords("station", "stations") }));
    expect(html).toMatch(/<a\b[^>]*href="\/sites"[^>]*>(?:<span[^>]*><\/span>)?(?:<svg[\s\S]*?<\/svg>)?Sites &amp; stations<\/a>/);
    expect(html).not.toMatch(/equipment/i);
  });

  test("C5743: Reports links to /reports after Imports and appears only when the member may read reports", () => {
    pathname = "/pipeline";
    const withReports = renderToStaticMarkup(createElement(SidebarNav, { reports: true }));
    expect(withReports).toMatch(/href="\/reports"/);
    expect(withReports.indexOf('href="/imports"')).toBeLessThan(withReports.indexOf('href="/reports"'));
    expect(renderToStaticMarkup(createElement(SidebarNav, {}))).not.toContain('href="/reports"');
    expect(renderToStaticMarkup(createElement(SidebarNav, { reports: false }))).not.toContain('href="/reports"');
  });

  test("C5743: the Reports item is current on /reports and on a path under it", () => {
    for (const path of ["/reports", "/reports?from=2027-01-01"]) {
      pathname = path;
      const html = renderToStaticMarkup(createElement(SidebarNav, { reports: true }));
      const link = /<a [^>]*href="[/]reports"[^>]*>/.exec(html)?.[0] ?? "";
      expect(link.includes('aria-current="page"')).toBe(true);
    }
  });
});

describe("the sidebar follows the module", () => {
  const anchors = (html: string) => [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((match) => ({ attrs: match[1] as string, text: (match[2] as string).replace(/<[^>]+>/g, "") }));
  const labels = (html: string) => anchors(html).map((anchor) => anchor.text);
  /** The links marked as the current page. */
  const current = (html: string) => anchors(html).filter((anchor) => anchor.attrs.includes('aria-current="page"')).map((anchor) => /href="([^"]+)"/.exec(anchor.attrs)?.[1]);
  const owner = { technical: { enabled: true, technicianOnly: false }, role: "owner" };

  test("on a Field Reports page an owner sees the module's menu and none of the office links", () => {
    pathname = "/technical-reports/webhook";
    const html = renderToStaticMarkup(createElement(SidebarNav, owner));
    expect(labels(html)).toEqual(["All reports", "New report", "Webhook", "Data retention"]);
    expect(current(html)).toEqual(["/technical-reports/webhook"]);
  });

  test("All reports is current on the list, and New report alone on its page", () => {
    pathname = "/technical-reports";
    expect(current(renderToStaticMarkup(createElement(SidebarNav, owner)))).toEqual(["/technical-reports"]);
    pathname = "/technical-reports/new";
    expect(current(renderToStaticMarkup(createElement(SidebarNav, owner)))).toEqual(["/technical-reports/new"]);
    pathname = "/technical-reports/assistant";
    expect(current(renderToStaticMarkup(createElement(SidebarNav, owner)))).toEqual(["/technical-reports/new"]);
    pathname = "/technical-reports/3f2a";
    expect(current(renderToStaticMarkup(createElement(SidebarNav, owner)))).toEqual(["/technical-reports"]);
    pathname = "/technical-reports/retention";
    expect(current(renderToStaticMarkup(createElement(SidebarNav, owner)))).toEqual(["/technical-reports/retention"]);
  });

  test("a technician sees All reports and New report; an estimator on a Service Pacts page keeps the office links", () => {
    pathname = "/technical-reports";
    expect(labels(renderToStaticMarkup(createElement(SidebarNav, { technical: { enabled: true, technicianOnly: true }, role: "technician" })))).toEqual(["All reports", "New report"]);
    pathname = "/pipeline";
    const office = labels(renderToStaticMarkup(createElement(SidebarNav, { technical: { enabled: true, technicianOnly: false }, role: "estimator" })));
    expect(office).toContain("Pipeline");
    expect(office).not.toContain("All reports");
  });

  test("a company without the module never gets Field Reports links, even on that address", () => {
    pathname = "/technical-reports";
    const html = renderToStaticMarkup(createElement(SidebarNav, { technical: { enabled: false, technicianOnly: false }, role: "owner" }));
    expect(labels(html)).toContain("Pipeline");
    expect(labels(html)).not.toContain("All reports");
  });
});
