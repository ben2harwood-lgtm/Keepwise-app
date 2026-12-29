/**
 * Plan reminders, full version (Astra A08 J06-4 to J06-13), as they work once switched on: the real switch is off
 * (tests/household/restore-recheck.test.tsx and plan-reminders.test.tsx check that nothing is written while it is).
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const store = new Map<string, string>();
const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k), clear: () => store.clear() };
vi.stubGlobal("window", { localStorage });

const session = vi.hoisted(() => vi.fn());
const jar = vi.hoisted(() => new Map<string, string>());
const set = vi.hoisted(() => vi.fn((name: string, value: string, options: { maxAge: number }) => {
  if (options.maxAge === 0) jar.delete(name); else jar.set(name, value);
}));
const account = vi.hoisted(() => ({ current: null as null | { owner: string; kept?: boolean } }));
vi.mock("../../lib/auth/session", () => ({ getAdultSession: session }));
vi.mock("../../lib/pwa/app-offline", () => ({ appOfflineEnabled: () => false }));
vi.mock("../../lib/household/reminders-switch", () => ({ PLAN_REMINDERS: true }));
vi.mock("next/headers", () => ({ cookies: async () => ({
  getAll: () => [...jar].map(([name, value]) => ({ name, value })),
  has: (name: string) => jar.has(name), get: (name: string) => jar.has(name) ? { value: jar.get(name)! } : undefined, set,
}) }));
vi.mock("../../lib/household/browser-privacy", () => ({
  currentAccount: () => { if (!account.current) throw new Error("Sign in first"); return account.current; },
  checkMember: () => { if (!account.current) throw new Error("Sign in first"); return account.current; },
}));

import { PLAN_KEPT_COOKIE, newPlanKeptValue, planKeptFor } from "../../lib/household/plan-kept-cookie";
import { forgetPlanKept, markPlanKept } from "../../lib/household/plan-kept";
import { browserSession } from "../../lib/household/browser-session";
import { clearSession } from "../../lib/auth/policy";
import { BACKUP_AT_KEY, PLAN_HERE_KEY, REMINDERS_KEY, browserTab, cookieHere, cookieSeconds, dropMarkerHeld, dropRecordsHeld,
  forgetCookie, lastBackup, notePlanHereHeld, offRecords, planHereNoted, recordBackupHeld, remindersOn, setCookie,
  turnOnHeld } from "../../lib/household/storage-keep";
import { StorageNotice, decide, goToRestore, planSaved, type Seen } from "../../components/household/StorageNotice";
import { PlanReminders } from "../../components/household/PlanReminders";
import { setAnswers } from "../../lib/first-phone/browser";
import { STORAGE_KEY as FIRST_PHONE_KEY } from "../../lib/first-phone/choices";
import { PROGRESS_KEY } from "../../lib/first-phone/progress";
import { getMemberSchema } from "../../lib/member/content";
import { emptyBackup } from "../../lib/member/state";
import { cookiesOf } from "../helpers/sign-in-cookies";
const HERE = cookiesOf("adult-a");

const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const IPAD_FIREFOX = "Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15";
const SECRET = "a-fictional-plan-reminders-secret-of-forty-chars";
const OPEN = "dashboard,times,child,plan-reminders";
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

const user = { id: "adult-a", email: "a@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false };
beforeEach(() => {
  jar.clear(); set.mockClear(); account.current = null; window.localStorage.clear();
  session.mockResolvedValue({ status: "authenticated", user, expiresAt: Date.now() / 1000 + 1800 });
  vi.stubEnv("PLAN_KEPT_SECRET", SECRET);
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", OPEN);
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("J06-4: off until the adult turns them on", () => {
  it("nothing is written, read for a note or shown before the choice", () => {
    account.current = { owner: "owner-a" };
    expect(remindersOn()).toBe(false);
    notePlanHereHeld("owner-a");
    expect(recordBackupHeld("2026-12-22", "owner-a")).toBe(false);
    expect(lastBackup()).toBeNull();
    expect([...store.keys()]).toEqual([]);
  });
  it("the choice is off by default and says nothing is stored until it is turned on", () => {
    account.current = { owner: "owner-a" };
    const html = renderToStaticMarkup(<PlanReminders schema={getMemberSchema()} markKept={async () => true} forgetKept={async () => true} />);
    expect(html).toContain("Plan reminders are off. Nothing for them is stored until you turn them on.");
    expect(html).toContain("Turn on plan reminders");
    expect(html).toContain("a cookie called kw_plan_kept");
    expect(html).toContain("Turning them off, signing out here or clearing everything tries to remove these records and the cookie.");
    expect(html).not.toMatch(/\b(safe|protected|guarantee)/i);
  });
  it("neither the choice nor a note shows until Ben has approved the words", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,storage");
    account.current = { owner: "owner-a" };
    expect(renderToStaticMarkup(<PlanReminders schema={getMemberSchema()} markKept={async () => true} forgetKept={async () => true} />)).toBe("");
    expect(renderToStaticMarkup(<StorageNotice baseSchema={{} as never} markKept={markPlanKept} forgetKept={forgetPlanKept} />)).toBe("");
    expect(turnOnHeld("owner-a", today(), true)).toBe(false);
    expect([...store.keys()]).toEqual([]);
  });
  it("turning on keeps the choice for this adult, and the marker only beside saved choices", () => {
    account.current = { owner: "owner-a" };
    expect(turnOnHeld("owner-b", today(), true)).toBe(false);
    expect(turnOnHeld("owner-a", today(), false)).toBe(true);
    expect(remindersOn()).toBe(true);
    expect(planHereNoted()).toBe(false);
    notePlanHereHeld("owner-a");
    expect(store.get(PLAN_HERE_KEY)).toBe("1");
    account.current = { owner: "owner-b" };
    expect(remindersOn()).toBe(false);
  });
});

describe("Astra roll-96 Q05 J01-5: a full storage turns reminders on whole or not at all", () => {
  it("leaves reminders off when the marker can't be written, as the adult is told", () => {
    account.current = { owner: "owner-a" };
    const setItem = localStorage.setItem;
    localStorage.setItem = (key: string, value: string) => {
      if (key === PLAN_HERE_KEY) throw new DOMException("full", "QuotaExceededError");
      setItem(key, value);
    };
    try { expect(() => turnOnHeld("owner-a", today(), true)).toThrow(); }
    finally { localStorage.setItem = setItem; }
    expect(store.has(REMINDERS_KEY)).toBe(false);
    expect(remindersOn()).toBe(false);
  });
});

describe("J06-10: how long the records last", () => {
  it("reminders lapse a year after they were turned on, and the cookie never outlives that", () => {
    account.current = { owner: "owner-a" };
    turnOnHeld("owner-a", daysAgo(100), true);
    expect(remindersOn()).toBe(true);
    expect(cookieSeconds()).toBeGreaterThan(264 * 86_400);
    expect(cookieSeconds()).toBeLessThanOrEqual(266 * 86_400);
    turnOnHeld("owner-a", daysAgo(366), true);
    expect(remindersOn()).toBe(false);
    expect(cookieSeconds()).toBe(0);
    // Lapsed records are leftovers: the notes remove them (decide below).
    expect(offRecords()).toBe(true);
  });
  it("the server caps the cookie at what the page asks for, never more than a year, and sets none for nothing", async () => {
    expect(await markPlanKept(1000)).toBe(true);
    expect(set.mock.calls.at(-1)![2]).toMatchObject({ httpOnly: true, sameSite: "lax", maxAge: 1000 });
    expect(await markPlanKept(10 * 365 * 86_400)).toBe(true);
    expect(set.mock.calls.at(-1)![2]).toMatchObject({ maxAge: 365 * 86_400 });
    set.mockClear();
    expect(await markPlanKept(0)).toBe(false);
    expect(set).not.toHaveBeenCalled();
  });
});

describe("J06-6: the cookie is a keyed MAC over a fresh random value", () => {
  it("differs in every browser, verifies only for its adult, and holds no plain digest of the account", () => {
    const one = newPlanKeptValue("adult-a")!;
    const two = newPlanKeptValue("adult-a")!;
    expect(one).not.toBe(two);
    expect(one).not.toContain("adult-a");
    expect(planKeptFor(one, "adult-a")).toBe(true);
    expect(planKeptFor(two, "adult-a")).toBe(true);
    expect(planKeptFor(one, "adult-b")).toBe(false);
    expect(planKeptFor(one.slice(0, -1) + (one.endsWith("A") ? "B" : "A"), "adult-a")).toBe(false);
    expect(planKeptFor(one, "adult-a", { PLAN_KEPT_SECRET: "another-fictional-secret-of-at-least-32-chars" })).toBe(false);
  });
  it("without the server key, no cookie is made", async () => {
    vi.stubEnv("PLAN_KEPT_SECRET", "short");
    expect(newPlanKeptValue("adult-a")).toBeNull();
    expect(await markPlanKept(1000)).toBe(false);
    expect(set).not.toHaveBeenCalled();
  });
  it("only a yes or no goes back, and another adult's, an older digest or any cookie while reminders are closed is removed (J06-8)", async () => {
    expect(await markPlanKept(1000)).toBe(true);
    const value = jar.get(PLAN_KEPT_COOKIE)!;
    jar.set("kw_adult_current", HERE.mark); jar.set(HERE.session, "h.e30.s");
    const answer = await browserSession();
    expect(answer).toMatchObject({ kept: true });
    expect(JSON.stringify(answer)).not.toContain(value);
    jar.set(PLAN_KEPT_COOKIE, newPlanKeptValue("adult-b")!);
    expect(await browserSession()).toMatchObject({ kept: false });
    expect(jar.has(PLAN_KEPT_COOKIE)).toBe(false);
    jar.set(PLAN_KEPT_COOKIE, "an-old-plain-sha256-digest");
    await browserSession();
    expect(jar.has(PLAN_KEPT_COOKIE)).toBe(false);
    jar.set(PLAN_KEPT_COOKIE, value);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard");
    expect(await browserSession()).toMatchObject({ kept: false });
    expect(jar.has(PLAN_KEPT_COOKIE)).toBe(false);
  });
  it("is not set when signed out, and goes at sign-out", async () => {
    session.mockResolvedValue({ status: "absent" });
    expect(await markPlanKept(1000)).toBe(false);
    expect(jar.has(PLAN_KEPT_COOKIE)).toBe(false);
    jar.set(PLAN_KEPT_COOKIE, "x");
    expect(await forgetPlanKept()).toBe(true);
    expect(jar.has(PLAN_KEPT_COOKIE)).toBe(false);
    const cookies = new Map<string, number>();
    clearSession({ cookies: { set: (name, _value, options) => cookies.set(name, options.maxAge) } }, { has: () => true, getAll: () => [] });
    expect(cookies.get(PLAN_KEPT_COOKIE)).toBe(0);
  });
});

describe("J06-7, J06-8: what the notes do", () => {
  const seen = (over: Partial<Seen>): Seen => ({ on: true, saved: true, noted: true, kept: true, leftovers: false, tab: true, backup: null, ...over });
  it("on, with saved choices: the marker and cookie follow them, and the tip shows only in a browser tab", () => {
    expect(decide(seen({ kept: false }))).toMatchObject({ note: true, mark: true, view: { kind: "tip", on: null } });
    expect(decide(seen({ backup: "2026-12-20" }))).toMatchObject({ mark: false, view: { kind: "tip", on: "2026-12-20" } });
    expect(decide(seen({ tab: false })).view).toEqual({ kind: "none" });
  });
  it("saved choices gone while the marker is still here were cleared on purpose: the cookie goes, then the marker, and no note", () => {
    expect(decide(seen({ saved: false }))).toMatchObject({ forget: true, dropMarker: true, view: { kind: "none" } });
    expect(decide(seen({ on: false, saved: false }))).toMatchObject({ forget: true, dropMarker: true, view: { kind: "none" } });
  });
  it("only the cookie left: the browser lost reminders and choices together, so the softened note shows", () => {
    expect(decide(seen({ on: false, saved: false, noted: false }))).toMatchObject({ view: { kind: "gone" }, forget: false });
    // Choices back with reminders off: the cookie has nothing left to say.
    expect(decide(seen({ on: false, saved: true, noted: false }))).toMatchObject({ forget: true, view: { kind: "none" } });
  });
  it("leftovers of reminders that are off or lapsed go, the cookie first; unreadable choices change nothing", () => {
    expect(decide(seen({ on: false, leftovers: true, noted: false }))).toMatchObject({ drop: true, forget: true, dropMarker: false });
    expect(decide(seen({ on: false, leftovers: true, noted: false, kept: false }))).toMatchObject({ drop: true, forget: false });
    expect(decide(seen({ saved: null }))).toMatchObject({ note: false, mark: false, drop: false, forget: false, view: { kind: "none" } });
    expect(decide(seen({ on: false, saved: false, noted: false, kept: false })).view).toEqual({ kind: "none" });
  });
  it("turning off removes the choice and date at once, and the marker only once the cookie has gone", async () => {
    account.current = { owner: "owner-a", kept: true };
    turnOnHeld("owner-a", today(), true);
    recordBackupHeld(today(), "owner-a");
    expect(dropRecordsHeld()).toBe(true);
    expect([...store.keys()]).toEqual([PLAN_HERE_KEY]);
    expect(await forgetCookie(async () => { throw new TypeError("offline"); })).toBe(false);
    expect(cookieHere()).toBe(true);
    expect(await forgetCookie(async () => true)).toBe(true);
    expect(cookieHere()).toBe(false);
    dropMarkerHeld("owner-a", true);
    expect([...store.keys()]).toEqual([]);
  });
  it("the marker stays when reminders were turned on again meanwhile with saved choices", () => {
    account.current = { owner: "owner-a" };
    turnOnHeld("owner-a", today(), true);
    dropMarkerHeld("owner-a", true);
    expect(store.get(PLAN_HERE_KEY)).toBe("1");
  });
  it("the cookie is asked for only while reminders are on, for what is left of the year", async () => {
    account.current = { owner: "owner-a" };
    const mark = vi.fn(async () => true);
    expect(await setCookie(mark)).toBe(false);
    turnOnHeld("owner-a", daysAgo(10), true);
    expect(await setCookie(mark)).toBe(true);
    expect((mark.mock.calls[0] as unknown as [number])[0]).toBeLessThanOrEqual(355 * 86_400);
  });
  it("takes the cookie away again when reminders were turned off while it was on its way (roll-102 Q08 W2.1)", async () => {
    account.current = { owner: "owner-a" };
    turnOnHeld("owner-a", today(), true);
    const forget = vi.fn(async () => true);
    expect(await setCookie(async () => { dropRecordsHeld(); return true; }, true, forget)).toBe(false);
    expect(forget).toHaveBeenCalledTimes(1);
    expect(cookieHere()).toBe(false);
  });
});

describe("J06-9: the backup date", () => {
  it("belongs to the adult who started the download, checked again when it is written", () => {
    account.current = { owner: "owner-a" };
    turnOnHeld("owner-a", today(), true);
    expect(recordBackupHeld("2026-12-22", "owner-b")).toBe(false);
    expect(recordBackupHeld("2026-12-22", null)).toBe(false);
    expect(recordBackupHeld("2026-12-22", "owner-a")).toBe(true);
    expect(lastBackup()).toBe("2026-12-22");
    account.current = { owner: "owner-b" };
    expect(lastBackup()).toBeNull();
    // Another adult signed in before the download finished: nothing is written for anyone.
    expect(recordBackupHeld("2026-12-23", "owner-a")).toBe(false);
    window.localStorage.setItem(BACKUP_AT_KEY, "not json");
    account.current = { owner: "owner-a" };
    expect(lastBackup()).toBeNull();
  });
  it("the download tells this window at once, and records nothing for an adult who left", () => {
    const source = readFileSync("components/MemberHousehold.tsx", "utf8");
    expect(source).toContain("await withHouseholdLock(() => recordBackupHeld(todayLocal(), adult?.owner ?? null))) notifyReminders();");
    expect(source).not.toContain("setBackup(current)");
  });
  it("is unknown when signed out", () => {
    expect(recordBackupHeld("2026-12-22", "owner-a")).toBe(false);
    expect(window.localStorage.getItem(BACKUP_AT_KEY)).toBeNull();
    expect(window.localStorage.getItem(REMINDERS_KEY)).toBeNull();
  });
});

describe("J06-12, J06-13: no browser is named from the user agent", () => {
  it("the tip's advice shows in any browser tab, never in the app or an installed web app", () => {
    expect(browserTab(IPHONE_SAFARI, false)).toBe(true);
    expect(browserTab(IPAD_FIREFOX, false)).toBe(true);
    expect(browserTab(IPHONE_SAFARI, true)).toBe(false);
    expect(browserTab(IPHONE_SAFARI + " KeepWiseApp/1 (ios)", false)).toBe(false);
  });
  it("the browser is asked to keep storage only when the adult turns reminders on", () => {
    const keep = readFileSync("lib/household/storage-keep.ts", "utf8");
    expect(keep).not.toContain("Safari\\/");
    const notice = readFileSync("components/household/StorageNotice.tsx", "utf8");
    expect(notice).not.toContain("askToKeepStorage");
    const choice = readFileSync("components/household/PlanReminders.tsx", "utf8");
    expect(choice).toContain("askToKeepStorage();");
  });
});

describe("what counts as a saved plan (A08 F2)", () => {
  const answers = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: ["whatsapp"] } as never;
  afterEach(() => setAnswers(null));
  it("first-phone answers nobody chose to keep are not a saved plan, so nothing is marked", () => {
    account.current = { owner: "owner-a" };
    setAnswers(answers, false);
    expect(window.localStorage.getItem(FIRST_PHONE_KEY)).toBeNull();
    expect(planSaved(getMemberSchema())).toBe(false);
  });
  it("answers the parent ticked to keep are a saved plan", () => {
    account.current = { owner: "owner-a" };
    setAnswers(answers, true);
    expect(planSaved(getMemberSchema())).toBe(true);
  });
  it("household data counts whatever happens to the answers", () => {
    account.current = { owner: "owner-a" };
    expect(planSaved(getMemberSchema())).toBe(false);
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...emptyBackup().progress, completed: { [getMemberSchema().phoneStepKeys[0]]: "2026-12-20" } }));
    setAnswers(answers, false);
    expect(planSaved(getMemberSchema())).toBe(true);
  });
});

describe("Go to Download and restore on the same page (A08 F1)", () => {
  type Fake = { id: string; tagName: string; open?: boolean; tabIndex?: number; parentElement: Fake | null; kids: Fake[];
    scrolled: number; focused: number; closest(sel: string): Fake | null; querySelector(sel: string): Fake | null;
    scrollIntoView(): void; focus(): void; getAttribute(name: string): string | null };
  function el(tagName: string, id = "", kids: Fake[] = []): Fake {
    const self: Fake = { id, tagName: tagName.toUpperCase(), parentElement: null, kids, scrolled: 0, focused: 0,
      closest(sel) { for (let at: Fake | null = self; at; at = at.parentElement) if (sel.split(",").some((s) => s.trim().toUpperCase() === at!.tagName)) return at; return null; },
      querySelector(sel) { for (const k of self.kids) { if (sel.split(",").some((s) => s.trim().toUpperCase() === k.tagName)) return k; const d = k.querySelector(sel); if (d) return d; } return null; },
      scrollIntoView() { self.scrolled++; }, focus() { self.focused++; }, getAttribute: () => null };
    for (const k of kids) k.parentElement = self;
    return self;
  }
  function page(root: Fake) {
    const all: Fake[] = []; (function walk(n: Fake) { all.push(n); n.kids.forEach(walk); })(root);
    const pushed: string[] = [];
    vi.stubGlobal("document", { getElementById: (id: string) => all.find((n) => n.id === id) ?? null });
    vi.stubGlobal("window", { localStorage, location: { hash: "" }, history: { pushState: (_: unknown, __: string, url: string) => pushed.push(url) } });
    return pushed;
  }
  afterEach(() => vi.stubGlobal("window", { localStorage }));
  it("with folds (the dashboard's household page): opens the Keep a copy fold, scrolls and focuses it", () => {
    const heading = el("h2", "", []);
    const section = el("section", "", [el("span", "backup"), heading]);
    const summary = el("summary");
    const fold = el("details", "keep-a-copy", [summary, el("div", "", [section])]);
    fold.open = false;
    const pushed = page(el("main", "", [fold]));
    expect(goToRestore("#keep-a-copy")).toBe(true);
    expect(fold.open).toBe(true);
    expect(fold.scrolled).toBe(1);
    expect(summary.focused).toBe(1);
    expect(pushed).toEqual(["#keep-a-copy"]);
  });
  it("opens the fold too when the link still names #backup inside it", () => {
    const section = el("section", "", [el("span", "backup"), el("h2")]);
    const fold = el("details", "keep-a-copy", [el("summary"), el("div", "", [section])]);
    fold.open = false;
    page(el("main", "", [fold]));
    expect(goToRestore("#backup")).toBe(true);
    expect(fold.open).toBe(true);
  });
  it("without folds (this branch): falls back to the #backup section, scrolls and focuses its heading", () => {
    const heading = el("h2");
    const section = el("section", "backup", [heading]);
    const pushed = page(el("main", "", [section]));
    expect(goToRestore("#keep-a-copy")).toBe(true);
    expect(section.scrolled).toBe(1);
    expect(heading.focused).toBe(1);
    expect(heading.tabIndex).toBe(-1);
    expect(pushed).toEqual(["#backup"]);
  });
  it("leaves links to another page, and missing targets, to the browser", () => {
    page(el("main"));
    expect(goToRestore("/library/household#backup")).toBe(false);
    expect(goToRestore("#keep-a-copy")).toBe(false);
  });
});

describe("review, 28 Dec: fail closed and quietly, and the year can't be stretched", () => {
  it("a refused cookie (no server key) is not asked for again on every change, but a press asks again", async () => {
    account.current = { owner: "owner-r" };
    turnOnHeld("owner-r", today(), true);
    const mark = vi.fn(async () => false);
    expect(await setCookie(mark)).toBe(false);
    expect(await setCookie(mark)).toBe(false);
    expect(mark).toHaveBeenCalledTimes(1);
    expect(await setCookie(mark, true)).toBe(false);
    expect(mark).toHaveBeenCalledTimes(2);
  });
  it("a missing or short key never throws: no cookie, and any cookie reads as no", async () => {
    vi.stubEnv("PLAN_KEPT_SECRET", "");
    expect(() => planKeptFor("v2.x.y", "adult-a")).not.toThrow();
    expect(planKeptFor(undefined, "adult-a")).toBe(false);
    expect(await markPlanKept(1000)).toBe(false);
    jar.set("kw_adult_current", HERE.mark); jar.set(HERE.session, "h.e30.s");
    jar.set(PLAN_KEPT_COOKIE, "v2.anything");
    expect(await browserSession()).toMatchObject({ kept: false });
    expect(jar.has(PLAN_KEPT_COOKIE)).toBe(false);
  });
  it("a turn-on day in the future is no day: the record never outlives its year", () => {
    account.current = { owner: "owner-a" };
    window.localStorage.setItem(REMINDERS_KEY, JSON.stringify({ owner: "owner-a", on: "2099-01-01" }));
    expect(remindersOn()).toBe(false);
    expect(cookieSeconds()).toBe(0);
    expect(offRecords()).toBe(true);
  });
  it("the lapse is exact: on for 364 days, off from day 365", () => {
    account.current = { owner: "owner-a" };
    turnOnHeld("owner-a", daysAgo(364), true);
    expect(remindersOn()).toBe(true);
    turnOnHeld("owner-a", daysAgo(365), true);
    expect(remindersOn()).toBe(false);
  });
});
