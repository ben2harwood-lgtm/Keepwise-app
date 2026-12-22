/**
 * G3-SYNC browser client (lib/sync/client.ts) against the real handler, stand-in and PostgreSQL, with two
 * simulated browsers (each its own IndexedDB and localStorage). Checks the safeguarding rules from the Astra
 * review of PR 38: opening Sharing only looks, removal never uploads a private local edit first, an adult's
 * browsers all go at once, and stopping works offline and reports each part honestly. Then the Neon review:
 * removal keeps edits this browser hadn't pulled, approval changes the key first after someone left, and
 * recovery needs the printed code.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { IDBFactory } from "fake-indexeddb";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { KEYS } from "../scripts/local-stack/config.mjs";
import { handleSync, readSyncRequest } from "../lib/sync/server";
import { MARKS_SLICE, SLICE, SYNC_SLICE, addPerson, markDone, readHouseholdMap, readHouseholdMarks, readHouseholdSync, removePerson, splitHousehold, startMap, tagEveryone } from "../lib/household/state";
import type { MemberSchema, MemberSliceReader } from "../lib/member/types";

let stack: Awaited<ReturnType<typeof startStack>>;
let db: SupabaseClient;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});

class Storage {
  private data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
  removeItem(key: string) { this.data.delete(key); }
}
interface Browser { name: string; user: string; idb: IDBFactory; storage: Storage }
const calls: { browser: string; action: string; body: Record<string, unknown> }[] = [];
let current: Browser;
let offline = false;
const g = globalThis as Record<string, unknown>;
function use(browser: Browser) { current = browser; g.indexedDB = browser.idb; g.localStorage = browser.storage; }

const copyBefore = process.env.KEEPWISE_DASHBOARD_COPY;
beforeAll(async () => {
  // Sharing opens only with the notice wording approved (lib/sync/switch.ts), so these browsers have seen the list.
  process.env.KEEPWISE_DASHBOARD_COPY = "notice,sharing-details";
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "sync-client"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3995", reset: false });
  const realFetch = globalThis.fetch;
  db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false }, global: { fetch: realFetch } });
  Object.assign(g, { window: globalThis, dispatchEvent: () => true, addEventListener: () => undefined, removeEventListener: () => undefined });
  g.fetch = async (url: string, init: { body: string }) => {
    if (url !== "/api/sync") throw new Error(`unexpected fetch ${url}`);
    if (offline) throw new TypeError("Failed to fetch");
    const body = JSON.parse(init.body); calls.push({ browser: current.name, action: body.action, body });
    const request = readSyncRequest(body);
    if (!request) return Response.json({ error: "invalid_request" }, { status: 400 });
    try {
      const result = await handleSync(db, current.user, request, true);
      return Response.json(result.body, { status: result.status });
    } catch (error) {
      const e = error as { code?: string; status?: number };
      return Response.json({ error: e.code ?? "sync_unavailable" }, { status: e.status ?? 503 });
    }
  };
});
afterAll(async () => {
  if (copyBefore === undefined) delete process.env.KEEPWISE_DASHBOARD_COPY; else process.env.KEEPWISE_DASHBOARD_COPY = copyBefore;
  await stack?.stop();
});

async function adult() {
  const subject = randomUUID();
  const result = await stack.sql("insert into users (email, auth_subject) values ($1, $2) returning id", [`client-${subject}@example.test`, subject]);
  return ((Array.isArray(result) ? result : result.rows) as { id: string }[])[0].id;
}
const schema: MemberSchema = { lessonKeys: [], tools: [], practice: [], phoneStepKeys: [],
  sliceReaders: { [SLICE]: readHouseholdMap as unknown as MemberSliceReader, [MARKS_SLICE]: readHouseholdMarks as unknown as MemberSliceReader,
    [SYNC_SLICE]: readHouseholdSync as unknown as MemberSliceReader } };
const today = "2026-12-07";
// Edits in both browsers start from the same tagged people, as they do after the first download.
function sharedPlan(draft: Parameters<typeof startMap>[0]) {
  const plan = startMap(draft, today);
  return { ...plan, people: tagEveryone(plan).people };
}

describe("sync client in two browsers", () => {
  it("joins, then keeps a private edit private while looking and removing, and stops offline", async () => {
    const client = await import("../lib/sync/client");
    const member = await import("../lib/member/browser");
    const a: Browser = { name: "A", user: await adult(), idb: new IDBFactory(), storage: new Storage() };
    const b: Browser = { name: "B", user: await adult(), idb: new IDBFactory(), storage: new Storage() };
    const plan = sharedPlan({ adults: ["partner"], children: ["11-12"], older: [] });
    const save = (value: typeof plan) => member.updateMember(schema, (m) => {
      const [map, marks] = splitHousehold(value);
      return { ...m, slices: { ...(m.version === 2 ? m.slices : {}), [SLICE]: map, ...(Object.keys(marks.marks).length ? { [MARKS_SLICE]: marks } : {}) } } as typeof m;
    });

    // A starts sharing. B asks to join; A sees B's join code, approves, and B confirms the check digits.
    use(a); save(plan);
    await client.startHousehold(schema, false);
    const invite = await client.makeInvite();
    use(b);
    const joinCode = await client.joinHousehold(invite.token);
    use(a);
    const seen = await client.peekNow();
    if (seen.kind !== "synced") throw new Error(seen.kind);
    const pending = seen.members.find((m) => m.status === "pending")!;
    expect(await client.codeFor(seen.household, pending)).toBe(joinCode);
    const check = await client.approveDevice(pending);
    use(b);
    const confirm = await client.peekNow();
    expect(confirm).toEqual({ kind: "confirm", check });
    await client.confirmJoin(check);
    await client.syncNow(schema);
    expect(readHouseholdMap(JSON.parse(b.storage.getItem("member:slices:v2")!)[SLICE])?.people).toHaveLength(3);

    // B edits privately, then opens Sharing: looking sends nothing but the state request.
    save(markDone({ ...plan, marks: {} }, "recovery:p2", 1, today));
    calls.length = 0;
    const look = await client.peekNow();
    expect(look.kind).toBe("synced");
    expect(calls.map(({ action }) => action)).toEqual(["state"]);

    // A has a private edit too, then removes B as an adult. The rotated record is the shared one, not A's edit.
    use(a); save(markDone({ ...plan, marks: {} }, "codeword", 1, today));
    const before = await client.peekNow();
    if (before.kind !== "synced") throw new Error(before.kind);
    const bAdult = before.members.find((m) => !m.mine)!.adultId;
    // B asks to join from a second browser while A decides: removal takes it too.
    const invite2 = await client.makeInvite();
    const b2: Browser = { name: "B2", user: b.user, idb: new IDBFactory(), storage: new Storage() };
    use(b2); await client.joinHousehold(invite2.token);
    use(a); calls.length = 0;
    await client.removeFromHousehold({ adult: bAdult });
    expect(calls.map(({ action }) => action)).not.toContain("put");
    const after = await client.peekNow();
    if (after.kind !== "synced") throw new Error(after.kind);
    expect(after.members.map((m) => m.mine)).toEqual([true]);
    expect(after.map).toEqual(before.map);
    expect(JSON.stringify(after)).not.toContain("codeword");
    use(b); expect((await client.peekNow()).kind).toBe("removed");
    use(b2); expect((await client.peekNow()).kind).toBe("removed");

    // B stops sharing while offline: the keys go at once, the server part is reported as not done.
    use(b); offline = true;
    const stopped = await client.stopSharing(schema, false, true);
    offline = false;
    expect(stopped).toMatchObject({ local: "done", server: "failed", plan: "cleared", everywhere: false });
    use(b); expect(await client.retryLeave(stopped.device!, false)).toBe("done");
    expect(await client.loadDevice()).toBeUndefined();
  });

  it("a person id handed to someone new (partner removed, grandparent added) makes the partner's browser choose again, never 'You' (Astra, PR 76 round 7)", async () => {
    const client = await import("../lib/sync/client");
    const member = await import("../lib/member/browser");
    const a: Browser = { name: "A3", user: await adult(), idb: new IDBFactory(), storage: new Storage() };
    const b: Browser = { name: "B3", user: await adult(), idb: new IDBFactory(), storage: new Storage() };
    const plan = sharedPlan({ adults: ["partner"], children: [], older: [] });
    const save = (value: typeof plan) => member.updateMember(schema, (m) => {
      const [map, marks] = splitHousehold(value);
      return { ...m, slices: { ...(m.version === 2 ? m.slices : {}), [SLICE]: map, ...(Object.keys(marks.marks).length ? { [MARKS_SLICE]: marks } : {}) } } as typeof m;
    });
    use(a); save(plan);
    await client.startHousehold(schema, false);
    const invite = await client.makeInvite();
    use(b); await client.joinHousehold(invite.token);
    use(a);
    const seen = await client.peekNow(); if (seen.kind !== "synced") throw new Error(seen.kind);
    const check = await client.approveDevice(seen.members.find((m) => m.status === "pending")!);
    use(b); await client.confirmJoin(check); await client.syncNow(schema);
    await client.setViewer("p2");
    expect(await client.loadDevice()).toMatchObject({ viewer: "p2", viewerChosen: true, viewerAs: "adult:partner" });

    // A removes the partner and adds a grandparent before B syncs: the grandparent gets p2.
    use(a);
    const changed = addPerson(removePerson(plan, "p2"), "older", today, "grandparent");
    expect(changed.people.find((p) => p.id === "p2")).toMatchObject({ role: "older", relation: "grandparent" });
    save(changed); await client.syncNow(schema);

    use(b);
    const synced = await client.syncNow(schema);
    expect(synced).toMatchObject({ kind: "synced", viewer: null, viewerChosen: false });
    expect(await client.loadDevice()).toMatchObject({ viewer: null, viewerChosen: false });

    // Choosing again records the new person; an unchanged map keeps the choice.
    await client.setViewer("p2");
    expect(await client.syncNow(schema)).toMatchObject({ viewer: "p2", viewerChosen: true });
  });

  it("keeps unseen edits after a removal, changes the key before approving after someone left, and needs the printed code to recover", async () => {
    const client = await import("../lib/sync/client");
    const member = await import("../lib/member/browser");
    const mk = async (name: string, user?: string): Promise<Browser> => ({ name, user: user ?? await adult(), idb: new IDBFactory(), storage: new Storage() });
    const c = await mk("C"); const d = await mk("D"); const e = await mk("E");
    const plan = sharedPlan({ adults: ["partner"], children: ["11-12"], older: [] });
    const save = (value: typeof plan) => member.updateMember(schema, (m) => {
      const [map, marks] = splitHousehold(value);
      return { ...m, slices: { ...(m.version === 2 ? m.slices : {}), [SLICE]: map, ...(Object.keys(marks.marks).length ? { [MARKS_SLICE]: marks } : {}) } } as typeof m;
    });
    const marksOf = (browser: Browser) => Object.keys(readHouseholdMarks(JSON.parse(browser.storage.getItem("member:slices:v2")!)[MARKS_SLICE] ?? { version: 1, marks: {} })?.marks ?? {});
    const add = async (joiner: Browser) => {
      use(c); const invite = await client.makeInvite();
      use(joiner); await client.joinHousehold(invite.token);
      use(c); const seen = await client.peekNow(); if (seen.kind !== "synced") throw new Error(seen.kind);
      calls.length = 0;
      const check = await client.approveDevice(seen.members.find((m) => m.status === "pending")!);
      const approving = calls.map(({ action }) => action);
      use(joiner); await client.confirmJoin(check); await client.syncNow(schema);
      return approving;
    };

    use(c); save(plan);
    const { recoveryCode } = await client.startHousehold(schema, true);
    expect(recoveryCode).toMatch(/^[A-Z2-9]{5}(-[A-Z2-9]{1,5}){5}$/);
    await add(d); await add(e);

    // D changes the plan and sends it. C hasn't pulled it, then removes E: C's next sync keeps D's change.
    use(d); save(markDone({ ...plan, marks: {} }, "codeword", 1, today)); await client.syncNow(schema);
    expect(marksOf(d)).toContain("codeword");
    use(e); const eMe = await client.loadDevice();
    use(c); await client.removeFromHousehold({ devices: [eMe!.device] });
    await client.syncNow(schema);
    expect(marksOf(c)).toContain("codeword");

    // D leaves. Approving a new browser changes the key first, so the newcomer never gets a key D still has.
    use(d); await client.stopSharing(schema, true, false);
    const f = await mk("F");
    const approving = await add(f);
    expect(approving.indexOf("rotate")).toBeGreaterThan(-1);
    expect(approving.indexOf("rotate")).toBeLessThan(approving.indexOf("approve"));
    use(f); expect((await client.peekNow()).kind).toBe("synced");

    // A key change ends the printed code (it opens one key only), so start a fresh household to check recovery.
    const g2 = await mk("G"); use(g2); save(plan);
    const fresh = await client.startHousehold(schema, true);
    const g3 = await mk("G3", g2.user); use(g3);
    calls.length = 0;
    await expect(client.restoreWithCode("AAAAA-AAAAA-AAAAA-AAAAA-AAAAA-A")).rejects.toThrow("wrong_code");
    expect(calls.map(({ action }) => action)).toEqual(["recovery"]);
    await client.restoreWithCode(fresh.recoveryCode!);
    const restored = await client.peekNow();
    if (restored.kind !== "synced") throw new Error(restored.kind);
    expect(restored.members.filter((m) => m.status === "active")).toHaveLength(2);
  });
});
