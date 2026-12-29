// A4: the store app keeps the household plan page and its build files so the plan opens with no connection.
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET as script } from "../../app/kw-offline.js/route";

// These tests are about the switch once it works. tests/mobile/offline-notice.test.tsx covers the approval it needs.
vi.mock("../../lib/household/offline-copy", async original => ({
  ...await original<typeof import("../../lib/household/offline-copy")>(), offlineNoticeApproved: () => true,
}));

const origin = "https://family.test";
const household = "/library/household";
const pack = "/library/first-phone/pack";
const agreement = "/library/family-agreement";
const chunk = "/_next/static/chunks/app/library/household/page-abc123.js";
const style = "/_next/static/css/app-def456.css";
const inline = "/_next/static/chunks/942-0f1e.js";
const memberPage = `<!doctype html><html><head><link rel="stylesheet" href="${style}">
  <script src="${chunk}" async></script></head><body><main>Your household</main>
  <script>self.__next_f.push([1,"3:I[\\"94\\",[\\"static/chunks/942-0f1e.js\\"],\\"HouseholdApp\\"]"])</script></body></html>`;
const html = (body: string, headers: Record<string, string> = {}) =>
  new Response(body, { headers: { "content-type": "text/html; charset=utf-8", ...headers } });

beforeEach(() => {
  vi.stubEnv("KEEPWISE_APP_OFFLINE", "1");
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  for (const key of ["KEEPWISE_PWA", "KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"]) vi.stubEnv(key, "");
});
afterEach(() => vi.unstubAllEnvs());

// Execute the actual served worker. Only the browser's event, storage and network boundaries are fakes.
async function worker() {
  const listeners = new Map<string, (event: unknown) => void>();
  const stores = new Map<string, Map<string, Response>>();
  const unregister = vi.fn();
  const self = {
    location: new URL(origin), clients: { claim: vi.fn() }, skipWaiting: vi.fn(), registration: { unregister },
    addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
  };
  const strip = (url: string, ignoreSearch?: boolean) => ignoreSearch ? url.split("?")[0] : url;
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (key: string) => stores.delete(key),
    open: async (key: string) => {
      const store = stores.get(key) ?? new Map<string, Response>();
      stores.set(key, store);
      return {
        keys: async () => [...store.keys()],
        put: async (url: string, value: Response) => store.set(url, value),
        delete: async (url: string) => store.delete(url),
        match: async (url: string, options?: { ignoreSearch?: boolean }) =>
          store.get(strip(url, options?.ignoreSearch))?.clone(),
      };
    },
  };
  const network = vi.fn(async (input: Request | string | { url: string }, _options?: RequestInit) => {
    const url = typeof input === "string" ? input : input.url;
    const path = new URL(url).pathname;
    if (path.startsWith("/_next/static/")) return new Response("asset " + path, { headers: { "content-type": "text/javascript" } });
    return html(path === household ? memberPage : "online " + path, { "cache-control": "private, no-store" });
  });
  const response = script();
  runInNewContext(await response.text(), { self, caches, fetch: network, URL, Response });
  function dispatch(type: string, fields: object = {}) {
    const waits: Promise<unknown>[] = [];
    let result: Promise<Response> | undefined;
    listeners.get(type)?.({ ...fields, waitUntil: (p: Promise<unknown>) => waits.push(p),
      respondWith: (p: Promise<Response>) => { result = p; } });
    return { result, done: Promise.all(waits) };
  }
  function fetchEvent(path: string, method = "GET", mode = "navigate") {
    return dispatch("fetch", { request: { url: new URL(path, origin).href, method, mode, headers: new Headers() } });
  }
  const saveApp = (path: unknown) => dispatch("message", { data: { app: path } }).done;
  const entries = (name: string) => [...(stores.get(name)?.keys() ?? [])].map(url => url.replace(origin, "")).sort();
  return { dispatch, fetchEvent, saveApp, entries, network, stores, unregister, listeners };
}

it("compiles only served member pages into the worker and stays dark without the flag", async () => {
  const config = async () => JSON.parse((await script().text()).split("\n", 1)[0].replace(/^const config = |;$/g, ""));
  // The family agreement builder is off the launch list, so live builds never keep it.
  // With the web outline off, A6's course list is empty like guides (merge with A6: either shape passes).
  const live = await config();
  expect({ ...live, course: undefined }).toEqual({ guides: [], household: true, app: [household, pack], course: undefined });
  expect(live.course ?? []).toEqual([]);
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  expect((await config()).app).toEqual([household, agreement, pack]);
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  expect(await config()).toBeNull();
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  for (const flag of ["", "0", "true"]) {
    vi.stubEnv("KEEPWISE_APP_OFFLINE", flag);
    expect(await config()).toBeNull();
  }
  vi.stubEnv("KEEPWISE_APP_OFFLINE", "1");
  for (const key of ["KEEPWISE_STUDY", "LAUNCH_ALL"]) {
    vi.stubEnv(key, "1");
    expect(await config()).toBeNull();
    vi.stubEnv(key, "");
  }
});

