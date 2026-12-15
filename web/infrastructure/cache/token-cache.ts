import { createHash } from "node:crypto";

/** How long one bearer token's answer is kept, and how many tokens at most. */
export interface TokenCacheRule {
  readonly ttlMs: number;
  readonly maxEntries: number;
}

/** The `exp` claim of a JWT in milliseconds, read without verifying it: it can only shorten how long an answer is kept. */
export function tokenExpiry(token: string): number | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * Remembers, per bearer token, the answer of an async lookup for a short while, in this process's memory. Keys are SHA-256 hashes,
 * so no token is held as a key. An answer is never kept past the token's own `exp`. Concurrent lookups for one token share one call.
 * Only answers `keep` accepts are kept, and a failed lookup is forgotten at once, so a refusal or a hiccup is always asked again.
 */
export function createTokenCache<V>(rule: TokenCacheRule, now: () => number = Date.now) {
  const entries = new Map<string, { expiresAt: number; value: Promise<V> }>();

  function sweep(time: number) {
    for (const [key, entry] of entries) if (entry.expiresAt <= time) entries.delete(key);
    // Still full: drop the oldest (a Map iterates in insertion order).
    while (entries.size >= rule.maxEntries) entries.delete(entries.keys().next().value as string);
  }

  return function lookup(token: string, load: () => Promise<V>, keep: (value: V) => boolean): Promise<V> {
    const time = now();
    const key = createHash("sha256").update(token).digest("base64url");
    const hit = entries.get(key);
    if (hit && hit.expiresAt > time) return hit.value;
    if (hit) entries.delete(key);

    const expiresAt = Math.min(time + rule.ttlMs, tokenExpiry(token) ?? Number.POSITIVE_INFINITY);
    const value = load();
    if (expiresAt <= time || rule.ttlMs <= 0) return value;
    if (entries.size >= rule.maxEntries) sweep(time);
    const entry = { expiresAt, value };
    entries.set(key, entry);
    const forget = () => {
      if (entries.get(key) === entry) entries.delete(key);
    };
    value.then((answer) => (keep(answer) ? undefined : forget()), forget);
    return value;
  };
}
