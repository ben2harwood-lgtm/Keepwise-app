// A4: in the store app with no connection, the same adult's plan reopens until that sign-in would have expired.
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { beginSignOut, checkMember, openBrowser, OFFLINE_KEY, OWNER_KEY, verifyAccount } from "../../lib/household/browser-privacy";
import { updateMember } from "../../lib/member/browser";
import { MEMBER_KEY } from "../../lib/member/state";

const APP = "Mozilla/5.0 Mobile KeepWiseApp/1 (android)";
const schema = { lessonKeys: ["one"], practice: [], tools: [], phoneStepKeys: [], sliceReaders: {} };
const adult = (owner: string, expires = Date.now() + 60_000) => ({ owner, backup: btoa(owner.repeat(32)), expires });
const choose = vi.fn(async () => "attach" as const);
const offline = vi.fn(async () => { throw new TypeError("Load failed"); });

function browser() {
  const map = new Map<string, string>();
  return { dispatchEvent: () => true, localStorage: {
    get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => map.set(key, value),
    removeItem: (key: string) => map.delete(key),
  } };
}
const phone = (userAgent: string, onLine = true) => vi.stubGlobal("navigator", { userAgent, onLine });

beforeEach(() => {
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
  expect(Object.keys(pass).sort()).toEqual(["expires", "owner"]);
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
});

it("treats a failed request as offline even when the phone still reports a connection", async () => {
  await openBrowser(async () => adult("a"), choose);
  expect(await openBrowser(offline, choose)).toMatchObject({ owner: "a" });
  // A server that answers with an error is not a lost connection.
  await expect(openBrowser(async () => { throw new Error("Account check unavailable"); }, choose)).rejects.toThrow();
});

it.each([
  ["on the website", async () => { phone("Mobile Safari", false); }],
  ["after the sign-in expired", async () => {
    window.localStorage.setItem(OFFLINE_KEY, JSON.stringify({ owner: "a", expires: Date.now() - 1 }));
  }],
  ["after sign-out started", async () => { beginSignOut(); }],
  ["after a signed-out check", async () => { await openBrowser(async () => null, choose, true); }],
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
