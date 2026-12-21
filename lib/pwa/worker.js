/* global config */
// config comes from the build in app/kw-offline.js/route.ts.
const prefix = "kw-offline-";
const cacheName = prefix + "v1";
const household = "/library/household";
const guides = new Set(config?.guides);
const allowed = path => guides.has(path) || (config?.household && path === household);
let generation = 0;

// A6: published course sessions are read offline like guides (the app asks for the current and next only).
for (const path of config?.course ?? []) guides.add(path);

async function clearReading() {
  generation++;
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith(prefix)).map(name => caches.delete(name)));
}

// Never persist a response from the gated household route, even for a signed-in adult.
function planShell() {
  return new Response(`<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Household plan</title></head><body><main>
    <h1>Household plan</h1><p>Offline outline. Reconnect to see your household’s details.</p>
    <h2>This week</h2><ul><li>What needs checking?</li><li>Who will do it?</li><li>When will you check again?</li></ul>
    <a href="/library/household">Try again</a> · <a href="/guides">Free guides</a>
    </main></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

async function save(path) {
  if (!allowed(path)) return;
  const started = generation;
  const url = self.location.origin + path;
  const response = path === household ? planShell() : await fetch(url, {
    credentials: "omit", redirect: "manual", cache: "no-store", referrerPolicy: "no-referrer",
  });
  if (started !== generation) return;
  const cache = await caches.open(cacheName);
  if (started !== generation) return;
  if (response.status !== 200 || response.redirected || (response.url && response.url !== url)
      || !/^text\/html(?:;|$)/i.test(response.headers.get("content-type") || "")
      || /private|no-store/i.test(response.headers.get("cache-control") || "")) {
    await cache.delete(url);
    return;
  }
  await cache.put(url, response);
}

async function activate() {
  // A new worker discards earlier release copies. A disabled build ships
  // only the retirement behaviour so existing installations can switch off.
  await clearReading();
  if (!config) return self.registration.unregister();
  await self.clients.claim();
  await Promise.allSettled([save("/guides"), save(household)]);
}

async function read(request) {
  let response;
  try {
    response = await fetch(request);
  } catch (error) {
    const cache = await caches.open(cacheName);
    const copy = await cache.match(request.url);
    if (copy) return copy;
    throw error;
  }
  // A withdrawal or redirect is authoritative, never a reason to use a saved copy.
  if (response.status !== 200 || response.redirected) {
    await caches.open(cacheName).then(cache => cache.delete(request.url)).catch(() => {});
  }
  return response;
}

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(activate()));

if (config) {
  self.addEventListener("message", event => {
    if (allowed(event.data)) event.waitUntil(save(event.data).catch(() => {}));
  });

  self.addEventListener("fetch", event => {
    const request = event.request;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (request.method === "POST" && ["/auth/sign-out", "/auth/delete-account"].includes(url.pathname)) {
      event.waitUntil(clearReading());
      return; // Leave the actual POST and redirect entirely to the browser.
    }
    if (request.method !== "GET" || request.mode !== "navigate" || url.search || !allowed(url.pathname)) return;
    event.respondWith(read(request));
  });
}
