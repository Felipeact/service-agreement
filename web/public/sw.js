/*
 * The Field Reports service worker. When a page cannot load because there is no signal, it answers from what it keeps:
 *   - a Field Reports page (`/technical-reports…`) gets Pacts offline (`/field-reports-offline`), the interview that records answers on
 *     the phone until signal returns (SP-8);
 *   - any other page gets the plain offline page.
 * It keeps nothing private. The offline interview page is public, holds no data of any company or person, and is always fetched
 * WITHOUT cookies, so even a signed-in phone stores the signed-out copy. Besides it, only the app's build files (`/_next/static/`, the
 * same code for everyone) are kept. No report, no page of the app and no API answer is ever cached, so a shared or lost phone holds
 * nothing of the company's through this file. The answers themselves are kept by the page (lib/offline-interview-store.ts).
 */
const CACHE = "field-reports-v2";
const OFFLINE_URL = "/offline.html";
const SHELL_URL = "/field-reports-offline";
const PRECACHE = [OFFLINE_URL, "/pwa/icon-192.png"];
const STATIC_PREFIX = "/_next/static/";
/** Build files kept at most; the oldest go first, so old releases do not pile up. */
const MAX_STATIC = 400;
/** The offline page is fetched again at most this often while there is signal, so it follows each release. */
const SHELL_REFRESH_MS = 60 * 60 * 1000;
let shellFetchedAt = 0;

const isFieldReportsPage = (path) => path === SHELL_URL || path === "/technical-reports" || path.startsWith("/technical-reports/");

/** Keeps a fresh, cookie-less copy of the offline interview and the build files it needs to run. */
async function keepShell() {
  shellFetchedAt = Date.now();
  const cache = await caches.open(CACHE);
  const response = await fetch(SHELL_URL, { credentials: "omit", cache: "no-store" });
  if (!response.ok || response.redirected) return;
  const html = await response.clone().text();
  const files = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
  await Promise.all(files.map(async (file) => {
    if (await cache.match(file)) return;
    const found = await fetch(file, { credentials: "omit" }).catch(() => null);
    if (found && found.ok) await cache.put(file, found);
  }));
  await cache.put(SHELL_URL, response);
  await trimStatic(cache);
}

async function trimStatic(cache) {
  const keys = (await cache.keys()).filter((request) => new URL(request.url).pathname.startsWith(STATIC_PREFIX));
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_STATIC)).map((request) => cache.delete(request)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => keepShell().catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
      // Lets a page load start on the network while the worker wakes up, so the worker never slows a normal visit.
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Build files never change under the same name: answer from the copy when there is one, and keep each one fetched.
  if (url.pathname.startsWith(STATIC_PREFIX)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const kept = await cache.match(request);
        if (kept) return kept;
        const response = await fetch(request);
        if (response.ok) event.waitUntil(cache.put(request, response.clone()).then(() => trimStatic(cache)));
        return response;
      })(),
    );
    return;
  }

  if (request.mode !== "navigate") return;
  event.respondWith(
    (async () => {
      try {
        const preloaded = await event.preloadResponse;
        const response = preloaded || (await fetch(request));
        if (isFieldReportsPage(url.pathname) && Date.now() - shellFetchedAt > SHELL_REFRESH_MS) event.waitUntil(keepShell().catch(() => undefined));
        return response;
      } catch {
        const cache = await caches.open(CACHE);
        if (isFieldReportsPage(url.pathname)) {
          const shell = await cache.match(SHELL_URL);
          if (shell) return shell;
        }
        return (await cache.match(OFFLINE_URL)) || Response.error();
      }
    })(),
  );
});
