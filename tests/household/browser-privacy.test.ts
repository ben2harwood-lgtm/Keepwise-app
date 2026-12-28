import { createRequire } from "node:module";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answersPress, beginLeaving, beginSignOut, beginSignOutEverywhere, CHECK_MS, inTime, LEAVING_KEY, openBrowser, outstanding, OWNER_KEY, PENDING_KEY, pressRefused } from "../../lib/household/browser-privacy";
import { openBackup, sealBackup } from "../../lib/household/backup";
import { downloadBackup, readBackup, restoreBackup, updateMember } from "../../lib/member/browser";
import { emptyBackup, MEMBER_KEY, MEMBER_SLICES_KEY } from "../../lib/member/state";
import * as sync from "../../lib/sync/client";
import { sliceReaders } from "../../features/_shell/generated-state";
import { startMap, setFamilyTime, splitHousehold } from "../../lib/household/state";
import { readAnswers, setAnswers } from "../../lib/first-phone/browser";
import type { FirstPhoneChoices } from "../../lib/first-phone/choices";
import { browserSession } from "../../lib/household/browser-session";
/** The server sends this tab to an address that repeats its press but says no. */
const refuse = (unsure = false) => pressRefused(JSON.parse(window.sessionStorage.getItem(LEAVING_KEY)!).press, unsure);

const session = vi.hoisted(() => vi.fn());
vi.mock("../../lib/auth/session", () => ({ getAdultSession: session }));
vi.mock("next/headers", () => ({ cookies: async () => ({ has: () => true, get: () => undefined, getAll: () => [{ name: "kw_adult_current", value: "0".repeat(20) }, ...[["session", "made-up"], ["renew", `${"a".repeat(32)}.made-up`], ["kept", "a".repeat(32)]]
  .map(([part, value]) => ({ name: `kw_adult_${part}-${"0".repeat(36)}`, value }))] }) }));

const schema = { lessonKeys: ["one"], practice: [], tools: [], phoneStepKeys: [], sliceReaders: {} };
const adult = (owner: string) => ({ owner, backup: btoa(owner.repeat(32)), expires: Date.now() + 60_000 });
const choose = vi.fn(async () => "attach" as const);
const signIn = (id: string) => openBrowser(async () => adult(id), choose);
const signOut = () => { beginSignOut(); return openBrowser(async () => null, choose, true); };
const keys = [MEMBER_KEY, MEMBER_SLICES_KEY, "member:other", "first-phone:choices:v1", "keepwise:first-phone:v1", "keepwise:course:v1"];
// Waits its turn where there are Web Locks (every current browser, and Node 24 on CI), and is done at once where there are none.
async function saveLesson() {
  await updateMember(schema, (member) => ({ ...member, lessons: { one: "2026-12-13" } }));
}

// CI uses the same in-memory storage contract as the member tests. Run the same assertions
// against a DOM with KEEPWISE_JSDOM=1 when jsdom is installed.
function browser() {
  if (process.env.KEEPWISE_JSDOM) {
    const { JSDOM } = createRequire(import.meta.url)("jsdom");
    return new JSDOM("", { url: "https://fictional-household.test" }).window;
  }
  const storage = () => {
    const map = new Map<string, string>();
    return {
      get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null,
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => map.set(key, value),
      removeItem: (key: string) => map.delete(key),
    };
  };
  return { dispatchEvent: () => true, localStorage: storage(), sessionStorage: storage() };
}

