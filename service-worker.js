// service-worker.js
// Keeps a copy of the app's files on the phone so it opens with no internet.
// When you change any file, bump VERSION so phones fetch the new files.

const VERSION = "aios-v29";
const FILES = [
  "./",
  "index.html",
  "styles.css",
  "day.js",
  "storage.js",
  "app.js",
  "modules/quests.js",
  "modules/gym.js",
  "modules/supps.js",
  "modules/library.js",
  "modules/sleep.js",
  "modules/finance.js",
  "modules/chef.js",
  "modules/colognes.js",
  "modules/game.js",
  "modules/adventures.js",
  "modules/vision.js",
  "modules/dayplan.js",
  "modules/todos.js",
  "modules/report.js",
  "modules/artifacts.js",
  "modules/shop.js",
  "modules/ascension.js",
  "modules/tribe.js",
  "modules/village.js",
  "manifest.json",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "fonts/work-sans.woff2",
  "fonts/caveat-brush.woff2",
  "fonts/rubik-dirt.woff2",
];

// First install: save all the files.
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

// New version: delete old saved copies.
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// Every request: try the internet first so updates show up, fall back to the saved copy.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    // "no-cache" asks the server every time, so the phone never mixes old and new files.
    fetch(e.request, { cache: "no-cache" })
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
