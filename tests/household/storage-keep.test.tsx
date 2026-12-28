import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The full version, for when keeping answers is switched on.
vi.mock("../../lib/first-phone/keep-switch", () => ({ KEEP_ANSWERS: true }));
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
// These describe plan reminders as they will work once switched on. They are off for the opening (Astra A08 J06-4,
// J06-5): tests/household/restore-recheck.test.tsx checks nothing is set or shown while the real switch is off.
vi.mock("../../lib/household/reminders-switch", () => ({ PLAN_REMINDERS: true }));
vi.mock("next/headers", () => ({ cookies: async () => ({
  getAll: () => [...jar].map(([name, value]) => ({ name, value })), 
  has: (name: string) => jar.has(name), get: (name: string) => jar.has(name) ? { value: jar.get(name)! } : undefined, set,
}) }));
vi.mock("../../lib/household/browser-privacy", () => ({
  currentAccount: () => { if (!account.current) throw new Error("Sign in first"); return account.current; },
  checkMember: () => { if (!account.current) throw new Error("Sign in first"); return account.current; },
}));

import { PLAN_KEPT_COOKIE, planKeptTag } from "../../lib/household/plan-kept-cookie";
import { forgetPlanKept, markPlanKept } from "../../lib/household/plan-kept";
import { browserSession } from "../../lib/household/browser-session";
import { clearSession } from "../../lib/auth/policy";
import { BACKUP_AT_KEY, keepStorage, lastBackup, notePlanHere, PLAN_HERE_KEY, planHereNoted, recordBackup, safariTab, serverRemembersPlan } from "../../lib/household/storage-keep";
import { StorageNotice, goToRestore, planSaved, storageView } from "../../components/household/StorageNotice";
import { setAnswers } from "../../lib/first-phone/browser";
import { STORAGE_KEY as FIRST_PHONE_KEY } from "../../lib/first-phone/choices";
import { PROGRESS_KEY } from "../../lib/first-phone/progress";
import { getMemberSchema } from "../../lib/member/content";
import { emptyBackup } from "../../lib/member/state";
import { cookiesOf } from "../helpers/sign-in-cookies";
const HERE = cookiesOf("adult-a");

const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const MAC_SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15";
const IPHONE_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
const IPHONE_FIREFOX = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15";
const DESKTOP_CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const MAC_EDGE = MAC_SAFARI.replace("Safari/605.1.15", "Safari/605.1.15 Edg/131.0.0.0");

