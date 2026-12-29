import { describe, expect, it } from "vitest";
import { stillCurrent, watchStillCurrent, type CheckClock } from "../../components/trust/still-current";

/**
 * Astra roll-65 Q01 J01-2 and Q02 J01-2: a parent who leaves a guide open past the day its check runs out, or comes
 * back to it through history, must not still see the date. The footer date and the guide's own line are looked at
 * again at the boundary and whenever the page is shown again.
 */

function fakeBrowser(start: string) {
  let now = Date.parse(start);
  const listeners = new Map<string, Set<() => void>>();
  const timers = new Map<number, { at: number; run: () => void }>();
  let id = 0;
  const target = (prefix: string) => ({
    addEventListener: (type: string, run: () => void) => {
      const key = `${prefix}:${type}`;
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key)!.add(run);
    },
    removeEventListener: (type: string, run: () => void) => listeners.get(`${prefix}:${type}`)?.delete(run),
  });
  const doc = { ...target("document"), visibilityState: "visible" as DocumentVisibilityState };
  const clock = {
    now: () => now,
    document: doc,
    window: target("window"),
    setTimeout: (run: () => void, ms: number) => { timers.set(++id, { at: now + ms, run }); return id; },
    clearTimeout: (timer: unknown) => { timers.delete(timer as number); },
  } as unknown as CheckClock;
  return {
    clock,
    doc,
    /** Moves the clock on without running any timer: a sleeping laptop, or a page kept in the back-forward cache. */
    sleep: (to: string) => { now = Date.parse(to); },
    /** Moves the clock on, running timers that fall due on the way, as an open tab would. */
    wait: (to: string) => {
      const end = Date.parse(to);
      for (;;) {
        const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].run();
      }
      now = end;
    },
    fire: (prefix: "document" | "window", type: string) => [...(listeners.get(`${prefix}:${type}`) ?? [])].forEach((run) => run()),
    listening: () => [...listeners.values()].reduce((n, s) => n + s.size, 0),
    pending: () => timers.size,
  };
}

describe("a shown check date is looked at again", () => {
  const ON = "2027-01-15";
  const DUE = "2027-04-15";

  it("is current from its day to its due day, inclusive", () => {
    expect(stillCurrent(ON, DUE, "2027-01-14")).toBe(false);
    expect(stillCurrent(ON, DUE, ON)).toBe(true);
    expect(stillCurrent(ON, DUE, DUE)).toBe(true);
    expect(stillCurrent(ON, DUE, "2027-04-16")).toBe(false);
  });

  it("hides the date at the start of the day after it is due, in a tab left open", () => {
    const b = fakeBrowser("2027-04-15T21:00:00Z");
    const seen: boolean[] = [];
    watchStillCurrent(ON, DUE, (c) => seen.push(c), b.clock);
    expect(seen).toEqual([true]);
    b.wait("2027-04-15T23:59:59Z");
    expect(seen.at(-1)).toBe(true);
    b.wait("2027-04-16T00:00:01Z");
    expect(seen.at(-1)).toBe(false);
    expect(b.pending()).toBe(0); // Nothing left to wait for once overdue.
  });

  it("waits in steps when the due day is further off than one timer can wait", () => {
    const b = fakeBrowser("2027-01-15T09:00:00Z");
    const seen: boolean[] = [];
    watchStillCurrent(ON, DUE, (c) => seen.push(c), b.clock);
    b.wait("2027-04-15T12:00:00Z");
    expect(seen.at(-1)).toBe(true);
    b.wait("2027-04-16T00:00:00Z");
    expect(seen.at(-1)).toBe(false);
  });

  it("looks again within a minute when a timer is held up by sleep, with no event", () => {
    const b = fakeBrowser("2027-04-15T23:00:00Z");
    const seen: boolean[] = [];
    watchStillCurrent(ON, DUE, (c) => seen.push(c), b.clock);
    // The laptop sleeps past the boundary; no timer runs meanwhile and no return event follows.
    b.sleep("2027-04-16T07:00:00Z");
    expect(seen.at(-1)).toBe(true);
    b.wait("2027-04-16T07:01:00Z");
    expect(seen.at(-1)).toBe(false);
  });

  it("never waits more than a minute at a time", () => {
    const b = fakeBrowser("2027-01-20T10:00:00Z");
    const seen: boolean[] = [];
    watchStillCurrent(ON, DUE, (c) => seen.push(c), b.clock);
    b.wait("2027-01-20T10:00:59Z");
    expect(seen).toHaveLength(1);
    b.wait("2027-01-20T10:01:00Z");
    expect(seen).toHaveLength(2);
  });

  it.each([
    ["the tab shown again", "document", "visibilitychange"],
    ["the window focused", "window", "focus"],
    ["the page restored from the back-forward cache", "window", "pageshow"],
  ] as const)("hides an expired date when the parent comes back: %s", (_name, target, type) => {
    const b = fakeBrowser("2027-04-15T20:00:00Z");
    const seen: boolean[] = [];
    watchStillCurrent(ON, DUE, (c) => seen.push(c), b.clock);
    // The reproduction: the page sleeps past the due day with no timer running, then the parent returns.
    b.sleep("2027-04-17T08:00:00Z");
    expect(seen.at(-1)).toBe(true);
    b.fire(target, type);
    expect(seen.at(-1)).toBe(false);
  });

  it("doesn't look again while the tab is still hidden, and does once it is shown", () => {
    const b = fakeBrowser("2027-04-15T20:00:00Z");
    const seen: boolean[] = [];
    watchStillCurrent(ON, DUE, (c) => seen.push(c), b.clock);
    b.sleep("2027-04-17T08:00:00Z");
    b.doc.visibilityState = "hidden";
    b.fire("document", "visibilitychange");
    expect(seen).toEqual([true]);
    b.doc.visibilityState = "visible";
    b.fire("document", "visibilitychange");
    expect(seen.at(-1)).toBe(false);
  });

  it("shows a check dated ahead of the reader's day only once that day comes", () => {
    const b = fakeBrowser("2027-01-14T22:00:00Z");
    const seen: boolean[] = [];
    watchStillCurrent(ON, DUE, (c) => seen.push(c), b.clock);
    expect(seen).toEqual([false]);
    b.wait("2027-01-15T00:00:01Z");
    expect(seen.at(-1)).toBe(true);
  });

  it("stops listening and waiting when the page lets it go", () => {
    const b = fakeBrowser("2027-02-01T10:00:00Z");
    const stop = watchStillCurrent(ON, DUE, () => {}, b.clock);
    expect(b.listening()).toBe(3);
    expect(b.pending()).toBe(1);
    stop();
    expect(b.listening()).toBe(0);
    expect(b.pending()).toBe(0);
  });
});
