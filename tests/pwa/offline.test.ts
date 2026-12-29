import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET as manifest } from "../../app/keepwise.webmanifest/route";
import { GET as script } from "../../app/kw-offline.js/route";
import { brand } from "../../lib/brand";
import { getGuides } from "../../lib/guides";
import { guideNeedsWarning } from "../../lib/safety/watched-device";
import { serve as middleware } from "../../middleware";

const origin = "https://family.test";
const guide = "/guides/first-iphone";
const household = "/library/household";

beforeEach(() => {
  vi.stubEnv("KEEPWISE_PWA", "1");
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  for (const key of ["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"]) vi.stubEnv(key, "");
});
afterEach(() => vi.unstubAllEnvs());

it("serves an installable standalone manifest with existing brand artwork and no share target", async () => {
  const response = manifest();
  expect(response.headers.get("content-type")).toContain("application/manifest+json");
  const body = await response.json();
  expect(body).not.toHaveProperty("share_target");
  expect(body).toMatchObject({ name: brand.name, short_name: brand.name, display: "standalone", start_url: "/guides" });
  for (const size of [192, 512]) {
    const icon = body.icons.find((item: { sizes: string }) => item.sizes === size + "x" + size);
    const bytes = readFileSync("public" + icon.src);
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([size, size]);
  }
});

// Execute the actual served worker. Only the browser's event, storage and network boundaries are fakes.
async function worker() {
  const listeners = new Map<string, (event: unknown) => void>();
  const stores = new Map<string, Map<string, Response>>([["other", new Map()]]);
  const unregister = vi.fn();
  const self = {
    location: new URL(origin), clients: { claim: vi.fn() }, skipWaiting: vi.fn(), registration: { unregister },
    addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
  };
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (key: string) => stores.delete(key),
    open: async (key: string) => {
      const store = stores.get(key) ?? new Map<string, Response>();
      stores.set(key, store);
      return {
        put: async (url: string, value: Response) => store.set(url, value),
        delete: async (url: string) => store.delete(url),
        match: async (url: string) => store.get(url)?.clone(),
      };
    },
  };
  const network = vi.fn(async (_input: Request | string, _options?: RequestInit) =>
    new Response("online", { headers: { "content-type": "text/html" } }));
  const response = script();
  expect(response.headers.get("content-type")).toContain("javascript");
  runInNewContext(await response.text(), { self, caches, fetch: network, URL, Response });
  function dispatch(type: string, fields: object = {}) {
    const waits: Promise<unknown>[] = [];
    let result: Promise<Response> | undefined;
    listeners.get(type)?.({ ...fields, waitUntil: (p: Promise<unknown>) => waits.push(p),
      respondWith: (p: Promise<Response>) => { result = p; } });
    return { result, done: Promise.all(waits) };
  }
  function navigate(path: string, method = "GET", mode = "navigate") {
    return dispatch("fetch", { request: { url: new URL(path, origin).href, method, mode, headers: new Headers() } });
  }
  const save = (path: string) => dispatch("message", { data: path }).done;
  const entries = () => [...stores.values()].flatMap(store => [...store.keys()]);
  return { dispatch, navigate, save, entries, network, stores, unregister, listeners };
}

it.each([undefined, "", "true", "0"])("keeps installation dark for %s and retires a previous worker", async flag => {
  vi.stubEnv("KEEPWISE_PWA", flag);
  expect(manifest().status).toBe(404);
  const w = await worker();
  w.stores.set("kw-offline-v1", new Map());
  await w.dispatch("activate").done;
  expect([...w.stores.keys()]).toEqual(["other"]);
  expect(w.unregister).toHaveBeenCalled();
  expect(w.listeners.has("fetch")).toBe(false);
  expect(w.network).not.toHaveBeenCalled();
});

it("allows only the named worker through the release filter and keeps the household closed in R0", async () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  for (const path of ["/kw-offline.js", "/keepwise.webmanifest"]) {
    expect(middleware(new NextRequest(origin + path)).status).toBe(200);
  }
  expect(middleware(new NextRequest(origin + "/other.js")).status).toBe(404);
  const w = await worker();
  await w.dispatch("activate").done;
  await w.save(household);
  expect(w.navigate(household).result).toBeUndefined();
  expect(w.entries()).toEqual([origin + "/guides"]);
});

it("does not save or replay the code word page offline", async () => {
  const w = await worker();
  await w.dispatch("activate").done;
  await w.save("/code-word");
  expect(w.navigate("/code-word").result).toBeUndefined();
  expect(w.entries()).not.toContain(origin + "/code-word");
});

it("serves visited public guides and a generic plan outline offline, never the member response", async () => {
  const w = await worker();
  await w.dispatch("activate").done;
  await w.save(guide);
  await w.save(household);
  expect(w.network).toHaveBeenCalledWith(origin + guide, expect.objectContaining({ credentials: "omit", redirect: "manual" }));
  expect(w.network.mock.calls.every(([url]) => String(url).startsWith(origin + "/guides"))).toBe(true);
  w.network.mockResolvedValueOnce(new Response("private household details"));
  expect(await (await w.navigate(household).result)?.text()).toBe("private household details");
  w.network.mockRejectedValue(new Error("offline"));
  for (const path of [guide, "/guides"]) expect(await (await w.navigate(path).result)?.text()).toBe("online");
  const shell = await (await w.navigate(household).result)?.text();
  expect(shell).toContain("Household plan");
  expect(shell).not.toMatch(/private household details|<script/i);
  expect(w.entries().sort()).toEqual(["/guides", guide, household].map(path => origin + path).sort());
});

