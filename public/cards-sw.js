const cacheName = "thinkbridge-cards-0.1.0";
const cardPath = "/cards.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.add(cardPath)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all([
    self.clients.claim(),
    caches.keys().then((names) => Promise.all(names.filter((name) =>
      name.startsWith("thinkbridge-cards-") && name !== cacheName).map((name) => caches.delete(name)))),
  ]));
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || url.pathname !== cardPath) return;
  event.respondWith(caches.open(cacheName).then(async (cache) =>
    (await cache.match(cardPath)) ?? fetch(event.request)));
});
