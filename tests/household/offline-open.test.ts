// A4: in the store app with no connection, the same adult's plan reopens only after the device lock (A3) has been
// passed, until the window from the last online check ends, and never on a clock wound back past the check.
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { beginSignOut, beginSignOutEverywhere, checkMember, openBrowser, LEAVING_KEY, OFFLINE_KEY, outstanding, OWNER_KEY, PENDING_KEY, pressRefused, verifyAccount } from "../../lib/household/browser-privacy";
import { OFFLINE_KEPT_WINDOW_MS } from "../../lib/household/offline-window";
import { updateMember } from "../../lib/member/browser";
import { MEMBER_KEY } from "../../lib/member/state";

const APP = "Mozilla/5.0 Mobile KeepWiseApp/1 (android)";
const schema = { lessonKeys: ["one"], practice: [], tools: [], phoneStepKeys: [], sliceReaders: {} };
// As browserSession answers: the sign-in's expiry, whether the library is open, and the offline window the server measured.
const adult = (owner: string, expires = Date.now() + 60_000, member = true, offline = expires - Date.now()) =>
  ({ owner, backup: btoa(owner.repeat(32)), expires, member, offline });
const choose = vi.fn(async () => "attach" as const);
const offline = vi.fn(async () => { throw new TypeError("Load failed"); });

const lock = vi.fn(async () => ({ unlocked: true as unknown }));
function browser() {
  const storage = () => { const map = new Map<string, string>(); return {
    get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => map.set(key, value),
    removeItem: (key: string) => map.delete(key),
  }; };
  return { dispatchEvent: () => true, Capacitor: { Plugins: { StoreRules: { householdUnlocked: lock } } }, localStorage: storage(), sessionStorage: storage() };
}
const phone = (userAgent: string, onLine = true) => vi.stubGlobal("navigator", { userAgent, onLine });

