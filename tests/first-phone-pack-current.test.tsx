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

import { FirstPhonePack } from "../components/FirstPhonePack";
import { FirstPhoneWalkthrough, TICKS_DROPPED, keysFor } from "../components/FirstPhoneWalkthrough";
import { SLICE } from "../lib/household/state";
import { MEMBER_SLICES_KEY } from "../lib/member/state";
import { buildFirstPhonePlan } from "../lib/first-phone/plan";

const facts = { apps, pairings, steps };
const tick = "2026-12-20";
let data: Map<string, string>;
let blocked = false;
let listeners: Record<string, (event?: unknown) => void>;

/** Kept answers, and the children an adult said they are for. */
const answers = (ageBand: AgeBand, children = [1], rest: object = {}) => {
  data.set(STORAGE_KEY, serialiseKeptChoices({ ageBand, childPhone: "iphone", parentPhone: "iphone", apps: [], ...rest }, children));
};
/** Lets a save finish. */
const settle = () => new Promise((done) => setTimeout(done, 0));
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
  vi.stubGlobal("navigator", { locks: { request: async (_name: string, work: () => unknown) => work() } });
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

describe("one child for the heading, the answers and the ticks (J01-9, R38 J01-1)", () => {
  it("asks again when the household map numbers the child differently, and never swaps to other ticks itself", () => {
    answers("13-14");
    mapFor.children = ["5-10", "13-14"];
    ticks(1, { 1: { "today:iphone-date-of-birth": tick }, 2: {} });
    data.set(MEMBER_SLICES_KEY, JSON.stringify({ [SLICE]: {} }));
    const ask = pack();
    expect(html(ask)).toContain("Your household map has a child of this age as Child 2");
    expect(html(ask)).not.toContain("Your first-phone checklist");
    (ask.props.onPrint as () => void)();
    expect(html(pack())).toContain("checklist for Child 1");
    // The ticks change to another child in another tab: nobody has said the answers are for that one.
    ticks(3, {});
    listeners.storage({ key: PROGRESS_KEY });
    expect(html(pack())).toContain("may be for a different child from the saved ticks");
  });

  it("makes no pack or steps for Child 2 from Child 1's answers until an adult says so", async () => {
    answers("13-14");
    ticks(2, { 1: { "today:iphone-date-of-birth": tick } });
    expect(html(pack())).toContain("may be for a different child from the saved ticks");
    hooks.slots = []; hooks.effects = [];
    const ask = walk();
    expect(html(ask)).toContain("Which child are these answers for?");
    expect(html(ask)).not.toContain("marked complete");
    (ask.props.onConfirm as () => void)();
    await settle();
    expect(html(walk())).toContain("0 of 21 marked complete");
    hooks.slots = []; hooks.effects = [];
    expect(html(pack())).toContain("checklist for Child 2");
  });
});

describe("agreement ticks stay with the pack they were made for", () => {
  it("clears every ticked promise once the child or any answer changes (R38 J01-3)", () => {
    answers("13-14", [1, 2]);
    ticks(1, {});
    const props = () => (pack().props.children as El).props as unknown as {
      child: number; agreementTicks: Record<string, boolean>; onAgreementTick: (line: string, on: boolean) => void };
    for (const change of [() => ticks(2, {}), () => answers("13-14", [1], { parentPhone: "android" }), () => answers("13-14", [1], { apps: ["whatsapp"] })]) {
      answers("13-14", [1, 2]); ticks(1, {}); listeners.storage?.({ key: PROGRESS_KEY });
      props().onAgreementTick("A promise", true);
      expect(props()).toMatchObject({ child: 1, agreementTicks: { "A promise": true } });
      change();
      listeners.storage({ key: PROGRESS_KEY });
      expect(props().agreementTicks).toEqual({});
    }
  });
});

