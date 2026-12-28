import { afterEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import LearnPage from "@/app/app/learn/page";
import { Course } from "@/app/app/learn/Learn";
import { COURSE_PROGRESS_KEY } from "@/lib/course/progress";
import { COURSE_SESSIONS } from "@/lib/course/sessions";
import { isLaunchPath } from "@/lib/launch";
import { openHome, StoreTabs } from "@/components/StoreTabs";
import { COURSE_OPEN } from "../helpers/switch-state";

vi.mock("next/navigation", () => ({ usePathname: () => window.location.pathname }));
// Run the mount effect and render the resulting state on the next pass.
const mounted = vi.hoisted(() => ({ value: undefined as unknown }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => [mounted.value ?? initial, (value: unknown) => { mounted.value = value; }],
  useEffect: (effect: () => void) => effect(),
}));

afterEach(() => {
  mounted.value = undefined;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([
  ["/", "Home"], ["/library/household", "Plan"], ["/course/a-source-can-exist", "Learn"],
  ["/guides", "Learn"], ["/trust/evidence", "Learn"], ["/emergency", "Help"],
])("shows one current app tab on %s and no tabs on the web", (pathname, label) => {
  vi.stubGlobal("window", { location: { pathname } });
  vi.stubGlobal("navigator", { userAgent: "KeepWiseApp/1 (ios)" });
  expect(renderToStaticMarkup(<StoreTabs planAvailable />)).toBe("");
  const html = renderToStaticMarkup(<StoreTabs planAvailable />);
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(html).toMatch(new RegExp('aria-current="page"[^<]*<svg.*?</svg>' + label + '</a>'));
  for (const href of ["/", "/library", "/app/learn", "/emergency"]) expect(html).toContain(`href="${href}"`);
  expect(renderToStaticMarkup(<StoreTabs planAvailable={false} />)).not.toContain('href="/library"');
  mounted.value = undefined; // New document.
  vi.stubGlobal("navigator", { userAgent: "Safari" });
  renderToStaticMarkup(<StoreTabs planAvailable />);
  expect(renderToStaticMarkup(<StoreTabs planAvailable />)).toBe("");
});

it("never marks a disabled Plan tab as the current page", () => {
  for (const pathname of ["/plan", "/account/delete", "/library"]) {
    mounted.value = undefined;
    vi.stubGlobal("window", { location: { pathname } });
    vi.stubGlobal("navigator", { userAgent: "KeepWiseApp/1 (ios)" });
    renderToStaticMarkup(<StoreTabs planAvailable={false} />);
    const html = renderToStaticMarkup(<StoreTabs planAvailable={false} />);
    expect(html).toMatch(/<a aria-disabled="true">/);
    expect(html).not.toMatch(/aria-disabled="true" aria-current|aria-current="page" aria-disabled/);
  }
  expect(readFileSync("app/store-app.css", "utf8")).toContain(".app-tabs [aria-disabled]:not([aria-current])");
});

it("opens the bundled home without passing any URL to native code", async () => {
  const home = vi.fn();
  const preventDefault = vi.fn();
  vi.stubGlobal("window", { Capacitor: { Plugins: { StoreRules: { openHome: home } } } });
  await openHome({ preventDefault });
  expect(preventDefault).toHaveBeenCalledOnce();
  expect(home).toHaveBeenCalledWith({ course: 0 }); // Nothing saved: no card on the bundled home.
  expect(readFileSync("mobile/ios/App/App/KeepWiseBridge.swift", "utf8")).toMatch(/func openHome[^]*?appStartServerURL.appendingPathComponent\("index.html"\)/);
  expect(readFileSync("mobile/android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java", "utf8")).toMatch(/void openHome[^]*?getLocalUrl\(\) \+ "\/index.html"/);
});

it.each(["r0", "r1"])("does not surface unpublished sessions or preview wording on %s", release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  // A fresh app with no course progress yet (the course card reads it on mount).
  vi.stubGlobal("window", { localStorage: { getItem: () => null }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  const html = renderToStaticMarkup(<LearnPage />);
  if (release === "r1" && COURSE_OPEN) {
    // The published course (/course on the launch list): the card that starts at session 1, then each session once, in
    // order, every one on the launch list.
    expect(html.match(/href="\/course[^"]*"/g)).toEqual([COURSE_SESSIONS[0], ...COURSE_SESSIONS].map(({ href }) => `href="${href}"`));
    for (const { href } of COURSE_SESSIONS) expect(isLaunchPath(href!), href).toBe(true);
    expect(html).toContain(`Start · session 1 of ${COURSE_SESSIONS.length}`);
    expect(isLaunchPath(COURSE_SESSIONS[0].href!)).toBe(true);
  } else expect(html).not.toContain("/course/");
  expect(html).not.toContain("Learn together.");
  expect(html.includes("/library/courses")).toBe(release === "r1");
  if (release === "r0") expect(html).toContain("/guides/");
});

it("keeps preview reading lists published and resumes the first unfinished session", () => {
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  const { sessions, guides, research } = LearnPage().props.children[1].props;
  for (const list of [guides, research]) {
    expect(list.length).toBeGreaterThan(0);
    for (const item of list) expect(isLaunchPath(item.href)).toBe(true);
  }
  expect(sessions).toHaveLength(COURSE_SESSIONS.length);
  const dates = (n: number) => Object.fromEntries(COURSE_SESSIONS.slice(0, n).map(s => [s.id, "2026-12-19"]));
  const getItem = vi.fn(() => JSON.stringify({ version: 1, done: dates(2) }));
  vi.stubGlobal("window", { localStorage: { getItem }, addEventListener: vi.fn() });
  const render = () => renderToStaticMarkup(<Course sessions={sessions} />);
  render();
  expect(getItem).toHaveBeenCalledWith(COURSE_PROGRESS_KEY);
  const html = render();
  expect(html).toContain("Continue · session 3 of 10");
  expect(html).toContain('href="/course/a-source-can-exist"');
  // The course no longer gives a time per route (PR 349: honest reading times are per sitting), so no estimate shows.
  expect(html).not.toContain("min left");
  getItem.mockReturnValue(JSON.stringify({ version: 1, done: dates(10) }));
  render();
  expect(render()).toContain("Completed");
});

it("reads saved completions on the study build without saving anything", () => {
  vi.stubEnv("KEEPWISE_STUDY", "1");
  const getItem = vi.fn(() => JSON.stringify({ version: 1, done: { [COURSE_SESSIONS[0].id]: "2026-12-19" } }));
  vi.stubGlobal("window", { localStorage: { getItem }, addEventListener: vi.fn() });
  const course = <Course sessions={LearnPage().props.children[1].props.sessions} />;
  renderToStaticMarkup(course);
  expect(getItem).toHaveBeenCalledWith(COURSE_PROGRESS_KEY);
  expect(renderToStaticMarkup(course)).toContain("Continue · session 2 of 10");
});
