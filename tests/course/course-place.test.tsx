import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { SessionPlayer } from "../../components/course/SessionPlayer";
import { summaries } from "../../components/course/SessionData";
import { ROUTES } from "../../components/course/session-01";
import { FIRST_ROUTINE, RECAP_TITLE, twoPartRoutes } from "../../components/course/two-part";
import { courseRoutes } from "../../components/course/worked-examples";
import {
  COURSE_PROGRESS_KEY, coursePlace, forgetCourseProgress, keepCoursePlace, markSessionDone, parseCourseProgress, withPlace,
} from "../../lib/course/progress";

// Rehearsal 2, item 10: the web course keeps the step reached, only for a family that keeps track, and offers to carry on.
const hooks = vi.hoisted(() => ({
  values: [] as unknown[], cursor: 0,
  effects: new Map<number, { deps: unknown[]; cleanup: void | (() => void) }>(),
}));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useRef: (current: unknown) => hooks.values[hooks.cursor++] ??= { current },
  useEffect: (effect: () => void | (() => void), deps: unknown[]) => {
    const i = hooks.cursor++;
    const previous = hooks.effects.get(i);
    if (previous && deps.length === previous.deps.length && deps.every((dep, j) => Object.is(dep, previous.deps[j]))) return;
    previous?.cleanup?.();
    hooks.effects.set(i, { deps, cleanup: effect() });
  },
  useState: (initial: unknown) => {
    const i = hooks.cursor++;
    if (!(i in hooks.values)) hooks.values[i] = initial;
    return [hooks.values[i], (next: unknown) => {
      hooks.values[i] = typeof next === "function" ? next(hooks.values[i]) : next;
    }];
  },
}));

function unmount() {
  for (const { cleanup } of hooks.effects.values()) cleanup?.();
  hooks.effects.clear();
  hooks.values = [];
}

afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap((child) => isValidElement<{ children?: ReactNode }>(child)
    ? [child, ...elements(child.props.children)] : []);
}

/** A browser's own storage: what is written can be read back. */
function browser(saved: Record<string, string> = {}) {
  const items = new Map(Object.entries(saved));
  const localStorage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => { items.set(key, value); }),
    removeItem: vi.fn((key: string) => { items.delete(key); }),
  };
  vi.stubGlobal("window", {
    addEventListener: vi.fn(), removeEventListener: vi.fn(), localStorage,
    location: { hash: "", pathname: "/course/the-voice-and-the-ask", search: "" }, history: { replaceState: vi.fn() },
  });
  return { items, localStorage };
}

const routes = () => twoPartRoutes(courseRoutes(1, ROUTES), FIRST_ROUTINE);

function open() {
  unmount();
  const all = routes();
  vi.stubGlobal("document", { getElementById: () => ({ textContent: JSON.stringify(all) }) });
  const component = () => SessionPlayer({ sessionId: "the-voice-and-the-ask", routes: summaries(all), paperHref: "/paper", dataId: "data" });
  const render = () => { hooks.cursor = 0; return component(); };
  render();
  render();
  return {
    html: () => renderToStaticMarkup(render()),
    click(label: string) {
      const button = elements(render()).find((el) => el.type === "button" && renderToStaticMarkup(el).includes(label));
      if (!button) throw new Error(`Missing button: ${label}`);
      button.props.onClick();
      render();
      render();
    },
  };
}

const tracked = (done: Record<string, string> = { "ai-writes-it-doesnt-know": "2026-12-20" }) =>
  ({ [COURSE_PROGRESS_KEY]: JSON.stringify({ version: 1, done }) });

it("keeps the place for a family that keeps track and offers to carry on after they leave", () => {
  vi.stubEnv("COURSE_TWO_PART", "1");
  vi.stubEnv("KEEPWISE_COURSE_WORKED_EXAMPLES", "1");
  const steps = routes()[0].steps;
  const recap = steps.findIndex(step => step.title === RECAP_TITLE);
  const { items } = browser(tracked());
  const page = open();
  expect(page.html()).not.toContain("Carry on where you left off");
  page.click("Start part two");
  expect(page.html()).toContain(RECAP_TITLE);
  // Only the session, the route and the step number.
  expect(JSON.parse(items.get(COURSE_PROGRESS_KEY)!).place).toEqual({ session: "the-voice-and-the-ask", route: "together", step: recap });

  const back = open();
  expect(back.html()).toContain("Carry on where you left off");
  back.click("Carry on where you left off");
  expect(back.html()).toContain(RECAP_TITLE);
  expect(back.html()).not.toContain("Carry on where you left off");
});

it("writes nothing for a family that hasn't chosen to keep track", () => {
  vi.stubEnv("COURSE_TWO_PART", "1");
  const saves: Record<string, string>[] = [{}, { [COURSE_PROGRESS_KEY]: JSON.stringify({ version: 1, done: {} }) }];
  for (const saved of saves) {
    const { localStorage } = browser(saved);
    const page = open();
    page.click("Start part two");
    expect(localStorage.setItem).not.toHaveBeenCalled();
    expect(open().html()).not.toContain("Carry on where you left off");
  }
});

