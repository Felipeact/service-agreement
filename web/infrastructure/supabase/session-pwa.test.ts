import { describe, expect, test } from "vitest";
import { PWA } from "@/lib/pwa/manifest";
import { redirectTarget } from "./session";

describe("the installable app's files", () => {
  test("the manifest, the worker and the offline page load without a session (browsers fetch them without cookies)", () => {
    for (const path of [PWA.manifestPath, PWA.serviceWorkerPath, PWA.offlinePath]) expect(redirectTarget(path, false)).toBeNull();
  });

  test("the app's own pages still need a session", () => {
    expect(redirectTarget("/technical-reports", false)).toBe("/login");
  });
});
