// A plan opened offline, then checked online while its page stays open: it must work like one opened online.
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openBackup, sealBackup } from "../../lib/household/backup";
import { beginSignOut, beginSignOutEverywhere, checkMember, currentAccount, openBrowser, OFFLINE_KEY, OWNER_KEY, PENDING_KEY, verifyAccount } from "../../lib/household/browser-privacy";
import { watchSession } from "../../lib/household/session-watch";
import { readBackup, readMember, updateMember } from "../../lib/member/browser";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const schema = { lessonKeys: ["one", "two"], practice: [], tools: [], phoneStepKeys: [], sliceReaders: {} };
const phone = { userAgent: "Mozilla/5.0 Mobile KeepWiseApp/1 (android)", onLine: true };
const adult = (owner = "a", offline = 7 * DAY, member = true) => ({ owner, backup: btoa(owner.repeat(32)), expires: Date.now() + HOUR, member, offline });
let answer: () => Promise<ReturnType<typeof adult> | null>;
const check = () => phone.onLine ? answer() : Promise.reject(new TypeError("Load failed"));
const choose = async () => "attach" as const;
const reload = vi.fn();
const record = () => JSON.parse(window.localStorage.getItem(OFFLINE_KEY) ?? "null");
let stop: (() => void) | undefined;

function browser() {
  const map = new Map<string, string>();
  return Object.assign(new EventTarget(), {
    Capacitor: { Plugins: { StoreRules: { householdUnlocked: async () => ({ unlocked: true }) } } },
    localStorage: {
      get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null,
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => map.set(key, value),
      removeItem: (key: string) => map.delete(key),
    },
  });
}

