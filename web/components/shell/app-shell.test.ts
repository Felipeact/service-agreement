import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

const navigation = vi.hoisted(() => ({ pathname: "/pipeline", search: "" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname, useSearchParams: () => new URLSearchParams(navigation.search) }));

const { AppShell } = await import("./app-shell");

const html = renderToStaticMarkup(
  createElement(AppShell, { orgName: "Org", email: "u@x.test", signOut: async () => {} } as ComponentProps<typeof AppShell>, createElement("p", null, "body")),
);

const tag = (source: string, pattern: RegExp) => source.match(pattern)?.[0] ?? "";
const aside = html.slice(html.indexOf("<aside"), html.indexOf("</aside>"));

describe("shell search entries", () => {
  test("C1589: the sidebar holds a GET form to /search with a search input named q, named Search", () => {
    const form = tag(aside, /<form[^>]*>/);
    expect(form).toContain('method="get"');
    expect(form).toContain('action="/search"');
    const input = tag(aside, /<input[^>]*>/);
    expect(input).toContain('type="search"');
    expect(input).toContain('name="q"');
    expect(input).toContain('aria-label="Search"');
  });

  test("C1590: the top bar links to /search as Search with a 44 px square, and the sidebar is hidden below 1024 px", () => {
    const link = tag(html, /<a [^>]*href="\/search"[^>]*>/);
    expect(link).toContain('aria-label="Search"');
    expect(link).toMatch(/class="(?:[^"]*\s)?size-11(?:\s[^"]*)?"/);
    expect(html.indexOf(link)).toBeGreaterThan(html.indexOf("</aside>"));
    expect(link).toMatch(/class="(?:[^"]*\s)?lg:hidden(?:\s[^"]*)?"/);
    expect(tag(html, /<aside[^>]*>/)).toMatch(/class="[^"]*\bhidden\b[^"]*\blg:block\b/);
  });

  test("C1591: the sidebar field is 44 px tall below 1024 px and 34 px from there up", () => {
    const input = tag(aside, /<input[^>]*>/);
    expect(input).toMatch(/class="(?:[^"]*\s)?h-11(?:\s[^"]*)?"/);
    expect(input).toMatch(/class="(?:[^"]*\s)?lg:h-\[34px\](?:\s[^"]*)?"/);
  });
});

describe("Field Reports as an app below 1024px (SP-10)", () => {
  const render = (pathname: string, search = "") => {
    navigation.pathname = pathname;
    navigation.search = search;
    const out = renderToStaticMarkup(
      createElement(AppShell, { orgName: "Org", email: "u@x.test", signOut: async () => {}, role: "technician", newReport: createElement("span", null, "New"), technical: { enabled: true, technicianOnly: true } } as unknown as ComponentProps<typeof AppShell>, createElement("p", null, "body")),
    );
    navigation.pathname = "/pipeline";
    navigation.search = "";
    return out;
  };

  test("the reports list gets the app's top bar and the tab bar (Reports, New report, Me); the web top bar steps aside below 1024px", () => {
    const out = render("/technical-reports");
    expect(out).toContain("data-field-app");
    const tabs = out.slice(out.indexOf('<nav aria-label="App"'), out.indexOf("</nav>", out.indexOf('<nav aria-label="App"')));
    expect(tabs).toMatch(/class="[^"]*\blg:hidden\b/);
    expect(tabs).toContain(">Reports<");
    expect(tabs).toContain('aria-label="New report"');
    expect(tabs).toContain(">Me<");
    expect(tag(out, /<a [^>]*aria-current="page"[^>]*>/)).toContain('href="/technical-reports"');
    expect(out).toMatch(/class="[^"]*field-top-bar[^"]*lg:hidden/);
    expect(out).toMatch(/sticky top-0 z-30 flex h-16 items-center gap-2 max-lg:hidden/);
  });

  test("Me is its own tab screen with a large title, as in the approved mockup", () => {
    const me = render("/technical-reports/me");
    const tabs = me.slice(me.indexOf('<nav aria-label="App"'));
    expect(tag(tabs, /<a [^>]*aria-current="page"[^>]*>/)).toContain('href="/technical-reports/me"');
    expect(me).toMatch(/text-\[30px\][^>]*>Me</);
  });

  test("a report and the typed form are full screen: a back arrow, no tab bar", () => {
    const report = render("/technical-reports/0d6c3f5e-9a51-4c51-8e6b-6f2f3b1b0a11");
    expect(report).not.toContain('aria-label="App"');
    expect(report).toContain('aria-label="Back to Reports"');
    const typing = render("/technical-reports/new", "by=typing");
    expect(typing).not.toContain('aria-label="App"');
    expect(typing).toContain('href="/technical-reports/new"');
  });

  test("Service Pacts keeps the web shell: no tab bar, no app top bar", () => {
    expect(html).not.toContain("data-field-app");
    expect(html).not.toContain('aria-label="App"');
    expect(html).not.toContain("field-top-bar");
  });
});