describe("a pack's answers to earlier questions never come back (Q16 J01-9, J01-10)", () => {
  it("asks about the map again, and clears the promises, after other answers, no answers or unreadable ones", () => {
    mapFor.children = ["5-10", "13-14"];
    data.set(MEMBER_SLICES_KEY, JSON.stringify({ [SLICE]: {} }));
    const start = () => { answers("13-14", [1]); ticks(1, { 1: {} }); listeners.storage?.({ key: STORAGE_KEY }); };
    const props = () => (pack().props.children as El).props as unknown as { agreementTicks: object; onAgreementTick: (line: string, on: boolean) => void };
    start();
    for (const change of [() => answers("11-12", [1]), () => data.delete(STORAGE_KEY), () => data.set(STORAGE_KEY, "{broken")]) {
      expect(html(pack())).toContain("as Child 2");
      (pack().props.onPrint as () => void)();
      props().onAgreementTick("A promise", true);
      expect(props().agreementTicks).toEqual({ "A promise": true });
      change(); listeners.storage({ key: STORAGE_KEY }); pack(); start();
    }
    (pack().props.onPrint as () => void)();
    expect(props().agreementTicks).toEqual({});
  });

  it("asks again, and clears the promises, when the household map is replaced by one that gives the same number (roll-83 Q01 J01-1)", () => {
    mapFor.children = ["5-10", "13-14"];
    data.set(MEMBER_SLICES_KEY, JSON.stringify({ [SLICE]: {} }));
    answers("13-14", [1]); ticks(1, { 1: {} });
    const props = () => (pack().props.children as El).props as unknown as { agreementTicks: object; onAgreementTick: (line: string, on: boolean) => void };
    expect(html(pack())).toContain("as Child 2");
    (pack().props.onPrint as () => void)();
    props().onAgreementTick("A promise", true);
    expect(props().agreementTicks).toEqual({ "A promise": true });
    mapFor.children = ["11-12", "13-14"];
    listeners.storage({ key: MEMBER_SLICES_KEY });
    expect(html(pack())).toContain("as Child 2");
    (pack().props.onPrint as () => void)();
    expect(props().agreementTicks).toEqual({});
  });
});

it("clears the promises when new answers or ticks take the place of the same ones, for the same child and map (roll-102 Q03 J01-3)", () => {
  const props = () => (pack().props.children as El).props as unknown as { agreementTicks: object; onAgreementTick: (line: string, on: boolean) => void };
  const again = (made: string) => data.set(STORAGE_KEY, serialiseKeptChoices({ ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] }, [1], { id: made, made }));
  again("a".repeat(16)); ticks(1, { 1: {} });
  props().onAgreementTick("A promise", true);
  listeners.storage({ key: STORAGE_KEY });
  expect(props().agreementTicks).toEqual({ "A promise": true });
  again("b".repeat(16)); listeners.storage({ key: STORAGE_KEY });
  expect(props().agreementTicks).toEqual({});
});

describe("a pack never prints an older version (J01-10)", () => {
  it("reads answers and ticks again on a change in another tab, on our button and on the browser's own print", () => {
    answers("11-12");
    ticks(1, { 1: {} });
    expect(html(pack())).not.toContain("Marked complete by you");
    ticks(1, { 1: { "today:iphone-date-of-birth": tick } });
    listeners.storage({ key: PROGRESS_KEY });
    expect(html(pack())).toContain("Marked complete by you on 20 December 2026.");
    answers("13-14", [1, 2]);
    listeners.beforeprint();
    expect(html(pack())).toContain("aged 13 to 14");
    ticks(2, { 2: {} });
    view(pack()).onPrint();
    expect(html(pack())).toContain("checklist for Child 2");
  });
});