beforeEach(() => {
  vi.stubGlobal("window", browser());
  if (window.Event) vi.stubGlobal("Event", window.Event);
  vi.stubGlobal("indexedDB", new IDBFactory());
  choose.mockClear();
});
afterEach(() => {
  window.close?.();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("shared browser", () => {
  it("uses only the verified adult id and keeps the download key out of storage", async () => {
    const login = (id: string, email: string) => {
      session.mockResolvedValue({ status: "authenticated", user: { id, email }, expiresAt: Date.now() / 1000 + 60 });
      return browserSession();
    };
    const a = await login("adult-a", "one@example.test");
    expect(a?.owner).toBeTruthy();
    expect(a?.owner).not.toBe(a?.backup);
    expect(JSON.stringify(a)).not.toMatch(/adult-a|example.test/);
    expect((await login("adult-a", "two@example.test"))?.owner).toEqual(a?.owner);
    await openBrowser(browserSession, choose);
    expect(window.localStorage.getItem(OWNER_KEY)).toBe(a?.owner);
    expect(window.localStorage.length).toBe(1);
    const b = await login("adult-b", "two@example.test");
    expect(b?.owner).not.toBe(a?.owner);
    expect(b?.backup).not.toBe(a?.backup);
    session.mockResolvedValue({ status: "unavailable" });
    await expect(browserSession()).rejects.toThrow();
  });

  it.each(["sign out", "switch"])("clears just the private records on %s and cannot revive them", async (action) => {
    await signIn("a");
    const storage = window.localStorage;
    for (const key of keys) storage.setItem(key, "adult-a");
    storage.setItem("other", "keep");
    await signIn("a");
    expect(storage.getItem(MEMBER_KEY)).toBe("adult-a");
    if (action === "sign out") {
      await signOut();
      expect(() => readBackup(schema)).toThrow();
      expect(() => restoreBackup(emptyBackup(schema), schema)).toThrow();
    }
    await signIn("b");
    for (const key of keys) expect(storage.getItem(key)).toBeNull();
    expect(storage.getItem("other")).toBe("keep");
    expect(choose).not.toHaveBeenCalled();
    await signIn("a");
    expect(readBackup(schema)).toEqual(emptyBackup(schema));
  });

  it("locks other tabs immediately, and clears nothing for a sign-out whose answer never came (Q12 J01-6)", async () => {
    await signIn("a");
    await saveLesson();
    beginSignOut();
    expect(() => readBackup(schema)).toThrow();
    expect(window.localStorage.getItem(MEMBER_KEY)).not.toBeNull();
    expect(await openBrowser(async () => null, choose)).toBe("expired");
    expect(window.localStorage.getItem(MEMBER_KEY)).not.toBeNull();
    // The server's yes to this very press.
    expect(await openBrowser(async () => null, choose, true)).toBeNull();
    expect(window.localStorage.getItem(MEMBER_KEY)).toBeNull();
  });

  it("discards an old account check that finishes after the next tab takes ownership", async () => {
    let finish!: (account: ReturnType<typeof adult>) => void;
    const stale = openBrowser(() => new Promise((resolve) => { finish = resolve; }), choose);
    await signIn("b");
    await saveLesson();
    finish(adult("a"));
    await expect(stale).rejects.toThrow();
    expect(readBackup(schema).member.lessons.one).toBe("2026-12-13");
  });

  it("holds on expiry or unavailable identity and only reopens for the same account", async () => {
    await signIn("a");
    await saveLesson();
    const saved = readBackup(schema);
    expect(await openBrowser(async () => null, choose)).toBe("expired");
    expect(() => readBackup(schema)).toThrow();
    await expect(openBrowser(async () => { throw new Error("offline"); }, choose)).rejects.toThrow();
    expect(() => readBackup(schema)).toThrow();
    await signIn("a");
    expect(readBackup(schema)).toEqual(saved);
  });

  it("asks without exposing anonymous data, and honours both choices", async () => {
    window.localStorage.setItem("keepwise:course:v1", "existing");
    await openBrowser(async () => adult("a"), async () => {
      expect(() => readBackup(schema)).toThrow();
      expect(window.localStorage.getItem(OWNER_KEY)).toBeNull();
      return "attach";
    });
    expect(window.localStorage.getItem("keepwise:course:v1")).toBe("existing");
    await signOut();
    window.localStorage.setItem(MEMBER_KEY, "existing");
    await openBrowser(async () => adult("b"), async () => "discard");
    expect(window.localStorage.getItem(MEMBER_KEY)).toBeNull();
  });

  it("forgets answers held only in this tab when the adult changes or discards", async () => {
    const answers = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] } as FirstPhoneChoices;
    await signIn("a");
    setAnswers(answers);
    expect(readAnswers()).not.toBeNull();
    await signIn("b");
    expect(readAnswers()).toBeNull();
    setAnswers(answers);
    await signOut();
    expect(readAnswers()).toBeNull();
  });

  it("does not attach to an account that changed during the prompt", async () => {
    window.localStorage.setItem(MEMBER_KEY, "existing");
    let id = "a";
    await expect(openBrowser(async () => adult(id), async () => { id = "b"; return "attach"; })).rejects.toThrow();
    expect(window.localStorage.getItem(OWNER_KEY)).toBeNull();
    expect(() => readBackup(schema)).toThrow();
  });

  it("keeps inaccessible records through unknown sharing and retries before another account can read", async () => {
    await signIn("a");
    await saveLesson();
    const before = window.localStorage.getItem(MEMBER_KEY);
    vi.spyOn(sync, "markClearedHere").mockResolvedValueOnce("unknown");
    await expect(signIn("b")).rejects.toThrow();
    expect(window.localStorage.getItem(MEMBER_KEY)).toBe(before);
    expect(() => readBackup(schema)).toThrow();
    await signIn("b");
    expect(choose).not.toHaveBeenCalled();
    expect(readBackup(schema)).toEqual(emptyBackup(schema));
  });

  it("marks before clearing a shared plan and removes the retained device copy", async () => {
    await signIn("a");
    await saveLesson();
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("keepwise-sync", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("device");
      open.onsuccess = () => {
        const tx = open.result.transaction("device", "readwrite");
        tx.objectStore("device").put({ device: "d", base: { map: {} } }, "me");
        tx.oncomplete = () => { open.result.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    });
    const forget = sync.forgetDevice;
    vi.spyOn(sync, "forgetDevice").mockImplementation(async () => {
      expect((await sync.loadDevice())?.cleared).toBe(true);
      expect(window.localStorage.getItem(MEMBER_KEY)).not.toBeNull();
      await forget();
    });
    await signOut();
    expect(sync.forgetDevice).toHaveBeenCalledOnce();
    expect(await indexedDB.databases()).toEqual([]);
    expect(window.localStorage.getItem(MEMBER_KEY)).toBeNull();
  });

  it("rejects retained downloads, stale previews and unbound files for another adult", async () => {
    await signIn("a");
    await saveLesson();
    const saved = readBackup(schema);
    const file = await sealBackup(saved);
    expect(file).not.toContain("2026-12-13");
    const preview = await openBackup(file, schema);
    expect(preview).toEqual(saved);
    restoreBackup(emptyBackup(schema), schema);
    restoreBackup(preview!, schema);
    expect(readBackup(schema)).toEqual(saved);
    await signIn("b");
    expect(await openBackup(file, schema)).toBeNull();
    expect(await openBackup(JSON.stringify(saved), schema)).toBeNull();
    expect(() => downloadBackup(saved, schema)).toThrow();
    expect(() => restoreBackup(preview!, schema)).toThrow();
    expect(readBackup(schema)).toEqual(emptyBackup(schema));
  });

  it("never hands over a household file once its choices were cleared or changed in another tab (roll-20 Q03 J01-7)", async () => {
    await signIn("a");
    const link = { click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal("document", { createElement: () => link, body: { append: vi.fn() } });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    await saveLesson();
    const cleared = downloadBackup(readBackup(schema), schema);
    window.localStorage.removeItem(MEMBER_KEY);
    expect(await cleared).toBe("failed");
    expect(link.click).not.toHaveBeenCalled();
    await saveLesson();
    expect(await downloadBackup(readBackup(schema), schema)).toBe("started");
    expect(link.click).toHaveBeenCalledOnce();
  });

  it("refuses stale tabs and a session change during export", async () => {
    let id = "a";
    await openBrowser(async () => adult(id), choose);
    await saveLesson();
    id = "b";
    await expect(downloadBackup(readBackup(schema), schema)).rejects.toThrow();
    window.localStorage.setItem(OWNER_KEY, "b");
    expect(() => readBackup(schema)).toThrow();
    await expect(saveLesson()).rejects.toThrow();
  });
});

it("excludes legacy helper lists and personal routines from both backup formats without rewriting local choices", async () => {
  await signIn("a");
  const day = "2026-12-11";
  const family = setFamilyTime(startMap({ adults: [], children:["11-12"], older:[] }, day), "weekend", "21:00");
  const [map] = splitHousehold(family);
  Object.assign(map.people[1], {trusted:["teacher"], routine:{weekend:"22:00"}});
  const stored = JSON.stringify({"household-map":map});
  window.localStorage.setItem(MEMBER_SLICES_KEY, stored);
  const full = {...schema, sliceReaders};
  const plain = readBackup(full);
  expect(JSON.stringify(plain)).not.toMatch(/trusted|teacher|routine|22:00/);
  expect(JSON.stringify(plain)).toContain("21:00");
  expect(await openBackup(await sealBackup(plain),full)).toEqual(plain);
  expect(window.localStorage.getItem(MEMBER_SLICES_KEY)).toBe(stored);
  await signIn("b");
  expect(readBackup(full)).toEqual(emptyBackup(full));
});

describe("sign out everywhere", () => {
  const visit = (id: string | null) => openBrowser(async () => id ? adult(id) : null, choose);
  const press = async () => { await signIn("a"); await saveLesson(); beginSignOutEverywhere(); };
  it("locks the page at once, and clears this browser only once the server has confirmed this press (A06 J01-4)", async () => {
    await press();
    await expect(saveLesson()).rejects.toThrow();
    // The answer never arrived: hidden, but kept.
    expect(await visit(null)).toBe("expired");
    expect(window.localStorage.getItem(MEMBER_KEY)).not.toBeNull();
    const mine = JSON.parse(window.sessionStorage.getItem(LEAVING_KEY)!).press as string;
    expect([null, "", "f".repeat(32), mine].map(press => answersPress("everywhere", press, "a"))).toEqual([false, false, false, true]);
    expect(await openBrowser(async () => null, choose, true)).toBeNull();
    for (const key of [MEMBER_KEY, OWNER_KEY]) expect(window.localStorage.getItem(key)).toBeNull();
    expect(outstanding()).toEqual([]);
    expect(answersPress("everywhere", mine, "a")).toBe(false);
  });
  it("forgets the press when the server says it failed, so an old address can't clear anything (A05 J03-6)", async () => {
    await press();
    refuse();
    expect(await visit(null)).toBe("expired");
    expect(await openBrowser(async () => null, choose, true)).toBe("expired");
    expect(window.localStorage.getItem(MEMBER_KEY)).not.toBeNull();
  });
  it("keeps plans while still signed in, and forgets the press once it must have failed", async () => {
    await press();
    // Until then a new tab waits: one-operation.test.ts.
    const record = PENDING_KEY + outstanding()[0].press;
    window.localStorage.setItem(record, JSON.stringify({ ...JSON.parse(window.localStorage.getItem(record)!), expires: Date.now() - 1 }));
    await visit("a");
    expect(outstanding()).toEqual([]);
    // Weeks later the hour simply ran out. That is not a sign-out.
    expect(await visit(null)).toBe("expired");
    expect(window.localStorage.getItem(MEMBER_KEY)).not.toBeNull();
  });
  it("keeps plans when the server said it failed", async () => {
    await press();
    refuse();
    expect(await visit(null)).toBe("expired");
    expect(window.localStorage.getItem(MEMBER_KEY)).not.toBeNull();
  });
  it.each(["absent", "expired"])("does not take a provider fault (%s, renewal waiting) for a sign-out", async status => {
    session.mockResolvedValue({ status, user: null });
    await expect(browserSession()).rejects.toThrow();
  });
});

it("clears this browser when an account is deleted here, but not when a scheduled deletion ran without it", async () => {
  const saved = () => window.localStorage.getItem(MEMBER_KEY);
  await signIn("a"); await saveLesson();
  // The account has gone, but nobody was in this browser: it only looks like an ended session.
  expect(await openBrowser(async () => null, choose)).toBe("expired");
  expect(saved()).not.toBeNull();
  // An old "deleted" address on its own, long after another sign-in, is not a deletion either.
  expect(await openBrowser(async () => null, choose, true)).toBe("expired");
  expect(saved()).not.toBeNull();
  // Pressed here, and the server sent this browser to /account/delete?state=done. A lost first answer changes nothing.
  beginLeaving();
  expect(await openBrowser(async () => null, choose)).toBe("expired");
  expect(saved()).not.toBeNull();
  expect(await openBrowser(async () => null, choose, true)).toBeNull();
  expect(saved()).toBeNull();
  expect(window.sessionStorage.getItem(LEAVING_KEY)).toBeNull();
});
it("forgets a deletion the server refused, and never clears another adult's plan for it", async () => {
  await signIn("a"); await saveLesson();
  beginLeaving();
  refuse(true);
  await signIn("a"); // Refused: still signed in.
  expect(window.sessionStorage.getItem(LEAVING_KEY)).toBeNull();
  expect(await openBrowser(async () => null, choose, true)).toBe("expired");
  window.sessionStorage.setItem(LEAVING_KEY, JSON.stringify({ type: "delete", adult: "b", press: "press", expires: Date.now() + 60_000 }));
  expect(await openBrowser(async () => null, choose, true)).toBe("expired");
  expect(window.localStorage.getItem(MEMBER_KEY)).not.toBeNull();
});
it("treats a check that never answers as no connection, so the page can offer to try again", async () => {
  vi.useFakeTimers();
  try {
    const waiting = expect(inTime(() => new Promise(() => {}))()).rejects.toBeInstanceOf(TypeError);
    await vi.advanceTimersByTimeAsync(CHECK_MS);
    await waiting;
    await expect(inTime(async () => null)()).resolves.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  } finally { vi.useRealTimers(); }
});
