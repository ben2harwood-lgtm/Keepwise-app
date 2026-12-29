// A4: "Plans made here are saved on this phone" and the offline note on the household plan, and the app's worker registration.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { claims } from "@/content/claims/register.json";
import { OFFLINE_PLAN_COPY, offlinePlanCopy } from "@/lib/household/offline-copy";
import { waitingUntouchedOrApproved } from "../helpers/switch-state";

const page = vi.hoisted(() => ({ path: "/library/household", states: [] as unknown[], at: 0, cleanup: [] as (() => void)[], open: true, timers: [] as (() => void)[] }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path }));
vi.mock("../../components/SkipLink", () => ({ SkipLink: () => null }));
// The library's browser check: open for a member, or refused (expired pass, signed out, lock not passed).
vi.mock("@/lib/household/browser-privacy", () => ({
  checkMember: () => { if (!page.open) throw new Error("Sign in first"); return { owner: "a" }; },
}));
vi.mock("../../lib/household/browser-privacy", () => ({
  checkMember: () => { if (!page.open) throw new Error("Sign in first"); return { owner: "a" }; },
}));
// These tests are about the switch once it works. tests/mobile/offline-notice.test.tsx covers the approval it needs.
vi.mock("@/lib/household/offline-copy", async original => ({
  ...await original<typeof import("../../lib/household/offline-copy")>(), offlineNoticeApproved: () => true,
}));
// Run mount effects during render and show their state on the next render.
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const at = page.at++;
    if (!(at in page.states)) page.states[at] = initial;
    return [page.states[at], (value: unknown) => { page.states[at] = value; }];
  },
  useEffect: (effect: () => void | (() => void)) => {
    const cleanup = effect();
    if (cleanup) page.cleanup.push(cleanup);
  },
}));

const APP = "Mozilla/5.0 Mobile KeepWiseApp/1 (ios)";
const origin = "https://keepwise.test";
const copy = { chip: "Plans made here are saved on this phone", offline: OFFLINE_PLAN_COPY.offline.wording, sync: OFFLINE_PLAN_COPY.sync.wording };

function render(node: React.ReactElement) {
  page.at = 0;
  renderToStaticMarkup(node); // mount
  page.at = 0;
  return renderToStaticMarkup(node);
}

function stubWindow(userAgent: string, onLine: boolean) {
  vi.stubGlobal("navigator", { userAgent, onLine });
  vi.stubGlobal("window", Object.assign(new EventTarget(), { location: new URL(origin + page.path) }));
}

