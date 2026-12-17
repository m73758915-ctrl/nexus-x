/* أُفُق (OFOQ) — offline app.
   On install every page is fetched and cached together with the JS and CSS it
   needs, so the whole app works with no connection, not only the pages that
   happened to be visited.

   A document is ALWAYS fetched from the network when there is a network: the
   request is made with `cache: "no-store"`, so neither the HTTP cache nor this
   worker's cache can answer it. Only a failed network falls back to the cached
   copy, and only then to /offline. That is the rule that stops a returning
   visitor from being served last deploy's page.

   Hashed build output under /_next/static/ is immutable, so it stays
   cache-first: a new build has new filenames, and a cached one can never be
   the wrong content. Everything else, including this worker's own script and
   images that keep their name, is network-first with a cache fallback.
   API calls are never cached: they need the network. */

const VERSION = "v5";
const CACHE = `nexus-x-${VERSION}`;
const OFFLINE = "/offline";

/* Every page of the app. Update this list when a new page or tool is added. */
const ROUTES = [
  "/",
  "/tools",
  "/academy",
  "/ai",
  "/dev",
  "/flow",
  "/life",
  "/shield",
  "/vault",
  "/offline",
  "/tools/word-counter",
  "/tools/case-converter",
  "/tools/whitespace-cleaner",
  "/tools/json-formatter",
  "/tools/base64",
  "/tools/url-encoder",
  "/tools/percentage",
  "/tools/scientific-calculator",
  "/tools/unit-converter",
  "/tools/password-strength",
  "/tools/gpa-calculator",
  "/tools/exam-countdown",
  "/tools/study-timetable",
];

const ASSETS = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-512.png",
  "/icons/apple-touch-icon.png",
];

const assetWrites = new Map();
function cacheBuildAsset(cache, url) {
  if (!assetWrites.has(url)) {
    assetWrites.set(url, (async () => {
      if (await cache.match(url)) return;
      const asset = await fetch(url, { cache: "reload" });
      if (asset.ok) await cache.put(url, asset);
    })());
  }
  return assetWrites.get(url);
}

async function cacheRoute(cache, route) {
  const response = await fetch(route, { cache: "reload" });
  if (!response || !response.ok) return;
  const html = await response.clone().text();
  await cache.put(route, response);

  // The page's own scripts and styles live under /_next/static; cache them too
  // so the page still runs offline.
  const found = new Set();
  const pattern = /(?:href|src)="(\/_next\/static\/[^"]+)"/g;
  let match;
  while ((match = pattern.exec(html))) found.add(match[1]);

  await Promise.allSettled(
    [...found].map((url) => cacheBuildAsset(cache, url)),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(async (cache) => {
        await Promise.allSettled(ASSETS.map((asset) => cache.add(asset)));
        await Promise.allSettled(ROUTES.map((route) => cacheRoute(cache, route)));
        assetWrites.clear();
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("nexus-x-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-store", redirect: "follow" })
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (
            (await cache.match(request, { ignoreSearch: true })) ||
            (await cache.match(url.pathname)) ||
            (await cache.match(OFFLINE)) ||
            (await cache.match("/")) ||
            new Response("Offline", { status: 503, headers: { "content-type": "text/plain" } })
          );
        }),
    );
    return;
  }

  // Immutable build output: the filename changes with the content.
  const immutable = url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/python-runtime/1.2.0/");

  if (immutable) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      }),
    );
    return;
  }

  // Anything that keeps its name (icons, manifest, this script, og.png) must
  // be revalidated, or a change would never reach a returning visitor.
  event.respondWith(
    fetch(request, { cache: "no-store" })
      .then((response) => {
        if (
          response.ok &&
          (url.pathname.startsWith("/icons/") || url.pathname === "/manifest.webmanifest")
        ) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        return (await cache.match(request)) || Response.error();
      }),
  );
});