describe("unsaved changes (J01-11)", () => {
  const plan = buildFirstPhonePlan({ ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] });
  const keys = keysFor(plan);
  const press = (key: string) => (walk().props.onToggle as (k: string, on: boolean) => void)(key, true);
  const saved = (completed: object) => JSON.stringify({ version: 3, child: 1, completed: { "1:iphone": { version: 2, activeStage: "today", completed } } });

  it("adds to what another tab saved in the meantime (R38 J01-2)", async () => {
    answers("11-12");
    ticks(1, { 1: {} });
    walk();
    data.set(PROGRESS_KEY, saved({ [keys[1]]: tick }));
    press(keys[0]);
    press(keys[2]);
    await settle();
    expect(html(walk())).toContain(`3 of ${keys.length} marked complete`);
    expect(Object.keys(JSON.parse(data.get(PROGRESS_KEY)!).completed["1:iphone"].completed).sort()).toEqual([keys[0], keys[1], keys[2]].sort());
  });

  it("says they are not saved, offers both ways out, and gives no completion record or pack link", async () => {
    answers("11-12");
    ticks(1, { 1: {} });
    walk();
    // This browser can't keep two tabs apart, so nothing is saved.
    vi.stubGlobal("navigator", {});
    const theirs = saved({ [keys[1]]: tick });
    data.set(PROGRESS_KEY, theirs);
    for (const key of keys) press(key);
    await settle();
    const page = html(walk());
    expect(page).toContain("have not been saved");
    expect(page).not.toContain("Completion record");
    expect(renderToStaticMarkup(walk())).not.toContain('href="/library/first-phone/pack"');
    expect(data.get(PROGRESS_KEY)).toBe(theirs);
    // A change elsewhere never wipes unsaved work; the parent does that themselves.
    listeners.storage({ key: PROGRESS_KEY });
    expect(html(walk())).toContain("have not been saved");
    // Going back fails: the ticks on the page stay, and the parent is told (R38 J01-6).
    blocked = true;
    (walk().props.onReload as () => void)();
    // Nothing could be read here, not even the answers, so it doesn't say the ticks were unreadable (Astra roll-107 G024).
    expect(html(walk())).toContain("We couldn’t read your saved answers. The ticks on this page are still here, but they are not saved.");
    expect(html(walk())).not.toContain("couldn’t read your saved ticks");
    expect(html(walk())).toContain(`${keys.length} of ${keys.length} marked complete`);
    blocked = false;
    (walk().props.onReload as () => void)();
    expect(html(walk())).toContain(`1 of ${keys.length} marked complete`);
    expect(html(walk())).not.toContain("have not been saved");
  });
});

