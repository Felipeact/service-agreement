import { describe, expect, test } from "vitest";
import { isAppleMobile, isInstalled } from "./install-app";

const win = (standaloneQuery: boolean, standalone?: boolean) => ({ matchMedia: () => ({ matches: standaloneQuery }) as MediaQueryList, navigator: { standalone } as unknown as Navigator });

describe("install offer", () => {
  test("is not made inside the installed app, on Android or on an iPhone", () => {
    expect(isInstalled(win(true))).toBe(true);
    expect(isInstalled(win(false, true))).toBe(true);
    expect(isInstalled(win(false))).toBe(false);
  });

  test("an iPhone, and an iPad that reports itself as a Mac with touch, get the Share instructions; a desktop Mac does not", () => {
    expect(isAppleMobile("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5)).toBe(true);
    expect(isAppleMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
    expect(isAppleMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(false);
    expect(isAppleMobile("Mozilla/5.0 (Linux; Android 15; Pixel 9)", 5)).toBe(false);
  });
});
