// Keeps the app's own files so it opens fast. Business data is never cached:
// it comes from the API, which this file does not touch.
const CACHE = "app-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;

  const keep = (response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request.mode === "navigate" ? "/" : request, copy));
    }
    return response;
  };

  // Pages: newest first, saved copy when offline. Built files never change, so saved copy first.
  if (request.mode === "navigate") event.respondWith(fetch(request).then(keep).catch(() => caches.match("/")));
  else if (url.pathname.startsWith("/assets/")) event.respondWith(caches.match(request).then((saved) => saved ?? fetch(request).then(keep)));
});
