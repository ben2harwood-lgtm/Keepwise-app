// A4: in the store app with no connection, the same adult's plan reopens only after the device lock (A3) has been
// passed, until that sign-in would have expired, and never on a clock wound back past the check.
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { beginSignOut, checkMember, openBrowser, OFFLINE_KEY, OWNER_KEY, verifyAccount } from "../../lib/household/browser-privacy";
import { OFFLINE_WINDOW_MS } from "../../lib/household/offline-window";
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
  const map = new Map<string, string>();
  return { dispatchEvent: () => true, Capacitor: { Plugins: { StoreRules: { householdUnlocked: lock } } }, localStorage: {
    get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => map.set(key, value),
    removeItem: (key: string) => map.delete(key),
  } };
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
  updateMember(schema, member => ({ ...member, lessons: { one: "2026-12-20" } }));
  const pass = JSON.parse(window.localStorage.getItem(OFFLINE_KEY)!);
  expect(Object.keys(pass).sort()).toEqual(["expires", "issued", "owner", "seen"]);
  expect(pass.owner).toBe("a");

  phone(APP, false);
  const account = await openBrowser(offline, choose);
  expect(account).toMatchObject({ owner: "a", backup: "" });
  expect(window.localStorage.getItem(MEMBER_KEY)).toContain("2026-12-20");
  expect(() => checkMember()).not.toThrow();
  updateMember(schema, member => ({ ...member, lessons: { one: "2026-12-21" } }));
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
  ["after a signed-out check", async () => { await openBrowser(async () => null, choose, true); }],
  ["after the server says the sign-in expired or was revoked", async () => {
    expect(await openBrowser(async () => null, choose)).toBe("expired");
    expect(window.localStorage.getItem(OWNER_KEY)).toBe("a"); // The adult's own work is kept for signing in again.
  }],
  ["after a check that finds the membership over", async () => { await openBrowser(async () => adult("a", Date.now() + 60_000, false), choose); }],
  ["with a record that claims longer than the offline window", async () => {
    const pass = JSON.parse(window.localStorage.getItem(OFFLINE_KEY)!);
    window.localStorage.setItem(OFFLINE_KEY, JSON.stringify({ ...pass, expires: pass.issued + OFFLINE_WINDOW_MS + 1 }));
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
  expect(capped.expires - capped.issued).toBe(OFFLINE_WINDOW_MS);
  phone(APP, false);
  vi.spyOn(Date, "now").mockReturnValue(phoneNow + OFFLINE_WINDOW_MS);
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
