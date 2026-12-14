import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, test, vi } from "vitest";

vi.mock("@/infrastructure/supabase/session", () => ({ updateSession: vi.fn() }));

const { config, proxy } = await import("./proxy");

const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url });

describe("proxy matcher", () => {
  test.each([
    "/_next/static/chunks/a.js",
    "/_next/image?url=x",
    "/favicon.ico",
    "/logo.svg",
    "/a.png",
    "/a.jpg",
    "/a.jpeg",
    "/a.gif",
    "/a.webp",
    "/a.ico",
    "/demo/walkthrough.mp4",
    "/a.webm",
  ])("C15: does not run for %s", (url) => {
    expect(matches(url)).toBe(false);
  });

  test.each(["/pipeline", "/login", "/auth/confirm"])("C15: runs for %s", (url) => {
    expect(matches(url)).toBe(true);
  });

  test("C1578: the matcher runs the proxy for /search, with or without a query, so a signed-out request is redirected before the page", () => {
    expect(matches("/search")).toBe(true);
    expect(matches("/search?q=tower")).toBe(true);
  });

  test("C856: the matcher runs the proxy for an agreement's PDF, so a signed-out request never reaches the route", () => {
    expect(matches("/agreements/11111111-1111-4111-8111-111111111111/pdf")).toBe(true);
    expect(matches("/agreements/11111111-1111-4111-8111-111111111111/pdf?version=2")).toBe(true);
  });

  test("C15: proxy is the exported handler", () => {
    expect(typeof proxy).toBe("function");
  });
});

describe("proxy matcher on the customer review address", () => {
  test.each(["/review/abc", "/review/abc/pdf", "/review", "/reviews/abc", "/review-x/abc"])("C944: runs for %s, so the session rule decides", (url) => {
    expect(matches(url)).toBe(true);
  });
});
