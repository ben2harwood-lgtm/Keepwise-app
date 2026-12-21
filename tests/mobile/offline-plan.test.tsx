// A4: "Saved on this phone" and the offline note on the household plan, and the app's worker registration.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { claims } from "@/content/claims/register.json";
import { OFFLINE_PLAN_COPY, offlinePlanCopy } from "@/lib/household/offline-copy";

const page = vi.hoisted(() => ({ path: "/library/household", states: [] as unknown[], at: 0, cleanup: [] as (() => void)[] }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path }));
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
const copy = { chip: "Saved on this phone", offline: OFFLINE_PLAN_COPY.offline.wording, sync: OFFLINE_PLAN_COPY.sync.wording };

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
  page.states = [];
  page.path = "/library/household";
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("registers every line as pending and shows them on the preview only until Ben approves", () => {
  for (const { id, wording } of Object.values(OFFLINE_PLAN_COPY)) {
    const entry = claims.filter(c => c.id === id);
    expect(entry).toHaveLength(1);
    expect(entry[0]).toMatchObject({ wording, status: "pending-ben", sources: ["lib/household/offline-copy.ts"] });
  }
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  expect(offlinePlanCopy()).toEqual({});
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
  expect(online).toContain(">Saved on this phone</span>");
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
    vi.stubGlobal("navigator", { userAgent, serviceWorker });
    vi.stubGlobal("location", new URL(origin + page.path));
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
  vi.stubGlobal("React", React);
  const { default: Layout, metadata } = await import("@/app/layout");
  renderToStaticMarkup(<Layout>Plan</Layout>);
  expect(register).toHaveBeenCalledTimes(1);
  expect(metadata.manifest).toBeUndefined(); // The installable website stays a separate switch.
});
