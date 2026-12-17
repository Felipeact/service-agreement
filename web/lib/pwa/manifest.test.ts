import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { fieldReportsManifest } from "./manifest";

const publicFile = (path: string) => join(process.cwd(), "public", path);

describe("Field Reports app manifest", () => {
  const manifest = fieldReportsManifest();

  test("is installable: a name, standalone, a start inside its scope, and 192 and 512 icons plus a maskable one", () => {
    expect(manifest.short_name).toBe("Field Reports");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url?.startsWith("/technical-reports")).toBe(true);
    const sizes = (manifest.icons ?? []).map((icon) => `${icon.sizes} ${icon.purpose}`);
    expect(sizes).toEqual(expect.arrayContaining(["192x192 any", "512x512 any", "512x512 maskable"]));
  });

  test("every icon it names is a real file", () => {
    for (const icon of [...(manifest.icons ?? []), ...(manifest.shortcuts ?? []).flatMap((shortcut) => shortcut.icons ?? [])]) expect(existsSync(publicFile(icon.src))).toBe(true);
  });

  test("the shortcuts open New report and the hands-free assistant", () => {
    expect((manifest.shortcuts ?? []).map((shortcut) => shortcut.url)).toEqual(["/technical-reports/new", "/technical-reports/assistant?mode=hands-free"]);
  });

  test("the service worker keeps only public files: the offline page, its icon, the cookie-less offline interview and build files", () => {
    const worker = readFileSync(publicFile("sw.js"), "utf8");
    expect(worker).toContain('request.mode !== "navigate"');
    expect(worker).toContain('const PRECACHE = [OFFLINE_URL, "/pwa/icon-192.png"]');
    expect(worker).toContain('const SHELL_URL = "/field-reports-offline"');
    // The offline interview is always fetched without cookies, so a signed-in phone never stores anything of the member's.
    expect(worker).toMatch(/fetch\(SHELL_URL, \{ credentials: "omit"/);
    // Only two things are ever written: the offline interview, and requests under /_next/static/.
    const writes = worker.match(/cache\.put\([^,]+/g) ?? [];
    expect(writes.sort()).toEqual(["cache.put(SHELL_URL", "cache.put(file", "cache.put(request"].sort());
    expect(worker).toMatch(/if \(url\.pathname\.startsWith\(STATIC_PREFIX\)\) \{[\s\S]*?cache\.put\(request/);
    expect(existsSync(publicFile("offline.html"))).toBe(true);
  });
});
