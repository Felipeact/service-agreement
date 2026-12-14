/*
 * The Field Reports service worker. It does one thing: when a page cannot load because there is no signal, it shows a plain offline
 * page instead of the browser's error. It keeps nothing private: no report, no page of the app, no API answer is ever cached, so a
 * shared or lost phone holds nothing of the company's through this file. Drafts are kept by the editor itself (lib/offline-draft.ts).
 */
const CACHE = "field-reports-v1";
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/pwa/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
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
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    (async () => {
      try {
        const preloaded = await event.preloadResponse;
        return preloaded || (await fetch(event.request));
      } catch {
        return (await caches.match(OFFLINE_URL)) || Response.error();
      }
    })(),
  );
});