beforeEach(() => {
  lock.mockReset();
  lock.mockResolvedValue({ unlocked: true });
  vi.stubGlobal("window", browser());
  vi.stubGlobal("indexedDB", new IDBFactory());
  phone(APP);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("reopens the same adult's plan offline in the app, without the download key", async () => {
  await openBrowser(async () => adult("a"), choose);
  await updateMember(schema, member => ({ ...member, lessons: { one: "2026-12-20" } }));
  const pass = JSON.parse(window.localStorage.getItem(OFFLINE_KEY)!);
  expect(Object.keys(pass).sort()).toEqual(["expires", "issued", "owner", "seen"]);
  expect(pass.owner).toBe("a");

  phone(APP, false);
  const account = await openBrowser(offline, choose);
  expect(account).toMatchObject({ owner: "a", backup: "" });
  expect(window.localStorage.getItem(MEMBER_KEY)).toContain("2026-12-20");
  expect(() => checkMember()).not.toThrow();
  await updateMember(schema, member => ({ ...member, lessons: { one: "2026-12-21" } }));
  expect(window.localStorage.getItem(MEMBER_KEY)).toContain("2026-12-21");
  await expect(verifyAccount()).rejects.toThrow(); // Backups need the server.
  expect(choose).not.toHaveBeenCalled();
  expect(lock).toHaveBeenCalledTimes(1);
});

it("treats a failed request as offline even when the phone still reports a connection", async () => {
  await openBrowser(async () => adult("a"), choose);
  expect(await openBrowser(offline, choose)).toMatchObject({ owner: "a" });
  // A server that answers with an error is not a lost connection.
  await expect(openBrowser(async () => { throw new Error("Account check unavailable"); }, choose)).rejects.toThrow();
});

it.each([
  ["without the native lock call (A3 not in this build)", async () => { delete (window as { Capacitor?: unknown }).Capacitor; }],
  ["when the lock was not passed", async () => { lock.mockResolvedValue({ unlocked: false }); }],
  ["when the lock answers anything but true", async () => { lock.mockResolvedValue({ unlocked: "true" }); }],
  ["when the lock is unavailable", async () => { lock.mockRejectedValue(new Error("Authentication unavailable")); }],
  ["when the clock reads earlier than the check", async () => {
    const pass = JSON.parse(window.localStorage.getItem(OFFLINE_KEY)!);
    window.localStorage.setItem(OFFLINE_KEY, JSON.stringify({ ...pass, issued: Date.now() + 60_000 }));
  }],
  ["when the clock reads earlier than the latest time seen", async () => {
    const pass = JSON.parse(window.localStorage.getItem(OFFLINE_KEY)!);
    window.localStorage.setItem(OFFLINE_KEY, JSON.stringify({ ...pass, seen: Date.now() + 1_000 }));
  }],
  ["with an older record that has no check time", async () => {
    window.localStorage.setItem(OFFLINE_KEY, JSON.stringify({ owner: "a", expires: Date.now() + 60_000 }));
  }],
  ["on the website", async () => { phone("Mobile Safari", false); }],
  ["after the sign-in expired", async () => {
    window.localStorage.setItem(OFFLINE_KEY, JSON.stringify({ owner: "a", expires: Date.now() - 1 }));
  }],
  ["after sign-out started", async () => { beginSignOut(); }],
  ["after Sign out everywhere was pressed", async () => { beginSignOutEverywhere(); }],
  ["after a check that crossed Sign out everywhere", async () => {
    // Pressed in another tab while this one was checking.
    await expect(openBrowser(async () => { beginSignOutEverywhere(); return adult("a"); }, choose)).rejects.toThrow();
  }],
  ["after a signed-out check", async () => { await openBrowser(async () => null, choose, true); }],
  ["after the server says the sign-in expired or was revoked", async () => {
    expect(await openBrowser(async () => null, choose)).toBe("expired");
    expect(window.localStorage.getItem(OWNER_KEY)).toBe("a"); // The adult's own work is kept for signing in again.
  }],
  ["after a check that finds the membership over", async () => { await openBrowser(async () => adult("a", Date.now() + 60_000, false), choose); }],
  ["with a record that claims longer than the offline window", async () => {
    const pass = JSON.parse(window.localStorage.getItem(OFFLINE_KEY)!);
    window.localStorage.setItem(OFFLINE_KEY, JSON.stringify({ ...pass, expires: pass.issued + OFFLINE_KEPT_WINDOW_MS + 1 }));
  }],
  ["for another adult's record", async () => { window.localStorage.setItem(OWNER_KEY, "b"); }],
  ["with a damaged record", async () => { window.localStorage.setItem(OFFLINE_KEY, "{"); }],
  ["with no record", async () => { window.localStorage.removeItem(OFFLINE_KEY); }],
])("still blocks %s", async (_, change) => {
  await openBrowser(async () => adult("a"), choose);
  await change();
  phone(navigator.userAgent, false);
  await expect(openBrowser(offline, choose)).rejects.toThrow();
  expect(() => checkMember()).toThrow();
});

it("never writes the record on the website", async () => {
  phone("Mobile Safari");
  await openBrowser(async () => adult("a"), choose);
  expect(window.localStorage.getItem(OFFLINE_KEY)).toBeNull();
  expect(window.localStorage.getItem(OWNER_KEY)).toBe("a");
});

it("refuses a clock wound back to before an earlier offline opening, and records the latest time seen", async () => {
  const now = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  await openBrowser(async () => adult("a", now + 3_600_000), choose);
  phone(APP, false);
  clock.mockReturnValue(now + 1_800_000);
  await openBrowser(offline, choose);
  expect(JSON.parse(window.localStorage.getItem(OFFLINE_KEY)!).seen).toBe(now + 1_800_000);
  // Someone sets the clock back inside the window to buy more time.
  clock.mockReturnValue(now + 600_000);
  await expect(openBrowser(offline, choose)).rejects.toThrow();
  // Past the expiry, setting it back to before the check also fails.
  clock.mockReturnValue(now - 1);
  await expect(openBrowser(offline, choose)).rejects.toThrow();
});

it("asks for the lock only after the record checks out, so a refused record never prompts", async () => {
  await openBrowser(async () => adult("a"), choose);
  window.localStorage.setItem(OWNER_KEY, "b");
  phone(APP, false);
  await expect(openBrowser(offline, choose)).rejects.toThrow();
  expect(lock).not.toHaveBeenCalled();
});

it("never writes the record for a signed-in adult without library access", async () => {
  await openBrowser(async () => adult("a", Date.now() + 60_000, false), choose);
  expect(window.localStorage.getItem(OFFLINE_KEY)).toBeNull();
});

it("measures the window on the server's clock, so a phone clock set back before the check can't stretch it", async () => {
  const phoneNow = Date.UTC(2026, 10, 1); // The phone thinks it is weeks earlier than the server.
  vi.spyOn(Date, "now").mockReturnValue(phoneNow);
  // The server's expiry is weeks ahead of the phone's clock, but it measured 20 minutes left.
  await openBrowser(async () => adult("a", phoneNow + 50 * 86_400_000, true, 20 * 60_000), choose);
  const pass = JSON.parse(window.localStorage.getItem(OFFLINE_KEY)!);
  expect(pass.expires - pass.issued).toBe(20 * 60_000);
  // Never more than the one window, whatever the server answer says.
  await openBrowser(async () => adult("a", phoneNow + 50 * 86_400_000, true, 50 * 86_400_000), choose);
  const capped = JSON.parse(window.localStorage.getItem(OFFLINE_KEY)!);
  expect(capped.expires - capped.issued).toBe(OFFLINE_KEPT_WINDOW_MS);
  phone(APP, false);
  vi.spyOn(Date, "now").mockReturnValue(phoneNow + OFFLINE_KEPT_WINDOW_MS);
  await expect(openBrowser(offline, choose)).rejects.toThrow();
});

it("never writes the record back when sign-out starts while the lock is being asked", async () => {
  await openBrowser(async () => adult("a"), choose);
  phone(APP, false);
  lock.mockImplementation(async () => { beginSignOut(); return { unlocked: true }; });
  await expect(openBrowser(offline, choose)).rejects.toThrow();
  expect(window.localStorage.getItem(OFFLINE_KEY)).toBeNull();
});

it("removes the record when a check finds the adult signed in but without library access, even without the window", async () => {
  await openBrowser(async () => adult("a"), choose);
  expect(window.localStorage.getItem(OFFLINE_KEY)).not.toBeNull();
  const { member: _member, ...noMember } = adult("a");
  await openBrowser(async () => noMember, choose);
  expect(window.localStorage.getItem(OFFLINE_KEY)).toBeNull();
});

it("reopens on the seventh day of a kept sign-in whose hour ended long ago, and not after", async () => {
  const now = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  await openBrowser(async () => adult("a", now + 3_600_000, true, OFFLINE_KEPT_WINDOW_MS), choose);
  phone(APP, false);
  clock.mockReturnValue(now + OFFLINE_KEPT_WINDOW_MS - 1);
  // Opening offline never moves the end.
  expect(await openBrowser(offline, choose)).toMatchObject({ owner: "a", expires: now + OFFLINE_KEPT_WINDOW_MS });
  clock.mockReturnValue(now + OFFLINE_KEPT_WINDOW_MS);
  expect(() => checkMember()).toThrow(); // Also ends on a page left open.
  await expect(openBrowser(offline, choose)).rejects.toThrow();
});

it("allows offline opening again once Sign out everywhere has failed", async () => {
  await openBrowser(async () => adult("a"), choose);
  beginSignOutEverywhere();
  pressRefused(JSON.parse(window.sessionStorage.getItem(LEAVING_KEY)!).press);
  await openBrowser(async () => adult("a"), choose);
  expect(window.localStorage.getItem(OFFLINE_KEY)).not.toBeNull();
  beginSignOutEverywhere();
  const record = PENDING_KEY + outstanding()[0].press;
  window.localStorage.setItem(record, JSON.stringify({ ...JSON.parse(window.localStorage.getItem(record)!), expires: Date.now() - 1 }));
  await openBrowser(async () => adult("a"), choose);
  expect(window.localStorage.getItem(OFFLINE_KEY)).not.toBeNull();
});

it("counts the window from when the check was asked for, however long the phone slept before the page went on", async () => {
  const start = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(start);
  const DAY = 86_400_000;
  const slow = (sleep: number, expires: number) => async () => { clock.mockReturnValue(start + sleep); return adult("a", expires, true, OFFLINE_KEPT_WINDOW_MS); };
  await openBrowser(slow(30_000, start + 3_600_000), choose);
  expect(JSON.parse(window.localStorage.getItem(OFFLINE_KEY)!)).toMatchObject({ issued: start, expires: start + 7 * DAY, seen: start + 30_000 });
  // Three days asleep: the sign-in's hour is over, so the page asks again and nothing new is written.
  clock.mockReturnValue(start);
  window.localStorage.removeItem(OFFLINE_KEY);
  await expect(openBrowser(slow(3 * DAY, start + 3_600_000), choose)).rejects.toThrow();
  expect(window.localStorage.getItem(OFFLINE_KEY)).toBeNull();
});

it("uses only the answer given after the question about saved choices, and its time", async () => {
  const start = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(start);
  const later = start + 3 * 86_400_000;
  const standing = async () => { clock.mockReturnValue(later); return "attach" as const; };
  window.localStorage.setItem(MEMBER_KEY, "{}");
  const answers = [adult("a", start + 3_600_000, true, OFFLINE_KEPT_WINDOW_MS), adult("a", later + 3_600_000, true, 60_000)];
  await openBrowser(async () => answers.shift()!, standing);
  expect(JSON.parse(window.localStorage.getItem(OFFLINE_KEY)!)).toMatchObject({ issued: later, expires: later + 60_000 });
  // Membership ended while the question stood.
  clock.mockReturnValue(start);
  for (const key of [OWNER_KEY, OFFLINE_KEY]) window.localStorage.removeItem(key);
  const ended = [adult("a", start + 3_600_000), adult("a", later + 3_600_000, false, 0)];
  await openBrowser(async () => ended.shift()!, standing);
  expect(window.localStorage.getItem(OFFLINE_KEY)).toBeNull();
});

it("ends offline opening when a check before a backup finds the adult signed out or without access", async () => {
  for (const answer of [null, adult("a", Date.now() + 60_000, false), adult("b")]) {
    const answers = [adult("a"), answer];
    await openBrowser(async () => answers.shift()!, choose);
    expect(window.localStorage.getItem(OFFLINE_KEY)).not.toBeNull();
    await verifyAccount().catch(() => null);
    expect(window.localStorage.getItem(OFFLINE_KEY)).toBeNull();
  }
});
