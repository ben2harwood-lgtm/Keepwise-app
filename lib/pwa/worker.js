/* global config */
// config comes from the build in app/kw-offline.js/route.ts.
const prefix = "kw-offline-";
const cacheName = prefix + "v1";
// The store app keeps its own signed-in copies apart, so the web outline never mixes with them.
const appCacheName = prefix + "app-v1";
const household = "/library/household";
const guides = new Set(config?.guides);
const appPages = new Set(config?.app);
const allowed = path => guides.has(path) || (config?.household && path === household);
// Only hashed build files under /_next/static/ and the site's own fonts, never data or images.
const asset = /^\/_next\/static\/(?!.*\.\.)[A-Za-z0-9._~@%\/-]+\.(?:js|css|woff2)$|^\/fonts\/[a-z0-9-]+\.woff2$/;
const maxAssets = 120;
let generation = 0;

// Membership changes on Account (refund, ending now, leaving a household) and any refused visit to a kept
// page remove every app copy, not just the page asked for.
// Roll-96 Q11 J01-7: a member page saved for the app opens offline for seven days at most after it was saved, then
// that page is deleted. Each save records when it was made (x-kw-saved-at).
const appCopyDays = 7;
const savedAt = "x-kw-saved-at";
const membershipChanges = ["/api/account/membership", "/api/account/refund", "/api/account/household"];
async function clearApp() {
  generation++;
  await caches.delete(appCacheName);
}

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

// With guide check dates on, a guide is built when it is asked for, and Next marks that answer private, no-store. The page
// itself says how long a copy stays true (data-kw-keep, components/guides/GuidePage.tsx): "any", or the last day its
// check is current. Only a page that says so is kept, and no copy is shown after its day. The site's holding page and a signed-in page never say so.
const keepLine = /<main\b[^>]*\sdata-kw-keep="(any|\d{4}-\d{2}-\d{2})"/;
const today = () => new Date().toISOString().slice(0, 10);
const keepUntil = html => html.match(keepLine)?.[1];
const inDate = until => until === "any" || until >= today();

async function save(path) {
  if (!allowed(path)) return;
  const started = generation;
  const url = self.location.origin + path;
  const response = path === household ? planShell() : await fetch(url, {
    credentials: "omit", redirect: "manual", cache: "no-store", referrerPolicy: "no-referrer",
  });
  if (started !== generation) return;
  let refused = response.status !== 200 || response.redirected || (response.url && response.url !== url)
      || !/^text\/html(?:;|$)/i.test(response.headers.get("content-type") || "");
  if (!refused && /private|no-store/i.test(response.headers.get("cache-control") || "")) {
    const until = path.startsWith("/guides/") && keepUntil(await response.clone().text());
    refused = !until || !inDate(until);
  }
  if (started !== generation) return;
  const cache = await caches.open(cacheName);
  if (started !== generation) return;
  if (refused) {
    await cache.delete(url);
    return;
  }
  await cache.put(url, response);
}

// Store app only (A4). The page asks for this after it loads in the app. The plan itself lives in the
// app's own browser storage. The page holds no household details, only the member page and its scripts,
// so it can open with no connection. Sign-out, account deletion, a new worker, or any refused or redirected
// visit (for example when membership ends) removes it.
async function saveApp(path) {
  if (!appPages.has(path)) return;
  const started = generation;
  const url = self.location.origin + path;
  const response = await fetch(url, { credentials: "same-origin", redirect: "manual", cache: "no-store" });
  if (started !== generation) return;
  const cache = await caches.open(appCacheName);
  if (started !== generation) return;
  if (response.status !== 200 || response.redirected || (response.url && response.url !== url)
      || !/^text\/html(?:;|$)/i.test(response.headers.get("content-type") || "")) {
    await clearApp();
    return;
  }
  const files = assetsIn(await response.clone().text());
  const keep = async file => {
    const copy = await fetch(self.location.origin + file, { credentials: "omit", redirect: "manual" });
    if (started !== generation || copy.status !== 200 || copy.redirected) return;
    // Most fonts are named by the stylesheets, not the page.
    if (file.endsWith(".css")) {
      const fonts = fontsIn(await copy.clone().text(), self.location.origin + file).filter(font => !files.has(font));
      fonts.forEach(font => files.add(font));
      await Promise.allSettled(fonts.map(keep));
    }
    if (started === generation) await cache.put(self.location.origin + file, copy);
  };
  await Promise.allSettled([...files].map(keep));
  if (started !== generation) return;
  // The body is stored decoded, so the transfer headers go; the save time is added.
  const dropped = [savedAt, "content-encoding", "content-length", "transfer-encoding"];
  const headers = [...response.headers].filter(([name]) => !dropped.includes(name.toLowerCase())).concat([[savedAt, String(Date.now())]]);
  await cache.put(url, new Response(await response.blob(), { status: 200, headers }));
  await prune(cache);
}

