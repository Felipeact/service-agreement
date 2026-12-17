import { describe, expect, test, vi } from "vitest";
import { createTokenCache, tokenExpiry } from "./token-cache";

const jwt = (payload: Record<string, unknown>) => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;
const always = () => true;

describe("createTokenCache", () => {
  test("a second lookup inside the window reuses the first answer", async () => {
    let time = 0;
    const cache = createTokenCache<string>({ ttlMs: 30_000, maxEntries: 10 }, () => time);
    const load = vi.fn(async () => "member");

    expect(await cache("t1", load, always)).toBe("member");
    time = 29_999;
    expect(await cache("t1", load, always)).toBe("member");
    expect(load).toHaveBeenCalledTimes(1);
  });

  test("the answer is asked again once the window has passed", async () => {
    let time = 0;
    const cache = createTokenCache<string>({ ttlMs: 30_000, maxEntries: 10 }, () => time);
    const load = vi.fn(async () => "member");

    await cache("t1", load, always);
    time = 30_000;
    await cache("t1", load, always);
    expect(load).toHaveBeenCalledTimes(2);
  });

  test("an answer is never kept past the token's exp", async () => {
    let time = 1_000_000;
    const cache = createTokenCache<string>({ ttlMs: 30_000, maxEntries: 10 }, () => time);
    const token = jwt({ exp: 1_010 });
    const load = vi.fn(async () => "member");

    await cache(token, load, always);
    time = 1_009_999;
    await cache(token, load, always);
    expect(load).toHaveBeenCalledTimes(1);
    time = 1_010_000;
    await cache(token, load, always);
    expect(load).toHaveBeenCalledTimes(2);
  });

  test("an expired token is not kept at all", async () => {
    const cache = createTokenCache<string>({ ttlMs: 30_000, maxEntries: 10 }, () => 5_000_000);
    const token = jwt({ exp: 10 });
    const load = vi.fn(async () => "member");

    await cache(token, load, always);
    await cache(token, load, always);
    expect(load).toHaveBeenCalledTimes(2);
  });

  test("an answer keep refuses, and a failed lookup, are asked again", async () => {
    const cache = createTokenCache<string | null>({ ttlMs: 30_000, maxEntries: 10 }, () => 0);
    const refused = vi.fn(async () => null);
    await cache("t1", refused, (value) => value !== null);
    await Promise.resolve();
    await cache("t1", refused, (value) => value !== null);
    expect(refused).toHaveBeenCalledTimes(2);

    const failing = vi.fn(async () => {
      throw new Error("down");
    });
    await expect(cache("t2", failing, always)).rejects.toThrow("down");
    await expect(cache("t2", failing, always)).rejects.toThrow("down");
    expect(failing).toHaveBeenCalledTimes(2);
  });

  test("concurrent lookups for one token share one call; tokens do not share answers", async () => {
    const cache = createTokenCache<string>({ ttlMs: 30_000, maxEntries: 10 }, () => 0);
    const load = vi.fn(async () => "a");
    const [first, second] = await Promise.all([cache("t1", load, always), cache("t1", load, always)]);
    expect([first, second]).toEqual(["a", "a"]);
    expect(load).toHaveBeenCalledTimes(1);

    expect(await cache("t2", async () => "b", always)).toBe("b");
  });

  test("a full cache drops the oldest entry", async () => {
    const cache = createTokenCache<string>({ ttlMs: 30_000, maxEntries: 2 }, () => 0);
    const load = vi.fn(async () => "x");
    await cache("t1", load, always);
    await cache("t2", load, always);
    await cache("t3", load, always);
    await cache("t1", load, always);
    expect(load).toHaveBeenCalledTimes(4);
  });
});

describe("tokenExpiry", () => {
  test("reads exp in milliseconds, and null for anything else", () => {
    expect(tokenExpiry(jwt({ exp: 12 }))).toBe(12_000);
    expect(tokenExpiry(jwt({}))).toBeNull();
    expect(tokenExpiry("not-a-jwt")).toBeNull();
  });
});
