import React, { type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEY, serialiseKeptChoices, type AgeBand } from "../lib/first-phone/choices";
import { PROGRESS_KEY } from "../lib/first-phone/progress";
import { apps, pairings, steps } from "../lib/first-phone/facts";

/**
 * The real pack and walkthrough components in the Node runner (as in first-phone-keep-answers.test.tsx), with
 * effects run, so the wrong child's ticks, an out-of-date page and unreadable records are tested as a parent meets
 * them (Astra B16 J01-9 to J01-12).
 */
const hooks = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0, effects: [] as (() => void)[] }));
vi.mock("react", async (original) => {
  const real = await original<typeof import("react")>();
  const slot = (initial: () => unknown) => {
    const i = hooks.cursor++;
    if (!(i in hooks.slots)) hooks.slots[i] = initial();
    return i;
  };
  return {
    ...real,
    useState(initial: unknown) {
      const i = slot(() => initial);
      return [hooks.slots[i], (next: unknown) => { hooks.slots[i] = typeof next === "function" ? (next as (s: unknown) => unknown)(hooks.slots[i]) : next; }];
    },
    useRef(initial: unknown) { return hooks.slots[slot(() => ({ current: initial }))]; },
    useCallback(fn: unknown) { return hooks.slots[slot(() => fn)]; },
    useEffect(fn: () => void) { const i = slot(() => null); if (!hooks.slots[i]) { hooks.slots[i] = true; hooks.effects.push(fn); } },
  };
});
vi.mock("react-dom", async (original) => ({ ...await original<object>(), flushSync: (fn: () => void) => fn() }));
const mapFor = vi.hoisted(() => ({ children: [] as string[] }));
vi.mock("../lib/household/browser-privacy", () => ({ checkMember: () => null }));
vi.mock("../lib/household/state", async (original) => ({
  ...await original<object>(),
  readHouseholdMap: () => ({ people: mapFor.children.map((ageBand, i) => ({ id: `p${i + 1}`, role: "child", ageBand })) }),
}));
const printPage = vi.hoisted(() => vi.fn());
vi.mock("../lib/files/output", async (original) => ({ ...await original<object>(), printPage }));

import { FirstPhonePack, whichChild } from "../components/FirstPhonePack";
import { FirstPhoneWalkthrough, keysFor } from "../components/FirstPhoneWalkthrough";
import { SLICE } from "../lib/household/state";
import { MEMBER_SLICES_KEY } from "../lib/member/state";
import { buildFirstPhonePlan } from "../lib/first-phone/plan";

const facts = { apps, pairings, steps };
const tick = "2026-12-20";
let data: Map<string, string>;
let blocked = false;
let listeners: Record<string, (event?: unknown) => void>;

const answers = (ageBand: AgeBand) => {
  data.set(STORAGE_KEY, serialiseKeptChoices({ ageBand, childPhone: "iphone", parentPhone: "iphone", apps: [] }));
};
const ticks = (child: number, completed: Record<string, Record<string, string>>) => data.set(PROGRESS_KEY, JSON.stringify({
  version: 3, child,
  completed: Object.fromEntries(Object.entries(completed).map(([n, done]) => [`${n}:iphone`, { version: 2, activeStage: "today", completed: done }])),
}));

beforeEach(() => {
  hooks.slots = []; hooks.effects = []; mapFor.children = []; printPage.mockClear();
  data = new Map(); listeners = {}; blocked = false;
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => { if (blocked) throw new Error("blocked"); return data.get(k) ?? null; },
      setItem: (k: string, v: string) => { data.set(k, v); },
      removeItem: (k: string) => { data.delete(k); },
    },
    addEventListener: (name: string, fn: () => void) => { listeners[name] = fn; },
    removeEventListener: () => {},
  });
  vi.stubGlobal("document", { getElementById: () => null });
});
afterEach(() => vi.unstubAllGlobals());

type El = ReactElement<Record<string, unknown> & { children?: ReactNode }>;
/** Renders the component, runs its effects once, and gives its current tree. */
function shown(Component: (props: { facts: typeof facts; signpost: string }) => ReactNode): El {
  hooks.cursor = 0;
  let tree = Component({ facts, signpost: "Help" });
  if (hooks.effects.length) {
    for (const effect of hooks.effects.splice(0)) effect();
    hooks.cursor = 0;
    tree = Component({ facts, signpost: "Help" });
  }
  return tree as El;
}
const html = (tree: ReactNode) => {
  const { slots } = hooks;
  const out = renderToStaticMarkup(<>{tree}</>).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  hooks.slots = slots;
  return out;
};
const pack = () => shown(FirstPhonePack as never);
const walk = () => shown(FirstPhoneWalkthrough as never);
const view = (tree: El) => (tree.props.children as El).props as { onPrint: () => void; child: number; progress: { completed: object } };