afterEach(() => {
  for (const cleanup of page.cleanup.splice(0)) cleanup();
  page.timers = [];
  page.states = [];
  page.open = true;
  page.path = "/library/household";
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

const OFFLINE_SIGNED = Object.values(OFFLINE_PLAN_COPY).every(({ id }) => claims.find((c) => c.id === id)?.status === "approved");
it("registers every line as pending and shows them on the preview only until Ben approves", () => {
  for (const { id, wording } of Object.values(OFFLINE_PLAN_COPY)) {
    const entry = claims.filter(c => c.id === id);
    expect(entry).toHaveLength(1);
    expect(entry[0]).toMatchObject({ wording, status: OFFLINE_SIGNED ? "approved" : "pending-ben", sources: ["lib/household/offline-copy.ts"] });
    expect(waitingUntouchedOrApproved(entry[0] as never), id).toBe(true);
  }
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  // Waiting: only the preview shows them. Approved, every line by name and date: the live app shows all of them.
  expect(offlinePlanCopy()).toEqual(OFFLINE_SIGNED ? copy : {});
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  expect(offlinePlanCopy()).toEqual(copy);
});

it("shows the chip in the app only, and the offline note only with no connection", async () => {
  const { SavedOnPhone } = await import("@/components/household/SavedOnPhone");
  stubWindow("Mobile Safari", false);
  expect(render(<SavedOnPhone copy={copy} syncOn />)).toBe("");

  page.states = [];
  stubWindow(APP, true);
  const online = render(<SavedOnPhone copy={copy} syncOn />);
  expect(online).toContain(">Plans made here are saved on this phone</span>");
  expect(online).not.toContain(copy.offline);

  page.states = [];
  stubWindow(APP, false);
  const offline = render(<SavedOnPhone copy={copy} syncOn />);
  expect(offline).toContain(copy.offline);
  expect(offline).toContain(copy.sync);
  expect(offline).toContain('role="status"');

  page.states = [];
  expect(render(<SavedOnPhone copy={copy} syncOn={false} />)).not.toContain(copy.sync);
  page.states = [];
  expect(render(<SavedOnPhone copy={{}} syncOn />)).toBe(""); // Live pages before approval.
});

it("updates the note when the phone goes offline and back", async () => {
  const { SavedOnPhone } = await import("@/components/household/SavedOnPhone");
  stubWindow(APP, true);
  render(<SavedOnPhone copy={copy} />);
  (navigator as { onLine: boolean }).onLine = false;
  window.dispatchEvent(new Event("offline"));
  page.at = 0;
  expect(renderToStaticMarkup(<SavedOnPhone copy={copy} />)).toContain(copy.offline);
  (navigator as { onLine: boolean }).onLine = true;
  window.dispatchEvent(new Event("online"));
  page.at = 0;
  expect(renderToStaticMarkup(<SavedOnPhone copy={copy} />)).not.toContain(copy.offline);
});

function appWindow(rules: object = {}) {
  vi.stubGlobal("window", Object.assign(new EventTarget(), {
    navigator: globalThis.navigator, location: globalThis.location,
    setTimeout: (fn: () => void) => { page.timers.push(fn); return page.timers.length; }, clearTimeout: () => {},
    Capacitor: { Plugins: { StoreRules: rules } },
  }));
}

function serviceWorkers() {
  const postMessage = vi.fn();
  const register = vi.fn(async () => {});
  const active = { scriptURL: origin + "/kw-offline.js", postMessage, state: "activated" };
  const serviceWorker = Object.assign(new EventTarget(), { register, ready: Promise.resolve({ active }), controller: null });
  return { postMessage, register, serviceWorker };
}

it.each([
  ["/library/household", true], ["/library/first-phone/pack", true], ["/library", false], ["/guides", false],
])("in the app asks the worker to keep %s (%s) and leaves web guides alone", async (path, kept) => {
  page.path = path;
  const { OfflineReading } = await import("@/components/OfflineReading");
  const { postMessage, register, serviceWorker } = serviceWorkers();
  vi.stubGlobal("navigator", { userAgent: APP, serviceWorker });
  vi.stubGlobal("location", new URL(origin + path));
  appWindow();
  renderToStaticMarkup(<OfflineReading web={false} app={["/library/household", "/library/first-phone/pack"]} />);
  await Promise.resolve();
  await Promise.resolve();
  expect(register).toHaveBeenCalledWith("/kw-offline.js", { scope: "/", updateViaCache: "none" });
  if (kept) expect(postMessage).toHaveBeenCalledWith({ app: path });
  else expect(postMessage).not.toHaveBeenCalled();
});

it("keeps web browsers out when only the app flag is on, and the app out when only the web flag is on", async () => {
  const { OfflineReading } = await import("@/components/OfflineReading");
  for (const [userAgent, web, app] of [["Mobile Safari", false, ["/library/household"]], [APP, true, []]] as const) {
    const { postMessage, register, serviceWorker } = serviceWorkers();
    vi.stubGlobal("navigator", { userAgent, serviceWorker: Object.assign(serviceWorker, { getRegistrations: async () => [] }) });
    vi.stubGlobal("location", new URL(origin + page.path));
    appWindow();
    renderToStaticMarkup(<OfflineReading web={web} app={app} />);
    await Promise.resolve();
    expect(register).not.toHaveBeenCalled();
    expect(postMessage).not.toHaveBeenCalled();
  }
});

it("adds the household page and worker flag to the layout only when the app flag is on", async () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("KEEPWISE_APP_OFFLINE", "1");
  const { register, serviceWorker } = serviceWorkers();
  vi.stubGlobal("navigator", { userAgent: APP, serviceWorker });
  vi.stubGlobal("location", new URL(origin + page.path));
  appWindow();
  vi.stubGlobal("React", React);
  const { default: Layout, metadata } = await import("@/app/layout");
  renderToStaticMarkup(<Layout>Plan</Layout>);
  expect(register).toHaveBeenCalledTimes(1);
  expect(metadata.manifest).toBeUndefined(); // The installable website stays a separate switch.
});

it("shows neither chip nor note when the library check refused the plan", async () => {
  const { SavedOnPhone } = await import("@/components/household/SavedOnPhone");
  page.open = false;
  stubWindow(APP, false);
  expect(render(<SavedOnPhone copy={copy} syncOn />)).toBe("");
});

it("web rollback: with the web flag off, a browser drops a worker it installed earlier and its copies", async () => {
  const { OfflineReading } = await import("@/components/OfflineReading");
  const unregister = vi.fn(async () => true);
  const other = vi.fn(async () => true);
  const { register, serviceWorker } = serviceWorkers();
  const registrations = [
    { active: { scriptURL: origin + "/kw-offline.js" }, unregister },
    { active: { scriptURL: origin + "/other-worker.js" }, unregister: other },
  ];
  vi.stubGlobal("navigator", { userAgent: "Mobile Safari", serviceWorker: Object.assign(serviceWorker, { getRegistrations: async () => registrations }) });
  vi.stubGlobal("location", new URL(origin + "/guides"));
  const names = ["kw-offline-v1", "kw-offline-app-v1", "someone-else"];
  vi.stubGlobal("caches", { keys: async () => [...names], delete: vi.fn(async (name: string) => names.splice(names.indexOf(name), 1).length > 0) });
  appWindow();
  renderToStaticMarkup(<OfflineReading web={false} app={["/library/household"]} />);
  await vi.waitFor(() => expect(names).toEqual(["someone-else"]));
  expect(unregister).toHaveBeenCalled();
  expect(other).not.toHaveBeenCalled();
  expect(register).not.toHaveBeenCalled();
});

it.each([true, false])("tells the app whether a saved plan exists (%s), and nothing else", async saved => {
  const { OfflineReading } = await import("@/components/OfflineReading");
  const { serviceWorker } = serviceWorkers();
  const setPlanSaved = vi.fn(async () => {});
  vi.stubGlobal("navigator", { userAgent: APP, serviceWorker });
  vi.stubGlobal("location", new URL(origin + "/sign-in"));
  const match = vi.fn(async (_url: string, _options: object) => saved ? new Response("plan") : undefined);
  vi.stubGlobal("caches", { match });
  appWindow({ setPlanSaved });
  page.path = "/sign-in";
  renderToStaticMarkup(<OfflineReading web={false} app={["/library/household"]} />);
  await vi.waitFor(() => expect(setPlanSaved).toHaveBeenCalledWith({ saved }));
  expect(match).toHaveBeenCalledWith(origin + "/library/household", { cacheName: "kw-offline-app-v1" });
  page.timers.forEach(fn => fn()); // The second look after this visit's save.
  await vi.waitFor(() => expect(setPlanSaved).toHaveBeenCalledTimes(2));
});

it("in the app, Help and every /emergency link open the bundled contacts; other links and older apps are left alone", async () => {
  class FakeElement { constructor(public link: unknown) {} closest() { return this.link; } }
  class FakeAnchor { constructor(public href: string) {} }
  vi.stubGlobal("Element", FakeElement);
  vi.stubGlobal("HTMLAnchorElement", FakeAnchor);
  vi.stubGlobal("location", new URL(origin + "/library/household"));
  const openEmergency = vi.fn(async () => {});
  const { emergencyClick } = await import("@/components/StoreTabs");
  const click = (href: string | null, fields: object = {}) => {
    const event = { button: 0, defaultPrevented: false, preventDefault: vi.fn(), stopPropagation: vi.fn(), ...fields,
      target: new FakeElement(href === null ? null : new FakeAnchor(new URL(href, origin).href)) };
    emergencyClick(event as unknown as MouseEvent);
    return event.preventDefault;
  };
  appWindow({ openEmergency });
  for (const href of ["/emergency", "/emergency/", origin + "/emergency"]) expect(click(href), href).toHaveBeenCalled();
  expect(openEmergency).toHaveBeenCalledTimes(3);
  for (const href of ["/emergency?from=x", "/emergency-extra", "/first-hour", "https://elsewhere.test/emergency", null]) {
    expect(click(href), String(href)).not.toHaveBeenCalled();
  }
  expect(click("/emergency", { defaultPrevented: true })).not.toHaveBeenCalled(); // Already handled.
  for (const key of ["metaKey", "ctrlKey", "shiftKey", "altKey"]) expect(click("/emergency", { [key]: true }), key).not.toHaveBeenCalled();
  appWindow({}); // An older app without the native method keeps the website page.
  expect(click("/emergency")).not.toHaveBeenCalled();
  expect(openEmergency).toHaveBeenCalledTimes(3);
});

it("H10 J01-3, H11 J01-2: an emergency link's section reaches the app, only from the fixed list", async () => {
  const origin = "https://keepwise.uk";
  class FakeElement { constructor(public link: unknown) {} closest() { return this.link; } }
  class FakeAnchor { constructor(public href: string) {} }
  vi.stubGlobal("Element", FakeElement);
  vi.stubGlobal("HTMLAnchorElement", FakeAnchor);
  vi.stubGlobal("location", new URL(origin + "/start"));
  const openEmergency = vi.fn(async (_options?: { section?: string }) => {});
  const { emergencyClick } = await import("@/components/StoreTabs");
  appWindow({ openEmergency });
  const opened = (href: string) => {
    openEmergency.mockClear();
    emergencyClick({ button: 0, defaultPrevented: false, preventDefault: vi.fn(), stopPropagation: vi.fn(),
      target: new FakeElement(new FakeAnchor(new URL(href, origin).href)) } as unknown as MouseEvent);
    expect(openEmergency, href).toHaveBeenCalledTimes(1);
    return openEmergency.mock.calls[0][0]?.section;
  };
  for (const id of ["support-options", "no-voice", "child-threatened", "scam", "grooming", "image-shared"]) expect(opened("/emergency#" + id)).toBe(id);
  expect(opened("/emergency#more-help")).toBe("support-options");
  for (const href of ["/emergency", "/emergency#", "/emergency#sextortion", "/emergency#constructor", "/emergency#__proto__",
    "/emergency#no-voice%22", "/emergency#situations-title"]) expect(opened(href), href).toBeUndefined();
});

it("every /emergency# link in the safety words and parts opens a known offline section or, deliberately, the top", () => {
  const { EMERGENCY_SECTIONS } = { EMERGENCY_SECTIONS: readFileSync("components/StoreTabs.tsx", "utf8")
    .split("EMERGENCY_SECTIONS = [")[1].split("]")[0].match(/"[a-z-]+"/g)!.map(id => JSON.parse(id) as string) };
  const held = readFileSync("mobile/held/emergency.html", "utf8");
  for (const id of EMERGENCY_SECTIONS) expect(held, id).toContain(`id="${id}"`);
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(join(dir, entry.name)) : /\.(ts|tsx)$/.test(entry.name) ? [join(dir, entry.name)] : []);
  const ids = new Set<string>();
  for (const file of [...files("lib/safety"), ...files("components/safety")]) {
    const text = readFileSync(file, "utf8");
    for (const [, id] of text.matchAll(/\/emergency#([a-z0-9-]+)/g)) ids.add(id);
    for (const [, id] of text.matchAll(/"#([a-z0-9-]+)"/g)) ids.add(id);
  }
  expect(ids.size).toBeGreaterThan(0);
  const mapped = { "more-help": "support-options" };
  for (const id of ids) expect([...EMERGENCY_SECTIONS, ...Object.keys(mapped)], `#${id} has no offline section: add it to EMERGENCY_SECTIONS (and both apps) or to the map`).toContain(id);
  // The same list in both apps.
  const list = JSON.stringify(EMERGENCY_SECTIONS);
  const android = readFileSync("mobile/android/app/src/main/java/uk/keepwise/app/EmergencyCalls.java", "utf8").split("EMERGENCY_SECTIONS = ")[1].split(";")[0];
  const ios = readFileSync("mobile/ios/App/App/KeepWiseBridge.swift", "utf8").split("emergencySections: Set<String> = ")[1].split("]")[0] + "]";
  expect(JSON.stringify(android.match(/"[a-z-]+"/g)!.map(id => JSON.parse(id)))).toBe(list);
  expect(JSON.stringify(ios.match(/"[a-z-]+"/g)!.map(id => JSON.parse(id)))).toBe(list);
});

it("registers emergency routing in the capture phase, ahead of the website's Link, and stops the click there", async () => {
  const source = readFileSync("components/StoreTabs.tsx", "utf8");
  expect(source).toMatch(/document\.addEventListener\("click", emergencyClick, true\)/);
  expect(source).toMatch(/document\.removeEventListener\("click", emergencyClick, true\)/);
  expect(source).toMatch(/event\.stopPropagation\(\);\s*void openEmergency\(event, url\.hash\)/);
});

it("offline, the Plan tab opens the saved household plan instead of the family dashboard", async () => {
  const { openPlan } = await import("@/components/StoreTabs");
  const assign = vi.fn();
  for (const [onLine, opened] of [[false, true], [true, false], [undefined, false]] as const) {
    assign.mockClear();
    vi.stubGlobal("navigator", { onLine });
    vi.stubGlobal("window", { location: { assign } });
    const event = { preventDefault: vi.fn() };
    openPlan(event);
    expect(event.preventDefault).toHaveBeenCalledTimes(opened ? 1 : 0);
    expect(assign.mock.calls).toEqual(opened ? [["/library/household"]] : []);
  }
  expect(readFileSync("components/StoreTabs.tsx", "utf8")).toMatch(/label === "Plan" && !disabled \? openPlan/);
});

it("app rollback: with both flags off, the app drops the worker and its copies and tells the home no plan is saved", async () => {
  const { OfflineReading } = await import("@/components/OfflineReading");
  const unregister = vi.fn(async () => true);
  const { register, serviceWorker } = serviceWorkers();
  const registrations = [{ active: { scriptURL: origin + "/kw-offline.js" }, unregister }];
  vi.stubGlobal("navigator", { userAgent: APP, serviceWorker: Object.assign(serviceWorker, { getRegistrations: async () => registrations }) });
  vi.stubGlobal("location", new URL(origin + "/library/household"));
  const names = ["kw-offline-app-v1", "someone-else"];
  const match = vi.fn(async () => new Response("plan")); // Still there until the worker is retired.
  vi.stubGlobal("caches", { match, keys: async () => [...names], delete: vi.fn(async (name: string) => names.splice(names.indexOf(name), 1).length > 0) });
  const setPlanSaved = vi.fn(async () => {});
  appWindow({ setPlanSaved });
  renderToStaticMarkup(<OfflineReading web={false} app={[]} />);
  await vi.waitFor(() => expect(names).toEqual(["someone-else"]));
  expect(unregister).toHaveBeenCalled();
  expect(register).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(setPlanSaved).toHaveBeenCalledWith({ saved: false }));
  expect(setPlanSaved).not.toHaveBeenCalledWith({ saved: true });
});


it("app rollback with the web flag still on: the app drops only its member copies, keeps the worker and the public course copies, and tells the home no plan is saved", async () => {
  const { OfflineReading } = await import("@/components/OfflineReading");
  const unregister = vi.fn(async () => true);
  const { register, serviceWorker } = serviceWorkers();
  const registrations = [{ active: { scriptURL: origin + "/kw-offline.js" }, unregister }];
  vi.stubGlobal("navigator", { userAgent: APP, serviceWorker: Object.assign(serviceWorker, { getRegistrations: async () => registrations }) });
  vi.stubGlobal("location", new URL(origin + "/library/household"));
  const names = ["kw-offline-app-v1", "kw-offline-v1", "someone-else"];
  const match = vi.fn(async () => null);
  vi.stubGlobal("caches", { match, keys: async () => [...names], delete: vi.fn(async (name: string) => names.splice(names.indexOf(name), 1).length > 0) });
  const setPlanSaved = vi.fn(async () => {});
  appWindow({ setPlanSaved });
  renderToStaticMarkup(<OfflineReading web={true} app={[]} />);
  await vi.waitFor(() => expect(names).toEqual(["kw-offline-v1", "someone-else"]));
  expect(unregister).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(setPlanSaved).toHaveBeenCalledWith({ saved: false }));
  expect(setPlanSaved).not.toHaveBeenCalledWith({ saved: true });
});

