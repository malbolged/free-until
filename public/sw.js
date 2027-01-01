/* global self, URL, location, fetch, caches */
// Keeps the last page that worked, for when there is no connection. The network always goes first,
// so nobody ever sees an old page while they are online.
const KEPT = "free-until-1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const page = request.mode === "navigate";
  // Photos, downloads and our data are never kept. They are big, or they have to be fresh.
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (!page && !url.pathname.startsWith("/assets/")) return;
  // Every page of this site is the same file, so one copy is enough.
  const key = page ? "/" : request;
  event.respondWith(
    fetch(request)
      .then(async (answer) => {
        const html = answer.headers.get("content-type")?.includes("text/html");
        if (answer.ok && (!page || (html && !url.pathname.startsWith("/share/")))) {
          const copy = answer.clone();
          const cache = await caches.open(KEPT);
          await cache.put(key, copy);
        }
        return answer;
      })
      .catch(async (error) => {
        const kept = await caches.match(key);
        if (kept) return kept;
        throw error;
      }),
  );
});