describe("one child for the heading and the ticks (J01-9)", () => {
  it("asks when the household map and the saved ticks give different numbers, and then uses that child's ticks only", () => {
    answers("13-14");
    mapFor.children = ["5-10", "13-14"];
    ticks(1, { 1: { "today:iphone-date-of-birth": tick }, 2: {} });
    expect(whichChild(1, 2, null)).toBeNull();
    expect(whichChild(1, 2, 3)).toBeNull();
    expect(whichChild(1, null, null)).toBe(1);
    expect(whichChild(2, 2, null)).toBe(2);
    data.set(MEMBER_SLICES_KEY, JSON.stringify({ [SLICE]: {} }));
    const ask = pack();
    expect(html(ask)).toContain("may belong to different children");
    expect(html(ask)).not.toContain("Your first-phone checklist");
    (ask.props.onChoose as (n: number) => void)(2);
    expect(html(pack())).toContain("checklist for Child 2");
    expect(html(pack())).not.toContain("Marked complete by you");
    expect(view(pack()).progress.completed).toEqual({});
    // The ticks change to another child in another tab: the choice no longer stands.
    ticks(3, {});
    listeners.storage({ key: PROGRESS_KEY });
    expect(html(pack())).toContain("Your ticks are saved for Child 3");
  });
});

describe("agreement ticks stay with the child they were made for", () => {
  it("shows no ticked promise once the pack is for another child, and brings it back for the first", () => {
    answers("13-14");
    mapFor.children = ["13-14", "13-14"];
    data.set(MEMBER_SLICES_KEY, JSON.stringify({ [SLICE]: {} }));
    ticks(1, {});
    const props = () => (pack().props.children as El).props as unknown as {
      child: number; agreementTicks: Record<string, boolean>; onAgreementTick: (line: string, on: boolean) => void };
    props().onAgreementTick("A promise", true);
    expect(props()).toMatchObject({ child: 1, agreementTicks: { "A promise": true } });
    ticks(2, {});
    listeners.storage({ key: PROGRESS_KEY });
    expect(props().child).toBe(2);
    expect(props().agreementTicks).toEqual({});
    ticks(1, {});
    listeners.storage({ key: PROGRESS_KEY });
    expect(props().agreementTicks).toEqual({ "A promise": true });
  });
});

describe("a pack never prints an older version (J01-10)", () => {
  it("reads answers and ticks again on a change in another tab, on our button and on the browser's own print", () => {
    answers("11-12");
    ticks(1, { 1: {} });
    expect(html(pack())).not.toContain("Marked complete by you");
    ticks(1, { 1: { "today:iphone-date-of-birth": tick } });
    listeners.storage({ key: PROGRESS_KEY });
    expect(html(pack())).toContain("Marked complete by you on 20 December 2026.");
    answers("13-14");
    listeners.beforeprint();
    expect(html(pack())).toContain("aged 13 to 14");
    ticks(2, { 2: {} });
    view(pack()).onPrint();
    expect(html(pack())).toContain("checklist for Child 2");
  });
});

describe("unsaved changes (J01-11)", () => {
  it("says they are not saved, offers both ways out, and gives no completion record or pack link", () => {
    answers("11-12");
    ticks(1, { 1: {} });
    const plan = buildFirstPhonePlan({ ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] });
    const keys = keysFor(plan);
    let tree = walk();
    // Another tab saves first, so this tab's ticks are refused.
    const theirs = JSON.stringify({ version: 3, child: 1, completed: { "1:iphone": { version: 2, activeStage: "today", completed: { [keys[1]]: tick } } } });
    data.set(PROGRESS_KEY, theirs);
    for (const key of keys) { (tree.props.onToggle as (k: string, on: boolean) => void)(key, true); tree = walk(); }
    const page = html(tree);
    expect(page).toContain("have not been saved");
    expect(page).not.toContain("Completion record");
    expect(renderToStaticMarkup(tree)).not.toContain('href="/library/first-phone/pack"');
    expect(data.get(PROGRESS_KEY)).toBe(theirs);
    // A change elsewhere never wipes unsaved work; the parent does that themselves.
    listeners.storage({ key: PROGRESS_KEY });
    expect(html(walk())).toContain("have not been saved");
    (walk().props.onReload as () => void)();
    expect(html(walk())).toContain(`1 of ${keys.length} marked complete`);
    expect(html(walk())).not.toContain("have not been saved");
  });
});

describe("answers or ticks that can't be read (J01-12)", () => {
  it("says which one, changes nothing, and still opens the steps and an unticked pack", () => {
    answers("11-12");
    data.set(PROGRESS_KEY, "{broken");
    expect(html(walk())).toContain("We couldn’t read your saved ticks");
    (walk().props.onBlank as () => void)();
    (walk().props.onToggle as (k: string, on: boolean) => void)("today:iphone-date-of-birth", true);
    expect(html(walk())).toContain("1 of 21 marked complete");
    expect(data.get(PROGRESS_KEY)).toBe("{broken");
    hooks.slots = [];
    (pack().props.onBlank as () => void)();
    const page = html(pack());
    expect(page).toContain("so none are shown here");
    expect(page).not.toContain("checklist for Child");
    expect(data.get(PROGRESS_KEY)).toBe("{broken");
  });

  it("does not call unreadable or blocked answers \"no answers\"", () => {
    for (const [Component, set] of [
      [FirstPhonePack, () => data.set(STORAGE_KEY, "{broken")], [FirstPhoneWalkthrough, () => { blocked = true; }],
    ] as const) {
      hooks.slots = []; set();
      expect(html(shown(Component as never))).toContain("We couldn’t open your saved answers");
    }
    blocked = false; data.clear(); hooks.slots = [];
    expect(html(walk())).toContain("four questions");
    expect(html(walk())).not.toContain("couldn’t");
  });
});
