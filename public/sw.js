"use strict";

const cachePrefix = "fairtrade-quiz-2026-";
const cacheName = cachePrefix + "1";
const files = [
  "./", "./style.css", "./app.js", "./questions.js",
  "./manifest.webmanifest", "./icon-192.png", "./icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(files)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(cachePrefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (request.mode === "navigate") {
      try {
        return await fetch(request);
      } catch {
        return await cache.match("./");
      }
    }
    return await cache.match(request) ?? fetch(request);
  })());
});
