import { existsSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

const { default: NotFound, metadata } = await import("./not-found");

const html = renderToStaticMarkup(createElement(NotFound)).replace(/&#x27;/g, "'");
const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("the public 404 says what happened: a tab title, one h1, and the way back home", () => {
  expect(metadata.title).toBe("Page not found");
  expect(html.match(/<h1\b/g)).toHaveLength(1);
  expect(text).toContain("This page isn't on the plan.");
  expect(text).toContain("The address may be old or mistyped.");
  expect(html).toMatch(/<a [^>]*href="\/"[^>]*>\s*Go home\s*<\/a>/);
});

test("every internal link on the 404 goes to a page that exists", () => {
  // Anchors only, without in-page fragments: the logo is an inline SVG and `/trades#hvac` is the trades page.
  const hrefs = [...new Set([...html.matchAll(/<a\b[^>]*\bhref="(\/[^"#?]*)[^"]*"/g)].map((match) => match[1]))];
  expect(hrefs.length).toBeGreaterThan(8);
  for (const href of hrefs) {
    const page = href === "/" ? path.join(__dirname, "page.tsx") : path.join(__dirname, href.slice(1), "page.tsx");
    expect(existsSync(page), href).toBe(true);
  }
});

test("it offers the way home, the demo and sign-in", () => {
  for (const href of ['href="/"', 'href="/demo"', 'href="/login"']) expect(html).toContain(href);
});