// Script, style and font files named in the page, both as tags and in Next's inline component list.
function assetsIn(html) {
  const files = new Set();
  for (const [, file] of html.matchAll(/(?:^|["'(\s])(\/fonts\/[a-z0-9-]+\.woff2|(?:\/_next\/)?static\/[A-Za-z0-9._~@%[\]\/-]+\.(?:js|css|woff2))(?=["'?)\\])/g)) {
    const path = new URL(file.startsWith("/") ? file : "/_next/" + file, self.location.origin).pathname;
    if (asset.test(path)) files.add(path);
    if (files.size >= maxAssets) break;
  }
  return files;
}

function fontsIn(css, base) {
  const fonts = [];
  for (const [, ref] of css.matchAll(/url\(\s*["']?([^"')]+\.woff2)["']?\s*\)/g)) {
    const url = new URL(ref, base);
    if (url.origin === self.location.origin && asset.test(url.pathname) && fonts.length < 20) fonts.push(url.pathname);
  }
  return fonts;
}

// Drop build files that no saved page still names, so earlier releases don't pile up.
async function prune(cache) {
  const keys = await cache.keys();
  const keep = new Set();
  for (const key of keys) {
    if (!appPages.has(new URL(key.url ?? key).pathname)) continue;
    const page = await cache.match(key);
    if (page) for (const file of assetsIn(await page.text())) keep.add(file);
  }
  for (const key of keys) {
    const path = new URL(key.url ?? key).pathname;
    // Fonts are few and rarely change; scripts and styles change every release.
    if (!appPages.has(path) && !path.endsWith(".woff2") && !keep.has(path)) await cache.delete(key);
  }
}

async function readAsset(request) {
  try {
    return await fetch(request);
  } catch (error) {
    // Build files can carry a deployment query; the saved copy is keyed by path.
    const copy = await caches.open(appCacheName).then(cache => cache.match(request.url, { ignoreSearch: true }));
    if (copy) return copy;
    throw error;
  }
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
    const path = new URL(request.url).pathname;
    for (const name of appPages.has(path) ? [appCacheName, cacheName] : [cacheName]) {
      const cache = await caches.open(name);
      const copy = await cache.match(request.url);
      if (!copy) continue;
      if (name === appCacheName) {
        const when = Number(copy.headers.get(savedAt));
        const age = Date.now() - when;
        if (!when || age < 0 || age > appCopyDays * 24 * 60 * 60 * 1000) {
          // Roll-106 Q09 J01-3: only this page goes; newer saved pages stay.
          await cache.delete(request.url);
          continue;
        }
        return copy;
      }
      const until = path.startsWith("/guides/") && keepUntil(await copy.clone().text());
      if (!until || inDate(until)) return copy;
      await cache.delete(request.url);
    }
    throw error;
  }
  // A withdrawal or redirect is authoritative, never a reason to use a saved copy.
  if (response.status !== 200 || response.redirected) {
    await caches.open(cacheName).then(cache => cache.delete(request.url)).catch(() => {});
    if (appPages.has(new URL(request.url).pathname)) await clearApp().catch(() => {});
  }
  return response;
}

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(activate()));

if (config) {
  self.addEventListener("message", event => {
    if (allowed(event.data)) event.waitUntil(save(event.data).catch(() => {}));
    else if (typeof event.data?.app === "string") event.waitUntil(saveApp(event.data.app).catch(() => {}));
  });

  self.addEventListener("fetch", event => {
    const request = event.request;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (request.method === "POST" && ["/auth/sign-out", "/auth/sign-out-everywhere", "/auth/delete-account"].includes(url.pathname)) {
      event.waitUntil(clearReading());
      return; // Leave the actual POST and redirect entirely to the browser.
    }
    if (request.method === "POST" && appPages.size && membershipChanges.includes(url.pathname)) {
      event.waitUntil(clearApp());
      return;
    }
    if (request.method !== "GET") return;
    if (appPages.size && request.mode !== "navigate" && asset.test(url.pathname)) {
      event.respondWith(readAsset(request));
      return;
    }
    if (request.mode !== "navigate" || url.search || !(allowed(url.pathname) || appPages.has(url.pathname))) return;
    event.respondWith(read(request));
  });
}
