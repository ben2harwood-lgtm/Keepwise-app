import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { COURSE_PROGRESS_KEY, type CourseProgress } from "@/lib/course/progress";
import { offlineCoursePaths, resumeSession } from "@/lib/course/resume";
import { COURSE_OPEN } from "../helpers/switch-state";

// Store app A6: course resume on the app home and the current and next sessions kept for offline reading.
// served: the course pages open (true), closed (false), or as the real launch list has them (null).
const page = vi.hoisted(() => ({ path: "/app/learn", served: null as boolean | null }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useEffect: (effect: () => void) => { effect(); },
}));
vi.mock("@/lib/release", async original => {
  const real = await original<typeof import("@/lib/release")>();
  return { ...real, servedPath: (href?: string) => (page.served !== null && href?.startsWith("/course/") ? (page.served ? href : undefined) : real.servedPath(href)) };
});

const done = (...ids: string[]): CourseProgress => ({ version: 1, done: Object.fromEntries(ids.map(id => [id, "2026-12-20"])) });
const storage = (progress: CourseProgress | null) => ({
  getItem: (key: string) => (key === COURSE_PROGRESS_KEY && progress ? JSON.stringify(progress) : null),
});

beforeEach(() => {
  vi.stubEnv("KEEPWISE_PWA", "1");
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  for (const key of ["KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"]) vi.stubEnv(key, "");
});
afterEach(() => {
  page.path = "/app/learn";
  page.served = null;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("resumes at the first unfinished session, and only once the family keeps track", () => {
  expect(resumeSession(null)).toBeNull();
  expect(resumeSession(done())?.number).toBe(1);
  expect(resumeSession(done("the-voice-and-the-ask", "ai-writes-it-doesnt-know"))?.number).toBe(3);
  expect(resumeSession(done("the-voice-and-the-ask", "a-source-can-exist"))?.number).toBe(2);
  const all = ["the-voice-and-the-ask", "ai-writes-it-doesnt-know", "a-source-can-exist", "what-never-goes-in", "ai-and-schoolwork",
    "real-changed-or-cant-tell-yet", "who-posted-it-first", "the-code-on-your-phone", "when-you-cant-tell", "our-family-plan"];
  expect(resumeSession(done(...all))).toBeNull();
  expect(resumeSession(done(...all.slice(0, 9)))?.number).toBe(10);
});

it("CLM-9611: resumes the session with a saved place before the first unfinished one", () => {
  const place = (session: string) => ({ ...done(), place: { session, route: "/x", step: 2 } });
  expect(resumeSession(place("a-source-can-exist"))?.number).toBe(3);
  // A place in a finished session is ignored.
  expect(resumeSession({ ...done("a-source-can-exist"), place: { session: "a-source-can-exist", route: "/x", step: 2 } })?.number).toBe(1);
});

it("keeps the current and next sessions with their paper versions, falling back to the open session", () => {
  expect(offlineCoursePaths(done("the-voice-and-the-ask", "ai-writes-it-doesnt-know"))).toEqual([
    "/course/a-source-can-exist", "/course/a-source-can-exist/paper", "/course/what-never-goes-in", "/course/what-never-goes-in/paper",
  ]);
  expect(offlineCoursePaths(null, "/course/who-posted-it-first/paper")).toEqual([
    "/course/who-posted-it-first", "/course/who-posted-it-first/paper", "/course/the-code-on-your-phone", "/course/the-code-on-your-phone/paper",
  ]);
  expect(offlineCoursePaths(null, "/course/our-family-plan")).toEqual(["/course/our-family-plan", "/course/our-family-plan/paper"]);
  expect(offlineCoursePaths(null, "/guides")).toEqual([]);
});

it("tells the bundled home only the session number to resume", async () => {
  const { openHome } = await import("@/components/StoreTabs");
  const home = vi.fn(async () => {});
  vi.stubGlobal("window", { Capacitor: { Plugins: { StoreRules: { openHome: home } } }, localStorage: storage(done("the-voice-and-the-ask")) });
  await openHome({ preventDefault: vi.fn() });
  expect(home).toHaveBeenCalledWith({ course: 2 });
});

it("asks the worker for the current and next sessions inside the app only", async () => {
  const { CourseOffline } = await import("@/components/course/CourseOffline");
  const origin = "https://example.test";
  for (const userAgent of ["Mozilla/5.0 KeepWiseApp/1 (ios)", "Mozilla/5.0 Safari"]) {
    const active = { scriptURL: origin + "/kw-offline.js", state: "activated", postMessage: vi.fn() };
    const register = vi.fn(async () => {});
    const serviceWorker = Object.assign(new EventTarget(), { register, ready: Promise.resolve({ active }), controller: null });
    vi.stubGlobal("navigator", { serviceWorker, userAgent });
    vi.stubGlobal("location", new URL(origin + page.path));
    vi.stubGlobal("window", { localStorage: storage(done("the-voice-and-the-ask")) });
    renderToStaticMarkup(<CourseOffline />);
    await new Promise(resolve => setTimeout(resolve, 0));
    if (userAgent.includes("KeepWiseApp/")) {
      expect(register).toHaveBeenCalledWith("/kw-offline.js", { scope: "/", updateViaCache: "none" });
      expect(active.postMessage.mock.calls.map(([path]) => path)).toEqual([
        "/course/ai-writes-it-doesnt-know", "/course/ai-writes-it-doesnt-know/paper", "/course/a-source-can-exist", "/course/a-source-can-exist/paper",
      ]);
    } else {
      expect(register).not.toHaveBeenCalled();
      expect(active.postMessage).not.toHaveBeenCalled();
    }
  }
});

async function worker() {
  const { GET } = await import("@/app/kw-offline.js/route");
  const listeners = new Map<string, (event: unknown) => void>();
  const store = new Map<string, Response>();
  const network = vi.fn(async () => new Response("lesson", { headers: { "content-type": "text/html" } }));
  const caches = {
    keys: async () => [], delete: async () => true,
    open: async () => ({ put: async (url: string, value: Response) => { store.set(url, value); },
      delete: async (url: string) => store.delete(url), match: async (url: string) => store.get(url)?.clone() }),
  };
  const self = { location: new URL("https://family.test"), clients: { claim: vi.fn() }, skipWaiting: vi.fn(), registration: { unregister: vi.fn() },
    addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener) };
  runInNewContext(await GET().text(), { self, caches, fetch: network, URL, Response });
  const save = async (data: string) => {
    const waits: Promise<unknown>[] = [];
    listeners.get("message")?.({ data, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits);
  };
  return { save, store, network };
}

it("saves published course sessions only, as public copies", async () => {
  page.served = false;
  const closed = await worker();
  await closed.save("/course/a-source-can-exist");
  expect(closed.network).not.toHaveBeenCalled();
  // As built: the real launch list saves a session only once /course is open (COURSE_OPEN), as the open case below.
  page.served = null;
  const real = await worker();
  await real.save("/course/a-source-can-exist");
  expect([...real.store.keys()]).toEqual(COURSE_OPEN ? ["https://family.test/course/a-source-can-exist"] : []);
  expect(real.network).toHaveBeenCalledTimes(COURSE_OPEN ? 1 : 0);

  page.served = true;
  const open = await worker();
  for (const path of ["/course/a-source-can-exist", "/course/a-source-can-exist/paper", "/course/record", "/course/not-a-session"]) await open.save(path);
  expect([...open.store.keys()]).toEqual(["https://family.test/course/a-source-can-exist", "https://family.test/course/a-source-can-exist/paper"]);
  expect(open.network).toHaveBeenCalledWith("https://family.test/course/a-source-can-exist", expect.objectContaining({ credentials: "omit" }));
});

it("forgetting progress also clears the number the app keeps for its home", async () => {
  const { forgetCourseProgress } = await import("@/lib/course/progress");
  const forgetCourse = vi.fn(async () => {});
  vi.stubGlobal("window", { Capacitor: { Plugins: { StoreRules: { forgetCourse } } }, localStorage: { getItem: () => null } });
  expect(forgetCourseProgress()).toBe(true);
  expect(forgetCourse).toHaveBeenCalledOnce();
  vi.stubGlobal("window", { localStorage: { getItem: () => null } });
  expect(forgetCourseProgress()).toBe(true); // On the web there is nothing else to clear.
});

it("Help opens the bundled contacts in the app, and /emergency in older builds", async () => {
  const { openEmergency } = await import("@/components/StoreTabs");
  const help = vi.fn(async () => {});
  const preventDefault = vi.fn();
  vi.stubGlobal("window", { Capacitor: { Plugins: { StoreRules: { openEmergency: help } } } });
  await openEmergency({ preventDefault });
  expect(preventDefault).toHaveBeenCalledOnce();
  expect(help).toHaveBeenCalledWith();
  const older = vi.fn();
  vi.stubGlobal("window", { Capacitor: { Plugins: { StoreRules: {} } } });
  await openEmergency({ preventDefault: older });
  expect(older).not.toHaveBeenCalled(); // The link's own href, /emergency, is followed.
});

it("leaves the web fonts to tokens.css, so the preloaded files are the ones used", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  expect(readFileSync("app/store-app.css", "utf8")).not.toMatch(/@font-face/);
  expect(readFileSync("app/tokens.css", "utf8")).toMatch(/font-family: "Manrope";\s*src: url\("\/fonts\/manrope-var\.woff2"\)/);
  for (const file of ["manrope-latin-var.woff2", "newsreader-latin-var.woff2"]) expect(existsSync("app/fonts/" + file)).toBe(false);
});