it("renders the worker component in every build, so either rollback reaches devices that installed it", () => {
  const layout = readFileSync("app/layout.tsx", "utf8");
  expect(layout).toMatch(/\n\s*<OfflineReading web=\{pwaEnabled\(\)\} app=\{appOffline\(\)\} \/>/);
  expect(layout).not.toMatch(/&&\s*<OfflineReading/);
});

it.each([true, false])("wires the offline Plan handler only to a Plan tab that is enabled (%s)", async planAvailable => {
  const { StoreTabs, openPlan } = await import("@/components/StoreTabs");
  stubWindow(APP, false);
  vi.stubGlobal("location", new URL(origin + "/library/first-phone/pack"));
  page.path = "/library/first-phone/pack";
  page.at = 0;
  const findPlan = (node: unknown): React.ReactElement<{ onClick?: unknown; href?: string }> | undefined => {
    if (Array.isArray(node)) return node.map(findPlan).find(Boolean);
    if (!React.isValidElement(node)) return undefined;
    const props = node.props as { children?: unknown };
    if (node.type === "a" && React.Children.toArray(props.children as React.ReactNode).includes("Plan")) return node as React.ReactElement<{ onClick?: unknown; href?: string }>;
    return findPlan(props.children);
  };
  StoreTabs({ planAvailable }); // mount: the app check runs
  page.at = 0;
  const plan = findPlan(StoreTabs({ planAvailable }));
  expect(plan).toBeDefined();
  expect(plan!.props.onClick).toBe(planAvailable ? openPlan : undefined);
  expect(plan!.props.href).toBe(planAvailable ? "/library" : undefined);
});