/** Opened offline ten minutes before its record ends, then left open. */
let hidden = false;
async function openedOffline() {
  hidden = false;
  answer = async () => adult();
  phone.onLine = true;
  await openBrowser(check, choose);
  phone.onLine = false;
  vi.setSystemTime(Date.now() + 7 * DAY - 10 * MINUTE);
  const account = await openBrowser(check, choose);
  if (!account || account === "expired") throw new Error("not opened");
  expect(account.backup).toBe("");
  stop = watchSession(account, check, reload, { cover: (now) => { hidden = now; } });
}
async function reconnect() {
  phone.onLine = true;
  window.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(0);
}

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2027-02-01T09:00:00Z"), toFake: ["Date", "setTimeout", "clearTimeout"] });
  reload.mockReset();
  vi.stubGlobal("window", browser());
  vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("navigator", phone);
});
afterEach(() => { stop?.(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it("keeps saving after the offline record would have ended", async () => {
  await openedOffline();
  await reconnect();
  const asked = Date.now();
  await vi.advanceTimersByTimeAsync(20 * MINUTE);
  expect(() => checkMember()).not.toThrow();
  await updateMember(schema, member => ({ ...member, lessons: { one: "2027-02-08" } }));
  expect(readMember(schema).lessons).toEqual({ one: "2027-02-08" });
  // The offline window starts again from this check.
  expect(record()).toMatchObject({ owner: "a", issued: asked, expires: asked + 7 * DAY });
  expect(reload).not.toHaveBeenCalled();
  // The new check's own hour. A kept sign-in then renews again; once it can't, the page carries on under the offline
  // window, because the device lock has just been passed, and nothing typed is lost to a reload (Q12 J01-8).
  await vi.advanceTimersByTimeAsync(40 * MINUTE);
  expect(reload).not.toHaveBeenCalled();
  phone.onLine = false;
  await vi.advanceTimersByTimeAsync(60 * MINUTE);
  expect(reload).not.toHaveBeenCalled();
  expect(currentAccount()).toMatchObject({ owner: "a", backup: "" });
  expect(hidden).toBe(false);
  // Past that window too, no answer is no word that the adult has lost it: hidden, and kept (roll-80 Q07 J01-4).
  await vi.advanceTimersByTimeAsync(7 * DAY);
  expect(hidden).toBe(true); expect(reload).not.toHaveBeenCalled();
  phone.onLine = true;
  window.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(0);
  expect(hidden).toBe(false); expect(reload).not.toHaveBeenCalled();
});

it.each([["after the page noticed", true], ["before the page noticed", false]])("downloads and restores a backup %s", async (_, noticed) => {
  await openedOffline();
  await expect(sealBackup(readBackup(schema))).rejects.toThrow();
  if (noticed) await reconnect(); else phone.onLine = true;
  const file = await sealBackup(readBackup(schema));
  expect(await openBackup(file, schema)).not.toBeNull();
  expect(currentAccount().backup).not.toBe("");
});

it("keeps a restore preview when the page's own check lands after it", async () => {
  await openedOffline();
  phone.onLine = true;
  const before = await verifyAccount();
  await reconnect();
  expect(currentAccount()).toBe(before);
});

it("removes the record when the server no longer allows opening offline", async () => {
  await openedOffline();
  answer = async () => adult("a", 0);
  await reconnect();
  expect(record()).toBeNull();
  expect(() => checkMember()).not.toThrow();
  expect(reload).not.toHaveBeenCalled();
});

it.each([["Sign out", beginSignOut], ["Sign out everywhere", beginSignOutEverywhere]])("writes nothing back when %s is pressed during the check", async (_, press) => {
  await openedOffline();
  let give!: () => void;
  answer = () => new Promise(resolve => { give = () => resolve(adult()); });
  await reconnect();
  press();
  give();
  await vi.advanceTimersByTimeAsync(0);
  expect(record()).toBeNull();
  expect(() => checkMember()).toThrow();
  expect(reload).not.toHaveBeenCalled();
});

it("keeps no record while another tab is signing out everywhere", async () => {
  await openedOffline();
  const press = "a".repeat(32);
  window.localStorage.setItem(PENDING_KEY + press, JSON.stringify({ type: "everywhere", adult: "a", press, expires: Date.now() + 1000 }));
  await reconnect();
  expect(record()).toBeNull();
});

it("writes nothing for a page whose browser has changed adult", async () => {
  await openedOffline();
  window.localStorage.setItem(OWNER_KEY, "b");
  window.localStorage.removeItem(OFFLINE_KEY);
  await reconnect();
  expect(record()).toBeNull();
  expect(() => checkMember()).toThrow();
});

it("asks again as soon as the phone reconnects after an unanswered check, so a sign-out made meanwhile closes the page (Astra roll-96 Q05 J01-3)", async () => {
  answer = async () => adult();
  phone.onLine = true;
  const account = await openBrowser(check, choose);
  if (!account || account === "expired") throw new Error("not opened");
  stop = watchSession(account, check, reload);
  // Offline, the adult comes back to the page: no answer, and the page stays.
  phone.onLine = false;
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(0);
  expect(reload).not.toHaveBeenCalled();
  // Signed out everywhere from another device meanwhile; the phone reconnects well before this sign-in's hour is up.
  answer = async () => null;
  await reconnect();
  expect(reload).toHaveBeenCalled();
});

it("asks again once a check that was under way when the phone reconnected ends without an answer (Astra roll-109 Q02 J01-1)", async () => {
  answer = async () => adult();
  phone.onLine = true;
  const account = await openBrowser(check, choose);
  if (!account || account === "expired") throw new Error("not opened");
  stop = watchSession(account, check, reload);
  // The adult comes back to the page on a weak connection: the check hangs.
  let fail: (error: unknown) => void = () => {};
  answer = () => new Promise((_, reject) => { fail = reject; });
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(0);
  // The connection comes back while that check is still on its way, then the check fails.
  window.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(0);
  answer = async () => null; // signed out everywhere meanwhile
  fail(new TypeError("Load failed"));
  await vi.advanceTimersByTimeAsync(0);
  expect(reload).toHaveBeenCalled();
});