it("keeps the signed-in plan page and the build files it names, then opens them offline", async () => {
  const w = await worker();
  await w.dispatch("activate").done;
  await w.saveApp(household);
  expect(w.network).toHaveBeenCalledWith(origin + household, expect.objectContaining({ credentials: "same-origin", redirect: "manual" }));
  expect(w.entries("kw-offline-app-v1")).toEqual([chunk, inline, household, style].sort());
  expect(w.entries("kw-offline-v1")).toEqual([household]);

  w.network.mockRejectedValue(new Error("offline"));
  expect(await (await w.fetchEvent(household).result)?.text()).toBe(memberPage);
  for (const file of [chunk, style, inline + "?dpl=abc"]) {
    expect(await (await w.fetchEvent(file, "GET", "no-cors").result)?.text()).toBe("asset " + file.split("?")[0]);
  }
  await expect(w.fetchEvent("/_next/static/chunks/never-saved.js", "GET", "no-cors").result).rejects.toThrow("offline");
});

it("roll-96 Q11 J01-7: a member page saved for the app opens offline for seven days at most, then that page goes", async () => {
  const w = await worker();
  await w.dispatch("activate").done;
  await w.saveApp(household);
  const store = w.stores.get("kw-offline-app-v1")!;
  const saved = store.get(origin + household)!;
  const when = Number(saved.headers.get("x-kw-saved-at"));
  expect(Math.abs(Date.now() - when)).toBeLessThan(60_000);
  const aged = async (days: number) => {
    const headers = [...saved.headers].map(([k, v]) => [k, k === "x-kw-saved-at" ? String(when - days * 86_400_000) : v] as [string, string]);
    store.set(origin + household, new Response(await saved.clone().text(), { headers }));
  };
  w.network.mockRejectedValue(new Error("offline"));
  await aged(6.9);
  expect(await (await w.fetchEvent(household).result)?.text()).toBe(memberPage);
  await aged(7.1);
  expect(await (await w.fetchEvent(household).result)?.text()).not.toBe(memberPage);
  // Roll-106 Q09 J01-3: only the expired page goes; the build files and any other saved page stay.
  expect(store.has(origin + household)).toBe(false);
  expect(store.size).toBeGreaterThan(0);
});

it("roll-106 Q09 J01-1: every page saved for the app is the same shell for every member: the session is read only to admit or refuse, and nothing rendered depends on who", async () => {
  const { readFileSync } = await import("node:fs");
  const { APP_OFFLINE_PAGES } = await import("../../lib/pwa/config");
  const files = [...APP_OFFLINE_PAGES.map(path => `app${path}/page.tsx`), "app/layout.tsx", "app/library/layout.tsx",
    "lib/member/ui.tsx", "components/SiteHeader.tsx", "components/SiteFooter.tsx", "components/member/MenuShell.tsx"];
  // The gate (requireLibraryAccess, canAccessLibrary in the menu) answers yes or no; nothing else reads who is signed in.
  for (const file of files) {
    const source = readFileSync(file, "utf8").replace(/requireLibraryAccess|canAccessLibrary/g, "");
    expect(source, file).not.toMatch(/getAdultSession|getCurrentUser|getUser\(|cookies\(\)|headers\(\)|\.email\b|session\./);
  }
  expect(readFileSync("components/member/MenuShell.tsx", "utf8")).not.toMatch(/canAccessLibrary\(\)\)?\.[a-z]/i);
  // The only check the pages make returns nothing: the household details are in the app's own storage, behind the lock.
  expect(readFileSync("lib/guard.ts", "utf8")).toMatch(/export async function requireLibraryAccess\(\): Promise<void>/);
});

it("falls back to the blank outline before the app has saved the page", async () => {
  const w = await worker();
  await w.dispatch("activate").done;
  w.network.mockRejectedValue(new Error("offline"));
  const shell = await (await w.fetchEvent(household).result)?.text();
  expect(shell).toContain("Offline outline");
  expect(shell).not.toMatch(/<script/i);
});