it("does not handle other routes, origins, parameters, writes or Next data requests", async () => {
  const w = await worker();
  for (const path of ["/", "/account", "/account/receipt", "/auth", "/checkout/system", "/billing",
    "/api/billing/checkout", "/api/sync", "/library/check", "/request-check", "/checker", "/plan",
    "/library/household/sharing", "/library", "/guides/not-published", guide + "/account",
    guide + "?code=secret", guide + "?_rsc=abc", "https://elsewhere.test" + guide]) {
    expect(w.navigate(path).result, path).toBeUndefined();
    await w.save(path);
  }
  expect(w.navigate(guide, "POST").result).toBeUndefined();
  expect(w.navigate(guide, "GET", "cors").result).toBeUndefined();
  expect(w.network).not.toHaveBeenCalled();
  expect(w.entries()).toEqual([]);
});

it("never keeps a guide that someone checking the device shouldn't find", async () => {
  const w = await worker();
  await w.dispatch("activate").done;
  const kept = w.entries();
  for (const slug of ["cyberbullying", "ai-photo-apps", "picture-help", "ai-companions"]) {
    expect(guideNeedsWarning(slug)).toBe(true);
    expect(getGuides().some(one => one.slug === slug), slug).toBe(true);
    await w.save("/guides/" + slug);
    expect(w.navigate("/guides/" + slug).result, slug).toBeUndefined();
  }
  expect(w.entries()).toEqual(kept);
});

it("evicts withdrawn guides and rejects private, non-HTML and redirected copies", async () => {
  const w = await worker();
  await w.save(guide);
  expect(w.entries()).toContain(origin + guide);
  for (const response of [
    new Response(null, { status: 404 }), new Response(null, { status: 302 }),
    new Response("data", { headers: { "content-type": "text/x-component" } }),
    ...["private", "no-store"].map(value => new Response("data", { headers: { "content-type": "text/html", "cache-control": value } })),
  ]) {
    w.network.mockResolvedValueOnce(response);
    await w.save(guide);
    expect(w.entries()).toEqual([]);
  }
});

it("keeps a guide built on request only when the page says how long it stays true, and never shows it after that day", async () => {
  const w = await worker();
  const today = new Date().toISOString().slice(0, 10);
  const page = (keep: string, words = "guide") => new Response(`<html><body><main class="a"${keep && ` data-kw-keep="${keep}"`}>${words}</main></body></html>`,
    { headers: { "content-type": "text/html", "cache-control": "private, no-cache, no-store, max-age=0, must-revalidate" } });
  for (const keep of ["any", today, "2999-01-01"]) {
    w.network.mockResolvedValueOnce(page(keep, `kept ${keep}`));
    await w.save(guide);
    w.network.mockRejectedValueOnce(new Error("offline"));
    expect(await (await w.navigate(guide).result)?.text(), keep).toContain(`kept ${keep}`);
  }
  // No word from the page (a holding page, a member page), a day that has passed, or anything else: not kept, and the older copy goes.
  for (const keep of ["", "2020-01-01", "soon"]) {
    w.network.mockResolvedValueOnce(page("any"));
    await w.save(guide);
    w.network.mockResolvedValueOnce(page(keep));
    await w.save(guide);
    expect(w.entries(), keep).toEqual([]);
  }
  // Only a guide can say so.
  w.network.mockResolvedValueOnce(page("any"));
  await w.save("/guides");
  expect(w.entries()).toEqual([]);
  // Its day has passed since it was kept.
  w.stores.get("kw-offline-v1")!.set(origin + guide, page("2020-01-01"));
  w.network.mockRejectedValueOnce(new Error("offline"));
  await expect(w.navigate(guide).result).rejects.toThrow("offline");
  expect(w.entries()).toEqual([]);
});

it("clears only Keepwise caches on sign-out, leaving the POST to the browser and fencing pending writes", async () => {
  const w = await worker();
  await w.dispatch("activate").done;
  await w.save(guide);
  w.stores.set("kw-offline-v0", new Map());
  let finish!: (r: Response) => void;
  const pending = new Promise<Response>(resolve => { finish = resolve; });
  w.network.mockReturnValueOnce(pending);
  const saving = w.save(guide);
  const logout = w.navigate("/auth/sign-out", "POST");
  expect(logout.result).toBeUndefined();
  await logout.done;
  finish(new Response("late", { headers: { "content-type": "text/html" } }));
  await saving;
  expect([...w.stores.keys()]).toEqual(["other"]);
  w.network.mockRejectedValue(new Error("offline"));
  await expect(w.navigate(guide).result).rejects.toThrow("offline");
});
