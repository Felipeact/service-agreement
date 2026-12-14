import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { isPublicPath, needsSession, redirectTarget } from "./session";

const APP = path.join(__dirname, "..", "..", "app");

/** Every page and route handler under `app/`, as the address it serves (route groups dropped, a dynamic segment as `x`). */
function routes(dir = APP, segments: string[] = [], inApp = false): { url: string; inApp: boolean }[] {
  const found: { url: string; inApp: boolean }[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name.startsWith("_") || name.startsWith("__")) continue;
      const isGroup = name.startsWith("(") && name.endsWith(")");
      const segment = isGroup ? null : name.startsWith("[") ? "x" : name;
      found.push(...routes(full, segment ? [...segments, segment] : segments, inApp || name === "(app)"));
    } else if (/^(page\.tsx|route\.ts)$/.test(name)) {
      found.push({ url: `/${segments.join("/")}`, inApp });
    }
  }
  return found;
}

describe("every address is either public or in a section that needs a session", () => {
  const all = routes();

  test("the walk finds the site and the app", () => {
    expect(all.some((route) => route.url === "/pipeline")).toBe(true);
    expect(all.some((route) => route.url === "/pricing")).toBe(true);
  });

  test.each(all.filter((route) => route.inApp).map((route) => route.url))("%s (signed-in app) sends a signed-out visitor to sign in", (url) => {
    expect(needsSession(url)).toBe(true);
    expect(redirectTarget(url, false)).toBe("/login");
  });

  test.each(all.filter((route) => !route.inApp).map((route) => route.url))("%s is public or needs a session, never unknown", (url) => {
    expect(isPublicPath(url) || needsSession(url)).toBe(true);
  });
});

describe("an unknown address", () => {
  test.each(["/no-such-page", "/pipelines", "/agreement", "/modules", "/modules/other", "/pricing/extra", "/wp-admin"])("%s goes on to the public 404 when signed out", (url) => {
    expect(redirectTarget(url, false)).toBeNull();
  });

  test.each(["/pipeline", "/agreements/123", "/settings/billing", "/technical-reports/new", "/setup", "/oauth/consent", "/api/anything"])("%s, a signed-in section, still asks a signed-out visitor to sign in", (url) => {
    expect(redirectTarget(url, false)).toBe("/login");
  });

  test("signed in, an unknown address is left alone and sign-in goes home", () => {
    expect(redirectTarget("/no-such-page", true)).toBeNull();
    expect(redirectTarget("/login", true)).toBe("/pipeline");
  });
});
