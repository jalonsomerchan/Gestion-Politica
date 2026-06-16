const CACHE_NAME = "crisis-gobierno-v8";
const ASSETS = [
  "./",
  "index.html",
  "styles.css",
  "styles.css?v=8",
  "app.js",
  "app.js?v=8",
  "manifest.webmanifest",
  "assets/government-seal.svg",
  "assets/parliament-table.png",
  "scr/data/cards/actionCards.json",
  "scr/data/cards/actionCards.json?v=3",
  "scr/data/cards/eventCards.json",
  "scr/data/cards/eventCards.json?v=3",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});