it("drops the place when the session is finished, at its end, and when progress is forgotten", () => {
  const progress = parseCourseProgress(JSON.stringify({ version: 1, done: { "ai-writes-it-doesnt-know": "2026-12-20" } }));
  const placed = withPlace(progress, { session: "the-voice-and-the-ask", route: "together", step: 4 });
  expect(placed.place?.step).toBe(4);
  expect(markSessionDone(placed, "the-voice-and-the-ask", "2026-12-28").place).toBeUndefined();
  expect(markSessionDone(placed, "a-source-can-exist", "2026-12-28").place?.step).toBe(4);
  // A finished session keeps no place.
  expect(withPlace(placed, { session: "ai-writes-it-doesnt-know", route: "together", step: 2 }).place).toBeUndefined();

  const { items } = browser(tracked());
  expect(keepCoursePlace("the-voice-and-the-ask", { route: "together", step: 4 })).toBe(true);
  expect(coursePlace("the-voice-and-the-ask")?.step).toBe(4);
  expect(coursePlace("a-source-can-exist")).toBeUndefined();
  expect(keepCoursePlace("the-voice-and-the-ask", null)).toBe(false);
  expect(coursePlace("the-voice-and-the-ask")).toBeUndefined();
  keepCoursePlace("the-voice-and-the-ask", { route: "together", step: 4 });
  expect(forgetCourseProgress()).toBe(true);
  expect(items.has(COURSE_PROGRESS_KEY)).toBe(false);
});

it("reads back only a session, a route and a step number", () => {
  const read = (place: unknown) => parseCourseProgress(JSON.stringify({ version: 1, done: {}, place })).place;
  expect(read({ session: "the-voice-and-the-ask", route: "together", step: 3 })).toEqual({ session: "the-voice-and-the-ask", route: "together", step: 3 });
  for (const bad of [{ session: "nope", route: "together", step: 3 }, { session: "the-voice-and-the-ask", route: "together", step: 0 },
    { session: "the-voice-and-the-ask", route: "<b>", step: 3 }, { session: "the-voice-and-the-ask", route: "together", step: 2.5 }, "x", null]) {
    expect(read(bad)).toBeUndefined();
  }
  const extra = parseCourseProgress(JSON.stringify({ version: 1, done: {}, place: { session: "the-voice-and-the-ask", route: "together", step: 3, answer: "x" } }));
  expect(extra.place).toEqual({ session: "the-voice-and-the-ask", route: "together", step: 3 });
});

it("replaying a finished session leaves another session's place alone", () => {
  browser(tracked());
  expect(keepCoursePlace("the-voice-and-the-ask", { route: "together", step: 4 })).toBe(true);
  expect(keepCoursePlace("ai-writes-it-doesnt-know", { route: "together", step: 2 })).toBe(false);
  expect(keepCoursePlace("ai-writes-it-doesnt-know", null)).toBe(false);
  expect(coursePlace("the-voice-and-the-ask")?.step).toBe(4);
});

it("drops an older place when the family starts the session again", () => {
  vi.stubEnv("COURSE_TWO_PART", "1");
  vi.stubEnv("KEEPWISE_COURSE_WORKED_EXAMPLES", "1");
  browser(tracked());
  open().click("Start part two");
  expect(coursePlace("the-voice-and-the-ask")).toBeDefined();
  const back = open();
  back.click("Ages 8 to 11");
  expect(coursePlace("the-voice-and-the-ask")).toBeUndefined();
  expect(open().html()).not.toContain("Carry on where you left off");
});

it("never offers to carry on in a one-route academy player", () => {
  browser(tracked());
  keepCoursePlace("the-voice-and-the-ask", { route: "together", step: 4 });
  const one = routes().slice(0, 1);
  vi.stubGlobal("document", { getElementById: () => ({ textContent: JSON.stringify(one) }) });
  const render = () => { hooks.cursor = 0; return SessionPlayer({ sessionId: "the-voice-and-the-ask", routes: summaries(one), paperHref: "/paper", dataId: "data" }); };
  render();
  const html = renderToStaticMarkup(render());
  expect(html).not.toContain("Carry on where you left off");
});

it("keeps the place when the family stops or tries the short practice round", () => {
  vi.stubEnv("COURSE_TWO_PART", "1");
  vi.stubEnv("KEEPWISE_COURSE_WORKED_EXAMPLES", "1");
  browser(tracked());
  open().click("Start part two");
  const kept = coursePlace("the-voice-and-the-ask");
  expect(kept).toBeDefined();
  const back = open();
  back.click("Carry on where you left off");
  back.click("Stop");
  expect(coursePlace("the-voice-and-the-ask")).toEqual(kept);
  const again = open();
  again.click("Short practice round");
  expect(coursePlace("the-voice-and-the-ask")).toEqual(kept);
});