it("ignores pages off the list, other origins, queries and data requests", async () => {
  const w = await worker();
  for (const path of [agreement, "/library", "/library/household/sharing", "/account", "/library/check",
    household + "?x=1", "https://elsewhere.test" + household, "/LIBRARY/HOUSEHOLD", "/library/household/", 42, null]) {
    await w.saveApp(path);
  }
  expect(w.network).not.toHaveBeenCalled();
  for (const path of [agreement, "/library", household + "?_rsc=abc", "/_next/data/x.json", "/_next/image?url=x",
    "/_next/static/../library/household.js", "https://elsewhere.test" + chunk]) {
    expect(w.fetchEvent(path, "GET", path.startsWith("/_next") ? "cors" : "navigate").result, path).toBeUndefined();
  }
  expect(w.fetchEvent(chunk, "POST", "cors").result).toBeUndefined();
});

it("drops the saved page when the visit is refused, redirected or not HTML", async () => {
  const w = await worker();
  for (const response of [
    new Response(null, { status: 302, headers: { location: "/library" } }), new Response(null, { status: 404 }),
    new Response("{}", { headers: { "content-type": "application/json" } }),
  ]) {
    await w.saveApp(household);
    expect(w.entries("kw-offline-app-v1")).toContain(household);
    w.network.mockResolvedValueOnce(response);
    await w.saveApp(household);
    expect(w.entries("kw-offline-app-v1")).not.toContain(household);
  }
  // A connected visit that is redirected (membership ended) also removes the copy.
  await w.saveApp(household);
  w.network.mockResolvedValueOnce(Object.defineProperty(html("Library"), "redirected", { value: true }));
  await (await w.fetchEvent(household).result);
  w.network.mockRejectedValue(new Error("offline"));
  await expect(w.fetchEvent(household).result).rejects.toThrow("offline");
});

it("forgets build files an earlier release named once the page is saved again", async () => {
  const w = await worker();
  await w.saveApp(household);
  w.network.mockResolvedValueOnce(html(`<script src="/_next/static/chunks/next-release.js"></script>`));
  await w.saveApp(household);
  expect(w.entries("kw-offline-app-v1")).toEqual([household, "/_next/static/chunks/next-release.js"].sort());
});

it("clears the plan page on sign-out and account deletion and fences a save still in flight", async () => {
  for (const exit of ["/auth/sign-out", "/auth/delete-account"]) {
    const w = await worker();
    await w.saveApp(household);
    let finish!: (r: Response) => void;
    w.network.mockReturnValueOnce(new Promise<Response>(resolve => { finish = resolve; }));
    const saving = w.saveApp(household);
    const leave = w.fetchEvent(exit, "POST");
    expect(leave.result).toBeUndefined();
    await leave.done;
    finish(html(memberPage));
    await saving;
    expect([...w.stores.keys()].filter(name => name.startsWith("kw-offline-") && w.entries(name).length)).toEqual([]);
    w.network.mockRejectedValue(new Error("offline"));
    await expect(w.fetchEvent(household).result).rejects.toThrow("offline");
  }
});

it("retires the worker and its copies when the build turns the flag off", async () => {
  vi.stubEnv("KEEPWISE_APP_OFFLINE", "");
  const w = await worker();
  w.stores.set("kw-offline-app-v1", new Map([[origin + household, html(memberPage)]]));
  await w.dispatch("activate").done;
  expect([...w.stores.keys()]).toEqual([]);
  expect(w.unregister).toHaveBeenCalled();
  expect(w.listeners.has("fetch")).toBe(false);
});

it("removes every app copy when any kept page is refused, and on membership changes", async () => {
  const filled = async () => {
    const w = await worker();
    await w.saveApp(household);
    await w.saveApp(pack);
    expect(w.entries("kw-offline-app-v1")).toEqual(expect.arrayContaining([household, pack, chunk]));
    return w;
  };
  // A refused save of one page (the library redirect after membership ends).
  let w = await filled();
  w.network.mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "/library" } }));
  await w.saveApp(pack);
  expect(w.entries("kw-offline-app-v1")).toEqual([]);
  // A redirected connected visit to the other page.
  w = await filled();
  w.network.mockResolvedValueOnce(Object.defineProperty(html("Library"), "redirected", { value: true }));
  await (await w.fetchEvent(household).result);
  expect(w.entries("kw-offline-app-v1")).toEqual([]);
  // Refund, ending now or leaving a household on Account: the POST itself is left to the browser.
  for (const path of ["/api/account/membership", "/api/account/refund", "/api/account/household"]) {
    w = await filled();
    const change = w.fetchEvent(path, "POST", "cors");
    expect(change.result).toBeUndefined();
    await change.done;
    expect(w.entries("kw-offline-app-v1"), path).toEqual([]);
  }
  // Other posts leave the copies alone.
  w = await filled();
  await w.fetchEvent("/api/notices/choices", "POST", "cors").done;
  expect(w.entries("kw-offline-app-v1")).toContain(household);
});