describe("answers or ticks that can't be read (J01-12)", () => {
  it("says which one, changes nothing, and still opens the steps and an unticked pack", async () => {
    answers("11-12");
    const broken = "";
    data.set(PROGRESS_KEY, broken);
    expect(html(walk())).toContain("We couldn’t read your saved ticks");
    (walk().props.onBlank as () => void)();
    (walk().props.onToggle as (k: string, on: boolean) => void)("today:iphone-date-of-birth", true);
    await settle();
    expect(html(walk())).toContain("1 of 21 marked complete");
    expect(html(walk())).toContain("last only while this page is open");
    expect(html(walk())).not.toContain("Try saving again");
    expect(data.get(PROGRESS_KEY)).toBe(broken);
    hooks.slots = [];
    (pack().props.onBlank as () => void)();
    const page = html(pack());
    expect(page).toContain("so none are shown here");
    expect(page).not.toContain("checklist for Child");
    expect(data.get(PROGRESS_KEY)).toBe(broken);
    // The ticks can be read again when it prints. It was opened unticked, so it prints unticked (R38 J01-4).
    ticks(1, { 1: { "today:iphone-date-of-birth": tick } });
    listeners.beforeprint();
    expect(html(pack())).not.toContain("checklist for Child");
    expect(html(pack())).not.toContain("Marked complete by you");
    (view(pack()) as unknown as { onSavedTicks: () => void }).onSavedTicks();
    expect(html(pack())).toContain("checklist for Child 1");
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

describe("saves and answers that change while a page is open (fresh review, 27 Dec)", () => {
  /** Another tab holds the lock until the returned function is called. */
  const hold = () => {
    let open!: () => void;
    const held = new Promise<void>((done) => { open = done; });
    vi.stubGlobal("navigator", { locks: { request: async (_name: string, work: () => unknown) => { await held; return work(); } } });
    return open;
  };
  const steps = () => walk().props as unknown as {
    plan?: { choices: { ageBand: string } }; progress?: { completed: object }; unsaved?: string;
    onToggle: (key: string, on: boolean) => void; onRetry: () => void; onReload: () => void; onBlank: () => void;
  };
  const child = () => walk().props as unknown as { child: number; onChild: (child: number) => void; onConfirm: () => void };
  const kept = () => JSON.parse(data.get(STORAGE_KEY)!);
  const saved = () => JSON.parse(data.get(PROGRESS_KEY)!).completed["1:iphone"].completed;
  const [first, second, third] = keysFor(buildFirstPhonePlan({ ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] }, tick));
  const noLocks = () => vi.stubGlobal("navigator", {});
  const locks = () => vi.stubGlobal("navigator", { locks: { request: async (_name: string, work: () => unknown) => work() } });

  it("checks whose the answers are for a second tick that came while the first was being saved (roll-106 Q11 J01-3)", async () => {
    const { setTabAnswers, readAnswers } = await import("../lib/first-phone/browser");
    const mine = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] } as never;
    answers("11-12", [1]); ticks(1, { 1: {} });
    readAnswers(); setTabAnswers(mine, null); // This tab's own copy, beside the kept record.
    walk(); child().onConfirm?.(); await settle();
    let open!: () => void; let turns = 0;
    const held = new Promise<void>((done) => { open = done; });
    vi.stubGlobal("navigator", { locks: { request: async (_name: string, work: () => unknown) => {
      turns += 1;
      if (turns === 1) await held;
      // Between the two saves another adult clears the answers and keeps the same ones for child 2.
      if (turns === 2) data.set(STORAGE_KEY, serialiseKeptChoices(mine, [2], { id: "c".repeat(16), made: "c".repeat(16) }));
      return work();
    } } });
    steps().onToggle(first, true);
    steps().onToggle(second, true);
    open(); await settle(); await settle();
    expect(turns).toBeGreaterThan(1);
    expect(Object.keys(saved())).not.toContain(second);
    expect(kept().children).toEqual([2]);
  });

  it("asks whose the new answers are once a save in flight, or a retry, is done", async () => {
    for (const retry of [false, true]) {
      hooks.slots = []; hooks.effects = [];
      answers("11-12", [1]); ticks(1, { 1: { [first]: tick } }); walk();
      if (retry) noLocks();
      const open = retry ? () => {} : hold();
      steps().onToggle(second, true);
      await settle();
      answers("15-16", []); listeners.storage({ key: STORAGE_KEY });
      if (retry) { expect(steps().unsaved).toBe("failed"); locks(); steps().onRetry(); }
      open(); await settle();
      expect(html(walk())).toContain("Which child are these answers for?");
      expect(Object.keys(saved()).sort()).toEqual([first, second].sort());
      expect(kept().children).toBeUndefined();
    }
  });

  it("never puts a child's number on answers this page isn't showing", async () => {
    answers("11-12", [1]); ticks(1, { 1: {} }); walk();
    answers("15-16", []); // No storage event has come yet.
    steps().onToggle(first, true); await settle();
    expect(kept().children).toBeUndefined();
    expect(html(walk())).toContain("Which child are these answers for?");
  });

  it("names no child from ticks that last only for this visit", async () => {
    answers("15-16", []); data.set(PROGRESS_KEY, "{");
    walk(); steps().onBlank();
    // Nobody has said whose these answers are, so that is asked even for ticks that won't be saved (Q16 J01-7).
    expect(html(walk())).toMatch(/last only while this page is open.*Which child are these answers for\?/);
    child().onConfirm(); steps().onToggle(first, true); await settle();
    expect(html(walk())).toContain("1 of 21 marked complete");
    expect(kept().children).toBeUndefined();
    expect(data.get(PROGRESS_KEY)).toBe("{");
  });

  it("opens unsaved steps at the child the answers are for, and asks before another child gets them (Q16 J01-7)", () => {
    answers("11-12", [2]); data.set(PROGRESS_KEY, "{");
    walk(); steps().onBlank(); steps().onToggle(first, true);
    expect(child().child).toBe(2);
    expect(html(walk())).toContain("1 of 21 marked complete");
    child().onChild(3);
    expect(html(walk())).toContain("Which child are these answers for?");
    child().onConfirm();
    expect(html(walk())).toContain("0 of 21 marked complete");
    child().onChild(2);
    expect(html(walk())).toContain("1 of 21 marked complete");
    expect(kept().children).toEqual([2]);
  });

  it("calls nothing finished or saved, and opens no pack, until the last tick is saved (Q16 J01-5)", async () => {
    const all = keysFor(buildFirstPhonePlan({ ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] }, tick));
    answers("11-12", [1]); ticks(1, { 1: Object.fromEntries(all.slice(1).map((key) => [key, tick])) }); walk();
    const seen = () => { const markup = renderToStaticMarkup(walk()); return { record: markup.includes("data-record"), notes: /href="\/library\/first-phone\/pack">Your printable pack/.test(markup), saving: markup.includes("data-saving") }; };
    expect(seen()).toEqual({ record: false, notes: true, saving: false });
    let open = hold(); steps().onToggle(all[0], true); await settle();
    expect(html(walk())).toContain(`${all.length} of ${all.length} marked complete`);
    expect(seen()).toEqual({ record: false, notes: false, saving: true });
    open(); await settle();
    expect(seen()).toEqual({ record: true, notes: true, saving: false });
    // Opening another stage changes no tick, so the record stays while that is saved.
    open = hold(); (walk().props as unknown as { onStage: (stage: string) => void }).onStage("today"); await settle();
    expect(seen().record).toBe(true);
    open(); await settle();
    // A child chosen and then changed back is still two changes to save (roll-83 Q01 J01-3).
    open = hold(); child().onChild(2); child().onChild(1); await settle();
    expect(seen()).toEqual({ record: false, notes: false, saving: true });
    open(); await settle();
    expect(seen()).toEqual({ record: true, notes: true, saving: false });
    // Another child's tick on its way counts too, whichever child is open.
    open = hold(); child().onChild(2); child().onConfirm(); steps().onToggle(first, true); child().onChild(1); await settle();
    expect(seen()).toEqual({ record: false, notes: false, saving: true });
    open(); await settle();
    expect(seen()).toEqual({ record: true, notes: true, saving: false });
  });

  it("waits for the child's number to be saved before it says anything is", async () => {
    answers("11-12", []); ticks(1, { 1: { [first]: tick } }); walk();
    const open = hold(); child().onConfirm(); await settle();
    expect(renderToStaticMarkup(walk())).toContain("data-saving");
    open(); await settle();
    expect(renderToStaticMarkup(walk())).not.toContain("data-saving");
    expect(kept().children).toEqual([1]);
  });

  it("offers no save for ticks whose answers have gone, and keeps them on the page", async () => {
    answers("11-12", [1]); ticks(1, { 1: {} }); walk();
    noLocks(); steps().onToggle(first, true); await settle();
    data.clear(); steps().onReload();
    const page = html(walk());
    expect(page).toContain("1 of 21 marked complete");
    expect(page).toContain("they are not saved");
    expect(page).not.toContain("Try saving again");
    locks(); steps().onToggle(second, true); await settle();
    expect(html(walk())).toContain("2 of 21 marked complete");
    expect(data.size).toBe(0);
  });

  it("says so when the kept answers can't take the child's number, and tries again (Q16 J01-6)", async () => {
    answers("11-12", []); walk();
    const { localStorage: store } = window as unknown as { localStorage: { setItem: (key: string, value: string) => void } };
    const set = store.setItem;
    store.setItem = (key, value) => { if (key === STORAGE_KEY) throw new Error("full"); set(key, value); };
    steps().onToggle(first, true); await settle();
    expect(steps().unsaved).toBe("failed");
    expect(data.has(PROGRESS_KEY)).toBe(false);
    store.setItem = set; steps().onRetry(); await settle();
    expect(steps().unsaved).toBeUndefined();
    expect(kept().children).toEqual([1]);
  });

  it("dates a tick by the day it was pressed, however late it is saved (Q16 J01-11)", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 28, 23, 59) });
    try {
      answers("11-12", [1]); ticks(1, { 1: {} }); walk();
      const open = hold(); steps().onToggle(first, true);
      vi.setSystemTime(new Date(2026, 11, 29, 0, 5)); open(); await settle();
      expect(saved()).toEqual({ [first]: "2026-12-28" });
    } finally { vi.useRealTimers(); }
  });

  it("says the ticks couldn't be read only when it was the ticks, not the answers (Astra roll-107 G024)", async () => {
    answers("11-12", [1]); data.set(PROGRESS_KEY, "{"); walk(); steps().onBlank(); steps().onToggle(first, true);
    steps().onReload();
    expect(html(walk())).toContain("We still couldn’t read your saved ticks. The ones on this page are still here.");
    blocked = true; steps().onReload(); blocked = false;
    expect(html(walk())).toContain("We couldn’t read your saved answers. The ticks on this page are still here.");
    expect(html(walk())).not.toContain("We still couldn’t read your saved ticks");
    expect(html(walk())).toContain("1 of 21 marked complete");
  });

  it("keeps the ticks on the page when the saved answers have gone by the time the adult looks again (Q16 J01-8)", async () => {
    answers("11-12", [1]); data.set(PROGRESS_KEY, "{"); walk(); steps().onBlank(); steps().onToggle(first, true);
    data.delete(STORAGE_KEY); steps().onReload();
    const page = html(walk());
    expect(page).toContain("1 of 21 marked complete");
    expect(page).toMatch(/Your saved answers are no longer in this browser\. The ticks on this page are still here\. .*Answer the .*four questions/);
    expect(page).not.toContain("couldn’t read your saved ticks. The ones");
  });

  it("goes back to the saved ticks only when a save being tried has finished, and loses no newer tick", async () => {
    answers("11-12", [1]); ticks(1, { 1: {} }); walk();
    noLocks(); steps().onToggle(first, true); await settle();
    const open = hold(); steps().onRetry(); steps().onToggle(second, true); steps().onReload();
    steps().onToggle(third, true); // Too late: the saved ticks have been asked for, so this isn't shown or lost later.
    open(); await settle();
    expect(Object.keys(saved()).sort()).toEqual([first, second].sort());
    expect(Object.keys(steps().progress!.completed).sort()).toEqual([first, second].sort());
    // When the retry fails, the adult's choice stands and the page isn't left saying "not saved".
    noLocks(); steps().onToggle(third, true); await settle();
    steps().onRetry(); steps().onReload(); await settle();
    expect(steps().unsaved).toBeUndefined();
    expect(Object.keys(steps().progress!.completed).sort()).toEqual([first, second].sort());
  });

  it("never brings back ticks that were cleared while a save waited", async () => {
    answers("11-12", [1]); ticks(1, { 1: { [first]: tick } }); walk();
    const open = hold(); steps().onToggle(second, true);
    data.delete(PROGRESS_KEY); open(); await settle();
    expect(data.has(PROGRESS_KEY)).toBe(false);
    expect(steps().progress!.completed).toEqual({});
    // The adult is told, until they tick something again (roll-83 Q01 J01-4).
    expect(html(walk())).toContain(TICKS_DROPPED);
    // Nor does leaving the page and coming back, or choosing a child, put the note away (roll-102 Q05 J01-4).
    hooks.slots = []; hooks.effects = []; walk();
    expect(html(walk())).toContain(TICKS_DROPPED);
    (walk().props as unknown as { onChild: (child: number) => void }).onChild(1); await settle();
    expect(html(walk())).toContain(TICKS_DROPPED);
    steps().onToggle(first, true); await settle();
    expect(html(walk())).not.toContain(TICKS_DROPPED);
    expect(Object.keys(saved())).toEqual([first]);
  });

  it("adds no first tick to ticks restored while it waited, and says so (roll-72 Q02 J01-1)", async () => {
    answers("11-12", [1]); walk();
    const open = hold(); steps().onToggle(first, true);
    ticks(2, { 2: { [second]: tick } });
    const restored = data.get(PROGRESS_KEY);
    open(); await settle();
    expect(data.get(PROGRESS_KEY)).toBe(restored);
    expect(kept().children).toEqual([1]);
    expect(html(walk())).toContain(TICKS_DROPPED);
  });

  it("names no child on answers cleared and kept again with the same choices (roll-72 Q02 J01-2)", async () => {
    const again = (made: string) => data.set(STORAGE_KEY, serialiseKeptChoices({ ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] }, [], { id: made, made }));
    again("a".repeat(16)); walk();
    const open = hold(); steps().onToggle(first, true);
    again("b".repeat(16)); open(); await settle();
    expect(kept().children).toBeUndefined();
    expect(data.has(PROGRESS_KEY)).toBe(false);
  });

  it("keeps unsaved ticks when one look at the saved answers fails, and shows the note above the question", async () => {
    answers("11-12", [1]); ticks(1, { 1: {} }); walk();
    noLocks(); steps().onToggle(first, true); await settle();
    const { localStorage: store } = window as unknown as { localStorage: { getItem: (key: string) => string | null } };
    const get = store.getItem;
    let looks = 0;
    store.getItem = (key) => { if (key === STORAGE_KEY && looks++ === 0) throw new Error("blocked"); return get(key); };
    steps().onReload();
    expect(Object.keys(steps().progress!.completed)).toEqual([first]);
    (walk().props as unknown as { onChild: (child: number) => void }).onChild(2); await settle();
    expect(html(walk())).toMatch(/Changes on this page have not been saved.*Which child are these answers for\?/);
  });

  it("doesn't bring a first tick back after its answers were cleared, or write answers another tab has replaced", async () => {
    answers("11-12", [1]); walk();
    let open = hold(); steps().onToggle(first, true);
    data.clear(); open(); await settle();
    expect(data.size).toBe(0);
    expect(html(walk())).toContain("four questions");

    // The child is named in the same turn as the tick, on whatever answers are kept by then.
    hooks.slots = []; hooks.effects = [];
    answers("11-12", []); walk();
    open = hold(); steps().onToggle(first, true);
    expect(kept().children).toBeUndefined();
    answers("15-16", []); open(); await settle();
    expect(kept()).toMatchObject({ choices: { ageBand: "15-16" } });
    expect(kept().children).toBeUndefined();
  });

  it("saves whose the answers are with the kept answers, so nobody is asked again after a reload", async () => {
    answers("11-12", []); walk();
    steps().onToggle(first, true); await settle();
    expect(kept().children).toEqual([1]);

    hooks.slots = []; hooks.effects = []; data.clear();
    answers("13-14", []); ticks(2, { 1: { [first]: tick } }); walk();
    (walk().props as unknown as { onConfirm: () => void }).onConfirm(); await settle();
    expect(kept().children).toEqual([2]);
  });
});