const user = { id: "adult-a", email: "a@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false };
beforeEach(() => {
  jar.clear(); set.mockClear(); account.current = null; window.localStorage.clear();
  session.mockResolvedValue({ status: "authenticated", user, expiresAt: Date.now() / 1000 + 1800 });
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("which browsers get the Safari note", () => {
  it.each([[IPHONE_SAFARI, true], [MAC_SAFARI, true], [IPHONE_CHROME, false], [IPHONE_FIREFOX, false],
    [DESKTOP_CHROME, false], [ANDROID_CHROME, false], [MAC_EDGE, false], [IPHONE_SAFARI + " KeepWiseApp/1 (ios)", false],
    [IPHONE_SAFARI.replace("Mobile/15E148", "GSA/350.0.0 Mobile/15E148"), false], [IPHONE_SAFARI + " Ddg/18.2", false]])(
    "%s", (ua, safari) => expect(safariTab(ua, false)).toBe(safari));
  it("never in a Home Screen web app", () => expect(safariTab(IPHONE_SAFARI, true)).toBe(false));
});

describe("what the notice shows", () => {
  it("says the plan has gone only after a wipe in a Safari tab, never after a deliberate clear", () => {
    // Wiped: nothing saved, the server remembers a plan here, and the plan-here mark went with it.
    expect(storageView(false, true, true, null, false)).toEqual({ kind: "gone" });
    // A deliberate clear (Clear everything, the map only, unticking, another adult) leaves the mark.
    expect(storageView(false, true, true, null, true)).toEqual({ kind: "none" });
    // Not a Safari tab (another browser, the app, a Home Screen app): the seven-day rule isn't the reason.
    expect(storageView(false, true, false, null, false)).toEqual({ kind: "none" });
    expect(storageView(false, false, true, null, false)).toEqual({ kind: "none" });
    // Unreadable choices are not an empty browser: never invite a restore over them.
    expect(storageView(null, true, true, null, false)).toEqual({ kind: "none" });
    expect(storageView(true, true, false, null)).toEqual({ kind: "none" });
    expect(storageView(true, true, true, "2026-12-20")).toEqual({ kind: "safari", on: "2026-12-20" });
  });
  it("renders nothing before the storage wording is approved", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    expect(renderToStaticMarkup(<StorageNotice baseSchema={{} as never} markKept={markPlanKept} />)).toBe("");
  });
});

describe("asking the browser to keep storage", () => {
  it("asks only in a Safari tab or Home Screen app, once", () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal("navigator", { storage: { persist }, userAgent: DESKTOP_CHROME });
    keepStorage(DESKTOP_CHROME, false);
    expect(persist).not.toHaveBeenCalled();
    keepStorage(IPHONE_SAFARI, false);
    keepStorage(IPHONE_SAFARI, false);
    expect(persist).toHaveBeenCalledTimes(1);
  });
});

describe("plan-here mark", () => {
  it("is a bare yes, set beside a saved plan", () => {
    expect(planHereNoted()).toBe(false);
    notePlanHere();
    expect(planHereNoted()).toBe(true);
    expect(window.localStorage.getItem(PLAN_HERE_KEY)).toBe("1");
  });
});

describe("backup date", () => {
  it("belongs to the adult who downloaded it", () => {
    account.current = { owner: "owner-a" };
    expect(lastBackup()).toBeNull();
    recordBackup("2026-12-22");
    expect(lastBackup()).toBe("2026-12-22");
    account.current = { owner: "owner-b" };
    expect(lastBackup()).toBeNull();
    window.localStorage.setItem(BACKUP_AT_KEY, "not json");
    expect(lastBackup()).toBeNull();
  });
  it("is unknown when signed out", () => {
    recordBackup("2026-12-22");
    expect(window.localStorage.getItem(BACKUP_AT_KEY)).toBeNull();
    expect(serverRemembersPlan()).toBe(false);
  });
});

describe("the plan-kept cookie", () => {
  it("is never set before the privacy notice describes it", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    expect(await markPlanKept()).toBe(false);
    expect(set).not.toHaveBeenCalled();
  });
  it("holds only a one-way digest tied to the adult, and is reported back as a yes or no", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,storage");
    expect(await markPlanKept()).toBe(true);
    const value = jar.get(PLAN_KEPT_COOKIE)!;
    expect(value).toBe(planKeptTag("adult-a"));
    expect(value).not.toContain("adult-a");
    expect(set.mock.calls[0][2]).toMatchObject({ httpOnly: true, sameSite: "lax", maxAge: 365 * 24 * 60 * 60 });
    jar.set(HERE.session, "h.e30.s");
    expect(await browserSession()).toMatchObject({ kept: true });
    jar.set(PLAN_KEPT_COOKIE, planKeptTag("adult-b"));
    expect(await browserSession()).toMatchObject({ kept: false });
    const answer = await browserSession();
    expect(JSON.stringify(answer)).not.toContain(planKeptTag("adult-b"));
  });
  it("is not set when signed out", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "storage");
    session.mockResolvedValue({ status: "absent" });
    expect(await markPlanKept()).toBe(false);
    expect(jar.has(PLAN_KEPT_COOKIE)).toBe(false);
  });
  it("goes when the adult clears everything or signs out", async () => {
    jar.set(PLAN_KEPT_COOKIE, planKeptTag("adult-a"));
    await forgetPlanKept();
    expect(jar.has(PLAN_KEPT_COOKIE)).toBe(false);
    const cookies = new Map<string, number>();
    clearSession({ cookies: { set: (name, _value, options) => cookies.set(name, options.maxAge) } }, { has: () => true, getAll: () => [] });
    expect(cookies.get(PLAN_KEPT_COOKIE)).toBe(0);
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
