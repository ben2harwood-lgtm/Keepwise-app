/** Our server's side of Apple subscriptions. A made-up authority signs everything, and nothing leaves this machine. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateKeyPairSync, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { madeUpApple } from "./helpers/apple-chain";
import { APPLE_ROOT, readSigned } from "../lib/billing/apple/signed";
import { APPLE_BUNDLE, appleStore, currentSubscription, readNotice, readPayment, type AppleStore } from "../lib/billing/apple/store";
import { accountMark } from "../lib/billing/apple/account-mark";
import { recordFromApp, recordNotice, recordSubscription } from "../lib/billing/apple/record";
import { catchUp } from "../lib/billing/apple/catch-up";
import { RequestBudget } from "../lib/notices/request-budget";
import { serve } from "../middleware";
import { dueJobs } from "../workers/timer/worker.mjs";

const apple = madeUpApple();
const DAY = 86_400_000; const NOW = Date.now();
const p8 = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ type: "pkcs8", format: "pem" }) as string;
const store: AppleStore = { world: "Production", keyId: "ABCDEFGHIJ", issuer: randomUUID(), key: p8, appId: 42, root: apple.root };
const adult = { id: randomUUID(), email: "adult@example.test" }; const ATTEMPT = randomUUID();
const ORIGINAL = "2000000111";
const paid = (more: object = {}) => ({ bundleId: APPLE_BUNDLE, productId: "uk.keepwise.family.monthly", type: "Auto-Renewable Subscription", inAppOwnershipType: "PURCHASED",
  environment: "Production", transactionId: "2000000222", originalTransactionId: ORIGINAL, appAccountToken: adult.id, purchaseDate: NOW - DAY, expiresDate: NOW + 29 * DAY,
  signedDate: NOW, price: 11000, currency: "GBP", ...more });
const renewal = (more: object = {}) => ({ originalTransactionId: ORIGINAL, environment: "Production", autoRenewStatus: 1, signedDate: NOW, ...more });
const standing = (status = 1, payment: object = {}, renews: object = {}, more: object = {}) => ({ bundleId: APPLE_BUNDLE, appAppleId: 42, environment: "Production",
  data: [{ lastTransactions: [{ originalTransactionId: ORIGINAL, status, signedTransactionInfo: apple.signed(paid(payment)), signedRenewalInfo: apple.signed(renewal(renews)) }] }], ...more });
const notice = (more: object = {}, data: object = {}) => apple.signed({ notificationType: "DID_RENEW", notificationUUID: randomUUID(), version: "2.0", signedDate: NOW,
  data: { bundleId: APPLE_BUNDLE, appAppleId: 42, environment: "Production", signedTransactionInfo: apple.signed(paid()), ...data }, ...more });
const says = (body: object | null, status = 200) => vi.fn(async (..._args: Parameters<typeof fetch>) => body === null ? new Response(null, { status }) : Response.json(body, { status }));
/** The database, answering each function as told. */
const database = (answers: Record<string, unknown> = {}) => {
  const rpc = vi.fn(async (name: string, _args?: Record<string, unknown>) => ({ data: answers[name] ?? null, error: null }));
  const from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: answers.users ?? null, error: null }) }) }) }));
  return { rpc, from, client: { rpc, from } as never };
};
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.doUnmock("../lib/auth/session"); vi.doUnmock("../lib/db"); vi.resetModules(); });

describe("reading what Apple signed", () => {
  const read = (signed: unknown, root = apple.root) => readSigned(signed, { root });
  it("believes a payload only from the authority it expects", async () => {
    expect(await read(apple.signed({ signedDate: NOW, hello: 1 }))).toMatchObject({ hello: 1 });
    await expect(readSigned(apple.signed({ signedDate: NOW }))).rejects.toThrow("root");
    expect(APPLE_ROOT).toMatch(/^63343abf[0-9a-f]{56}$/);
  });
  it("refuses a changed payload, another key, another algorithm, a short chain and nonsense", async () => {
    const good = apple.signed({ signedDate: NOW, plan: "month" }); const [head, , signature] = good.split(".");
    await expect(read(`${head}.${Buffer.from(JSON.stringify({ signedDate: NOW, plan: "year" })).toString("base64url")}.${signature}`)).rejects.toThrow("signature");
    await expect(read(apple.signed({ signedDate: NOW }, {}, p8))).rejects.toThrow("signature");
    await expect(read(apple.signed({ signedDate: NOW }, { alg: "none" }))).rejects.toThrow("header");
    await expect(read(apple.signed({ signedDate: NOW }, { x5c: apple.x5c.slice(0, 2) }))).rejects.toThrow("header");
    const other = madeUpApple();
    await expect(read(other.signed({ signedDate: NOW }, { x5c: [...other.x5c.slice(0, 2), apple.x5c[2]] }))).rejects.toThrow("chain");
    await expect(read(other.signed({ signedDate: NOW }, { x5c: [other.x5c[0], ...apple.x5c.slice(1)] }))).rejects.toThrow("chain");
    for (const bad of [undefined, 7, "", "a.b", "a.b.c", "x".repeat(40_000)]) await expect(read(bad)).rejects.toThrow("apple_not_signed");
  });
  it("refuses a certificate made for something else, even one whose name holds the right number, and one out of date", async () => {
    const wrong = madeUpApple({ leafPurpose: "1.2.840.113635.100.6.1.2", signerName: "1.2.840.113635.100.6.11.1" });
    await expect(read(wrong.signed({ signedDate: NOW }), wrong.root)).rejects.toThrow("purpose");
    const issuer = madeUpApple({ issuerPurpose: "1.2.840.113635.100.6.2.9" });
    await expect(read(issuer.signed({ signedDate: NOW }), issuer.root)).rejects.toThrow("purpose");
    await expect(read(apple.signed({ signedDate: NOW - 60 * DAY }))).rejects.toThrow("certificate dates");
    await expect(read(apple.signed({ signedDate: NOW + DAY }))).rejects.toThrow("date");
    await expect(read(apple.signed({}))).rejects.toThrow("date");
  });
});

describe("only our own subscriptions", () => {
  it("reads the plan, the dates and the account", async () => {
    expect(await readPayment(store, apple.signed(paid({ appAccountToken: adult.id.toUpperCase() })))).toMatchObject({ plan: "family-month", token: adult.id, original: ORIGINAL, price_milli: 11000, currency: "GBP", revoked_at: null });
    expect((await readPayment(store, apple.signed(paid({ appAccountToken: undefined })))).token).toBeNull();
  });
  it.each([["another app", { bundleId: "com.example" }], ["another product", { productId: "uk.keepwise.other" }], ["a one-off purchase", { type: "Consumable" }],
    ["Family Sharing", { inAppOwnershipType: "FAMILY_SHARED" }], ["no dates", { expiresDate: undefined }], ["a strange account", { appAccountToken: "me" }], ["Xcode", { environment: "Xcode" }]])("refuses %s", async (_name, more) => {
    await expect(readPayment(store, apple.signed(paid(more)))).rejects.toThrow("apple_not_signed");
  });
  it("asks Apple with a pass that lasts five minutes, and checks every part of the answer", async () => {
    const fetcher = says(standing(4, {}, { gracePeriodExpiresDate: NOW + 6 * DAY }));
    expect(await currentSubscription(store, ORIGINAL, "Production", fetcher)).toMatchObject({ status: "grace", auto_renew: true, grace_until: new Date(NOW + 6 * DAY).toISOString() });
    const [url, init] = fetcher.mock.calls[0]; expect(url).toBe(`https://api.storekit.apple.com/inApps/v1/subscriptions/${ORIGINAL}`); expect(init!.redirect).toBe("manual");
    const pass = JSON.parse(Buffer.from((init!.headers as Record<string, string>).Authorization.split(".")[1], "base64url").toString());
    expect(pass).toMatchObject({ iss: store.issuer, aud: "appstoreconnect-v1", bid: APPLE_BUNDLE }); expect(pass.exp - pass.iat).toBe(300);
    await currentSubscription(store, ORIGINAL, "Sandbox", fetcher).catch(() => undefined); expect(String(fetcher.mock.calls[1][0])).toContain("api.storekit-sandbox.apple.com");
    for (const bad of [standing(1, {}, {}, { appAppleId: 43 }), standing(1, {}, {}, { bundleId: "x" }), standing(1, { originalTransactionId: "9" }), standing(1, {}, { originalTransactionId: "9" }), standing(9), standing(1, { environment: "Sandbox" })])
      await expect(currentSubscription(store, ORIGINAL, "Production", says(bad))).rejects.toThrow("apple_not_signed");
    expect(await currentSubscription(store, ORIGINAL, "Production", says({ errorCode: 4040010 }, 404))).toBeNull();
    for (const status of [401, 404, 429, 500, 302]) await expect(currentSubscription(store, ORIGINAL, "Production", says({}, status))).rejects.toThrow("apple_unavailable");
  });
});

describe("putting it on record", () => {
  it("records how things stand now, whatever the app sent", async () => {
    const db = database({ kwa_apply: { outcome: "recorded", access: "ended", until: null } });
    await recordFromApp(db.client, store, apple.signed(paid()), { adult, restore: false, fresh: false }, says(standing(5, { revocationDate: NOW })));
    expect(db.rpc.mock.calls[0][1]!.e).toMatchObject({ original: ORIGINAL, status: "revoked", token: adult.id, claimer: adult.id, own_only: false, transactions: [{ revoked_at: new Date(NOW).toISOString() }] });
  });
  it("records nothing it can't check, so the app and Apple try again", async () => {
    const db = database();
    await expect(recordSubscription(db.client, store, ORIGINAL, "Production", { fetcher: says({}, 500) })).rejects.toThrow("apple_unavailable");
    await expect(recordSubscription(db.client, store, ORIGINAL, "Production", { fetcher: says({ errorCode: 4040010 }, 404) })).rejects.toThrow("apple_purchase_unknown");
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it("still records Family Plus bought in the phone's Settings while it isn't on sale here", async () => {
    vi.stubEnv("PLUS_ON_SALE", "0"); const plus = { productId: "uk.keepwise.familyplus.yearly" };
    const db = database({ kwa_apply: { outcome: "recorded" }, users: { id: adult.id, email: adult.email } });
    expect(await recordFromApp(db.client, store, apple.signed(paid(plus)), { adult, restore: false, fresh: true }, says(standing(1, plus)))).toEqual({ outcome: "recorded" });
    expect(db.rpc.mock.calls[0][1]!.e).toMatchObject({ plan: "plus-year", status: "active" });
  });
  /** What the database is told, for it to judge (tests-db/apple.test.ts). */
  const told = async (where: "Sandbox" | "Production", site: AppleStore = store) => { const db = database({ kwa_apply: { outcome: "recorded" } });
    await recordSubscription(db.client, site, ORIGINAL, where, { fetcher: says(standing(1, { environment: where }, { environment: where }, { environment: where })) });
    return db.rpc.mock.calls[0][1]!.e as { own_only: boolean; test_buyers: string[]; barred: string[]; product: string }; };
  it("names who may have a test purchase on the live site: the never-had and expired reviewers, only while that is switched on", async () => {
    expect(await told("Sandbox")).toMatchObject({ own_only: true, test_buyers: [], product: "uk.keepwise.family.monthly" });
    vi.stubEnv("REVIEWER_NONE_EMAIL", "review-first4821@keepwise.uk"); vi.stubEnv("REVIEWER_NONE_CODE", "1234567890"); vi.stubEnv("REVIEWER_SIGN_IN", "1");
    vi.stubEnv("REVIEWER_ACTIVE_EMAIL", "review-active4821@keepwise.uk"); vi.stubEnv("REVIEWER_ACTIVE_CODE", "2345678901");
    vi.stubEnv("KEEPWISE_RELEASE", "r1"); vi.stubEnv("LAUNCH_ALL", ""); expect((await told("Sandbox")).test_buyers).toEqual([]);
    vi.stubEnv("KEEPWISE_REVIEW_PURCHASE", "1"); expect((await told("Sandbox")).test_buyers).toEqual(["review-first4821@keepwise.uk"]);
    vi.stubEnv("REVIEWER_SIGN_IN", ""); expect((await told("Sandbox")).test_buyers).toEqual([]);
  });
  it("names every reviewer address to bar from a real one, whatever is switched on", async () => {
    vi.stubEnv("REVIEWER_EMAIL", "older-reviewer@keepwise.uk"); vi.stubEnv("REVIEWER_ACTIVE_EMAIL", "review-active4821@keepwise.uk");
    expect(await told("Production")).toMatchObject({ own_only: false, test_buyers: [], barred: ["review-active4821@keepwise.uk", "older-reviewer@keepwise.uk"] });
  });
  it("lets a test purchase count as a site's own only where the site says it is one (roll-106 Q06 J01-5)", async () => {
    const shop: AppleStore = { ...store, world: "Sandbox" };
    expect((await told("Sandbox", shop)).own_only).toBe(false); // This test run says so (NODE_ENV=test).
    vi.stubEnv("NODE_ENV", ""); expect((await told("Sandbox", shop)).own_only).toBe(true);
    vi.stubEnv("KEEPWISE_PREVIEW", "1"); expect((await told("Sandbox", shop)).own_only).toBe(false);
    // The other way round, a real purchase never reaches a test site.
    expect(await recordFromApp(database().client, shop, apple.signed(paid()), { adult, restore: false, fresh: true }, says({}))).toEqual({ outcome: "not_allowed" });
  });
  it("never answers Apple's request for what a customer has used", async () => {
    const db = database(); const fetcher = says({});
    await recordNotice(db.client, store, notice({ notificationType: "CONSUMPTION_REQUEST" }), fetcher);
    expect(fetcher).not.toHaveBeenCalled(); expect(db.rpc.mock.calls.map(c => c[0])).toEqual(["kwa_seen"]);
    expect(readFileSync("lib/billing/apple/store.ts", "utf8")).not.toMatch(/consumption\//);
  });
  it("refuses a message about another app", async () => {
    await expect(readNotice(store, notice({}, { bundleId: "x" }))).rejects.toThrow("not ours"); await expect(readNotice(store, notice({}, { appAppleId: 1 }))).rejects.toThrow("not ours");
    expect(await readNotice(store, notice({ notificationType: "TEST" }, { signedTransactionInfo: undefined }))).toMatchObject({ kind: "TEST", signedPayment: null });
  });
  it("gives a short mark for an account that says nothing about it", () => {
    expect(accountMark(adult.id)).toMatch(/^[0-9a-f]{16}$/); expect(accountMark(adult.id)).toBe(accountMark(adult.id)); expect(accountMark(randomUUID())).not.toBe(accountMark(adult.id));
  });
});

describe("the daily check", () => {
  const run = (db: ReturnType<typeof database>, fetcher: typeof fetch, sender: unknown = null, budget = new RequestBudget()) =>
    catchUp(budget.db(db.client), store, sender as never, new Date(NOW), budget, budget.fetch(fetcher));
  const site = (messages: string[], more: object = {}) => vi.fn(async (url: unknown) => String(url).includes("/history")
    ? Response.json({ notificationHistory: messages.map(signedPayload => ({ signedPayload })), hasMore: false, ...more }) : Response.json(standing()));
  const names = (db: ReturnType<typeof database>) => db.rpc.mock.calls.map(c => c[0]);

  it("deals with what was missed, checks what is running, and moves its place on", async () => {
    const [seen, missed] = [randomUUID(), randomUUID()]; const db = database({ kwa_unseen: [missed], kwa_apply: { outcome: "recorded" }, kwa_to_check: [{ original: ORIGINAL, environment: "Production" }], kwa_alerts_due: [] });
    expect(await run(db, site([notice({ notificationUUID: seen }), notice({ notificationUUID: missed })]) as never)).toEqual({ read: 1, checked: 1, failed: 0, unfinished: false, told: 0 });
    expect(names(db).filter(n => n === "kwa_apply")).toHaveLength(2); expect(names(db)).toContain("kwa_note_read");
  });
  it("never asks Apple about a reviewer account's made-up record, and sends it to the back of the queue", async () => {
    const db = database({ kwa_unseen: [], kwa_to_check: [{ original: "kwreview-active", environment: "Sandbox" }], kwa_alerts_due: [] });
    const apple = site([]);
    expect(await run(db, apple as never)).toEqual({ read: 0, checked: 0, failed: 0, unfinished: false, told: 0 });
    expect(db.rpc.mock.calls.filter(c => c[0] === "kwa_checked")).toEqual([["kwa_checked", { original: "kwreview-active" }]]);
    expect(names(db)).not.toContain("kwa_apply");
    expect(apple.mock.calls.map(c => String(c[0])).filter(url => url.includes("kwreview"))).toEqual([]);
  });
  it("keeps its place when Apple or the database fails, and carries on with the rest", async () => {
    const id = randomUUID(); const db = database({ kwa_unseen: [id], kwa_to_check: [], kwa_alerts_due: [] });
    const result = await run(db, site([notice({ notificationUUID: id })]) as never);
    expect(result).toMatchObject({ failed: 1, unfinished: true }); expect(names(db)).not.toContain("kwa_note_read"); expect(names(db)).toContain("kwa_tidy");
    // One nobody will ever be able to read is reported, and doesn't hold up everything after it.
    const other = database({ kwa_unseen: [], kwa_to_check: [], kwa_alerts_due: [] });
    expect(await run(other, site(["not.signed.properly"]) as never)).toMatchObject({ failed: 1, unfinished: false }); expect(names(other)).toContain("kwa_note_read");
    // Support has a case before its place is passed over, and the clean-up comes last, so no hold on other ways to buy ends in between (roll-147 Q01).
    expect(names(other).filter(n => ["kwa_note_unread", "kwa_note_read", "kwa_tidy"].includes(n))).toEqual(["kwa_note_unread", "kwa_note_read", "kwa_tidy"]);
    expect(names(db)).not.toContain("kwa_note_unread");
    // Also when Apple's message can be read but the purchase in it can't.
    for (const odd of [notice({}, { signedTransactionInfo: "not.signed.properly" })]) {
      const db = database({ kwa_to_check: [], kwa_alerts_due: [] }); const first = db.rpc.getMockImplementation()!;
      db.rpc.mockImplementation(async (name: string, args?: Record<string, unknown>) => name === "kwa_unseen" ? { data: args?.notes, error: null } as never : first(name, args));
      expect(await run(db, site([odd as string]) as never)).toMatchObject({ read: 0, failed: 1 }); expect(names(db)).toContain("kwa_note_unread");
    }
    // Each message has its own mark, the same one whenever it is read again (roll-150 Q01 J01-2). Apple may sign it afresh: its id decides.
    const marks = async (...messages: string[]) => { const db = database({ kwa_unseen: [], kwa_to_check: [], kwa_alerts_due: [] }); await run(db, site(messages) as never);
      return (db.rpc.mock.calls.find(c => c[0] === "kwa_note_unread")![1] as { marks: string[] }).marks; };
    const same = (id: string, tail: string) => `x.${Buffer.from(JSON.stringify({ notificationUUID: id, tail })).toString("base64url")}.y`; const [one, two] = [randomUUID(), randomUUID()];
    const both = await marks("not.signed.properly", "nor.is.this", "not.signed.properly"); expect(both).toHaveLength(2); for (const m of both) expect(m).toMatch(/^[0-9a-f]{32}$/);
    expect(await marks("nor.is.this")).toEqual([both[1]]); expect(await marks(same(one, "a"), same(one, "b"), same(two, "a"))).toHaveLength(2);
    // The case can't be opened: nothing is passed over and nothing is tidied.
    const down = database({ kwa_unseen: [], kwa_to_check: [], kwa_alerts_due: [] }); const rpc = down.rpc.getMockImplementation()!;
    down.rpc.mockImplementation(async (name: string, args?: Record<string, unknown>) => name === "kwa_note_unread" ? { data: null, error: { message: "down" } } as never : rpc(name, args));
    await expect(run(down, site(["not.signed.properly"]) as never)).rejects.toThrow("apple_kwa_note_unread"); expect(names(down)).not.toContain("kwa_note_read"); expect(names(down)).not.toContain("kwa_tidy");
  });
  // The made-up certificates start today, so what they sign is dated after that.
  const LATER = NOW + 10 * DAY;
  /** One run an hour against a made-up Apple that answers any stretch of time twenty at a time, and a database that remembers. */
  const hourly = async (times: number[], from: number, most: number, broken = -1) => {
    const all = times.map((at, i) => ({ id: randomUUID(), at, original: `${3000000000 + i}` })).map(m => ({ ...m, signed: notice({ notificationUUID: m.id, signedDate: Math.floor(m.at) },
      { signedTransactionInfo: apple.signed(paid({ originalTransactionId: m.original })) }) }));
    const left = new Set<string>(all.map(m => m.id)); let readTo = new Date(from).toISOString(), runs = 0, clock = LATER;
    const site = vi.fn(async (url: unknown, init?: RequestInit) => {
      const original = String(url).split("/").at(-1)!;
      if (!String(url).includes("/history")) {
        if (original === all[broken]?.original) return new Response(null, { status: 500 });
        const body = standing(1, { originalTransactionId: original }, { originalTransactionId: original }); body.data[0].lastTransactions[0].originalTransactionId = original; return Response.json(body);
      }
      const { startDate, endDate } = JSON.parse(String(init?.body)); const page = Number(new URL(String(url)).searchParams.get("paginationToken") ?? 0);
      expect(Number.isInteger(startDate) && Number.isInteger(endDate)).toBe(true);
      const found = all.filter(m => m.at >= startDate && m.at <= endDate);
      return Response.json({ notificationHistory: found.slice(page * 20, (page + 1) * 20).map(m => ({ signedPayload: m.signed })), hasMore: found.length > (page + 1) * 20, paginationToken: String(page + 1) });
    });
    vi.spyOn(Date, "now").mockImplementation(() => clock);
    while (left.size > (broken < 0 ? 0 : 1) && runs < most) {
      const db = database(); db.rpc.mockImplementation(async (name: string, args?: Record<string, unknown>) => {
        const e = args?.e as { notification: { id: string } | null } | undefined;
        if (name === "kwa_apply") { if (e?.notification) left.delete(e.notification.id); return { data: { outcome: "recorded" }, error: null }; }
        if (name === "kwa_note_read") {
          const done = String(args?.done); expect(done > readTo).toBe(true); readTo = done;
          for (const m of all) if (m.at < Date.parse(done) && all.indexOf(m) !== broken) expect(left.has(m.id)).toBe(false); // Never past one not dealt with.
        }
        return { error: null, data: name === "kwa_read_to" ? readTo : name === "kwa_unseen" ? (args?.notes as string[]).filter(id => left.has(id)) : name === "kwa_alerts_due" ? []
          : name === "kwa_to_check" ? Array.from({ length: 30 }, () => ({ original: ORIGINAL, environment: "Production" })) : null };
      });
      const budget = new RequestBudget(); const result = await catchUp(budget.db(db.client), store, null, new Date(clock), budget, budget.fetch(site as never));
      expect(budget.used).toBeLessThanOrEqual(45); expect(result.checked).toBeGreaterThanOrEqual(3); // Those running are checked every time.
      if (broken < 0) expect(result.failed).toBe(0);
      runs += 1; clock += 3_600_000;
    }
    return { left: left.size, runs };
  };
  it("works through a list far longer than one run, a run at a time, and still checks those that are running each time", async () => {
    const done = await hourly(Array.from({ length: 400 }, (_, i) => Math.floor(LATER - 3 * DAY + i * (3 * DAY / 400))), LATER - 4 * DAY, 80);
    expect(done.left).toBe(0);
  }, 60_000);
  it("gets through many in the same second", async () => {
    expect((await hourly(Array.from({ length: 100 }, (_, i) => LATER - 2 * DAY + i), LATER - 3 * DAY - 1, 60)).left).toBe(0); // Each one also asks whose it is, so a run gets through about two.
  }, 60_000);
  it("isn't held up for good by one that always fails", async () => {
    expect((await hourly(Array.from({ length: 120 }, (_, i) => LATER - 6 * DAY + i * 3_600_000), LATER - 7 * DAY - 1, 60, 0)).left).toBe(1);
  }, 60_000);
  it("waits for an old one while nothing at all goes through", async () => {
    // One message, eight days old when we first get to it, and trouble at Apple's end. Passed over only once something else works.
    const id = randomUUID(); const old = notice({ notificationUUID: id, signedDate: NOW });
    vi.spyOn(Date, "now").mockImplementation(() => NOW + 8 * DAY);
    const go = async (due: object[]) => {
      const db = database({ kwa_unseen: [id], kwa_to_check: due, kwa_apply: { outcome: "recorded" }, kwa_alerts_due: [], kwa_read_to: new Date(NOW - DAY).toISOString() });
      let asked = 0; const budget = new RequestBudget();
      const apple = vi.fn(async (url: unknown) => String(url).includes("/history") ? Response.json({ notificationHistory: [{ signedPayload: old }], hasMore: false })
        : ++asked === 1 ? new Response(null, { status: 503 }) : Response.json(standing()));
      expect(await catchUp(budget.db(db.client), store, null, new Date(NOW + 8 * DAY), budget, budget.fetch(apple as never))).toMatchObject({ failed: 1, unfinished: true });
      // Roll-106 Q06 J01-6: written down for the daily check and support before its place is passed over.
      expect(db.rpc.mock.calls.filter(c => c[0] === "kwa_note_unresolved")).toEqual([["kwa_note_unresolved", { original: ORIGINAL, environment: "Production", said: new Date(NOW).toISOString() }]]);
      return names(db).includes("kwa_note_read");
    };
    expect(await go([])).toBe(false); expect(await go([{ original: ORIGINAL, environment: "Production" }])).toBe(true);
  });
  it("never takes an empty or malformed answer for a list with nothing missed (roll-150 Q01 J01-1)", async () => {
    const good = { notificationHistory: [], hasMore: false };
    const answers = [null, {}, [], { hasMore: false }, { notificationHistory: [] }, { ...good, notificationHistory: null }, { ...good, notificationHistory: {} }, { ...good, hasMore: "false" }, { ...good, hasMore: true }, { ...good, hasMore: true, paginationToken: null }, { ...good, hasMore: true, paginationToken: 7 },
      { ...good, hasMore: true, paginationToken: "" }, { ...good, notificationHistory: [{}] }, { ...good, notificationHistory: [null] }, { ...good, notificationHistory: [{ signedPayload: "" }] }];
    for (const answer of [...answers, good]) {
      const db = database({ kwa_unseen: [], kwa_to_check: [], kwa_alerts_due: [] });
      const result = await run(db, vi.fn(async () => answer === null ? new Response("", { status: 200 }) : Response.json(answer)) as never);
      expect(result, JSON.stringify(answer)).toMatchObject(answer === good ? { failed: 0, unfinished: false } : { failed: 1, unfinished: true });
      expect(names(db).includes("kwa_note_read"), JSON.stringify(answer)).toBe(answer === good);
    }
  });
  it("opens a case before it moves past a time Apple no longer has (roll-150 Q01 J01-3)", async () => {
    const go = async (days: number, answer: () => Response, gap: unknown = null) => {
      const db = database({ kwa_read_to: new Date(NOW - days * DAY).toISOString(), kwa_unseen: [], kwa_to_check: [], kwa_alerts_due: [] }); const first = db.rpc.getMockImplementation()!;
      db.rpc.mockImplementation(async (name: string, args?: Record<string, unknown>) => name === "kwa_note_gap" ? { data: null, error: gap } as never : first(name, args));
      const ended = await run(db, vi.fn(async () => answer()) as never).then(() => "done", (e: Error) => e.message);
      return { ended, gaps: db.rpc.mock.calls.filter(c => c[0] === "kwa_note_gap").map(c => c[1]), order: names(db).filter(n => ["kwa_note_gap", "kwa_note_read", "kwa_tidy"].includes(n)) };
    };
    const empty = () => Response.json({ notificationHistory: [], hasMore: false }); const kept = new Date(NOW - 179 * DAY).toISOString();
    const late = await go(200, empty); expect(late.order).toEqual(["kwa_note_gap", "kwa_note_read", "kwa_tidy"]);
    expect(late.gaps).toEqual([{ env: "Production", since: new Date(NOW - 200 * DAY).toISOString(), kept }]);
    // Nothing is lost when it starts in time, and the place doesn't move when Apple or the case fails.
    expect((await go(178, empty)).order).toEqual(["kwa_note_read", "kwa_tidy"]); expect((await go(200, () => new Response(null, { status: 500 }))).order).toEqual(["kwa_tidy"]);
    expect(await go(200, empty, { message: "down" })).toMatchObject({ ended: "apple_kwa_note_gap", order: ["kwa_note_gap"] });
  });
  it("still checks those that are running when Apple's list can't be read", async () => {
    const db = database({ kwa_to_check: [{ original: ORIGINAL, environment: "Production" }], kwa_apply: { outcome: "recorded" }, kwa_alerts_due: [] });
    expect(await run(db, vi.fn(async (url: unknown) => String(url).includes("/history") ? new Response(null, { status: 500 }) : Response.json(standing())) as never)).toMatchObject({ checked: 1, failed: 1, unfinished: true });
    expect(names(db)).not.toContain("kwa_note_read");
  });
  it("asks again about a purchase Apple's list doesn't have yet, and records it once it does", async () => {
    const id = randomUUID(); let ready = false;
    const apple = vi.fn(async (url: unknown) => String(url).includes("/history") ? Response.json({ notificationHistory: [{ signedPayload: notice({ notificationUUID: id }) }], hasMore: false })
      : ready ? Response.json(standing()) : Response.json({ errorCode: 4040010 }, { status: 404 }));
    const go = async () => { const db = database({ kwa_unseen: [id], kwa_apply: { outcome: "recorded" }, kwa_to_check: [], kwa_alerts_due: [] }); return { ...await run(db, apple as never), names: names(db) }; };
    const first = await go(); expect(first).toMatchObject({ read: 0, failed: 1, unfinished: true }); expect(first.names).not.toContain("kwa_note_read");
    ready = true; const second = await go(); expect(second).toMatchObject({ read: 1, failed: 0, unfinished: false }); expect(second.names).toContain("kwa_note_read");
  });
  it("sends one it may not record to the back of the queue", async () => {
    const db = database({ kwa_unseen: [], kwa_to_check: [{ original: ORIGINAL, environment: "Production" }], kwa_alerts_due: [], kwa_apply: { outcome: "not_allowed" } });
    await run(db, site([]) as never); expect(names(db)).toContain("kwa_checked");
  });
  it("stops before the host's limit on calls", async () => {
    const budget = new RequestBudget(); const due = Array.from({ length: 30 }, () => ({ original: ORIGINAL, environment: "Production" }));
    const db = database({ kwa_to_check: due, kwa_apply: { outcome: "recorded" }, kwa_alerts_due: [{ key: "twice:1", kind: "paying_twice" }] });
    const sender = { name: "outbox", send: vi.fn(async (_m: { text: string }) => ({ id: "1" })) };
    const result = await run(db, site([]) as never, sender, budget);
    expect(result.unfinished).toBe(true); expect(result.checked).toBeGreaterThan(8); expect(budget.used).toBeLessThanOrEqual(45);
    expect(sender.send.mock.calls[0][0].text).toContain("twice:1"); expect(sender.send.mock.calls[0][0].text).not.toContain(ORIGINAL); expect(names(db)).toContain("kwa_alerts_told");
  });
  it("runs once an hour", () => {
    const at = (time: string) => dueJobs(new Date(`2027-02-01T${time}:00Z`)).some((j: { name: string }) => j.name === "apple");
    expect([at("03:30"), at("03:35"), at("04:30"), at("04:00")]).toEqual([true, false, true, false]);
  });
});

describe("the doors", () => {
  const IOS = "Mozilla/5.0 (iPhone) KeepWiseApp/1 (ios)", ANDROID = "Mozilla/5.0 KeepWiseApp/1 (android)";
  const keys = { APPLE_IAP_ENVIRONMENT: "Sandbox", APPLE_IAP_KEY_ID: "ABCDEFGHIJ", APPLE_IAP_ISSUER_ID: randomUUID(), APPLE_IAP_KEY: p8 };
  beforeEach(() => { vi.stubEnv("KEEPWISE_RELEASE", "r1"); vi.stubEnv("LAUNCH_ALL", ""); vi.stubEnv("KEEPWISE_PREVIEW", "1"); vi.stubEnv("KEEPWISE_APPLE_IAP", "1"); vi.stubEnv("APP_URL", "https://keepwise.example");
    for (const [name, value] of Object.entries(keys)) vi.stubEnv(name, value); });

  it("needs every key, and a preview never holds real ones", () => {
    expect(appleStore()).toMatchObject({ world: "Sandbox", appId: null });
    for (const name of Object.keys(keys)) expect(appleStore({ ...keys, [name]: "" })).toBeNull();
    expect(appleStore({ ...keys, APPLE_IAP_ENVIRONMENT: "Production" })).toBeNull();
    expect(appleStore({ ...keys, APPLE_IAP_ENVIRONMENT: "Production", APPLE_IAP_APP_ID: "42", KEEPWISE_PREVIEW: "" })).toMatchObject({ world: "Production", appId: 42 });
    expect(appleStore({ ...keys, APPLE_IAP_ENVIRONMENT: "Production", APPLE_IAP_APP_ID: "42", KEEPWISE_PREVIEW: "1" })).toBeNull();
    // Nor does the live site ever hold the test shop's.
    expect(appleStore({ ...keys, NODE_ENV: "production", KEEPWISE_PREVIEW: "" })).toBeNull();
    expect(appleStore({ ...keys, NODE_ENV: "production", KEEPWISE_PREVIEW: "1" })).toMatchObject({ world: "Sandbox" });
    // A server that doesn't say what it is counts as the live one.
    for (const NODE_ENV of [undefined, "", "staging"]) expect(appleStore({ ...keys, KEEPWISE_PREVIEW: "", NODE_ENV }), String(NODE_ENV)).toBeNull();
    for (const NODE_ENV of ["development", "test"]) expect(appleStore({ ...keys, KEEPWISE_PREVIEW: "", NODE_ENV })).toMatchObject({ world: "Sandbox" });
  });
  it("opens two exact requests to the iPhone app and nothing else under buying", () => {
    const status = (path: string, method: string, agent: string) => serve(new NextRequest(`https://keepwise.example${path}`, { method, headers: { "user-agent": agent } })).status;
    for (const path of ["/api/billing/apple/start", "/api/billing/apple/transaction"]) {
      expect(status(path, "POST", IOS)).toBe(200); expect(status(path, "GET", IOS)).toBe(404); expect(status(path, "POST", ANDROID)).toBe(404); expect(status(`${path}/x`, "POST", IOS)).toBe(404);
    }
    for (const path of ["/api/billing/checkout", "/api/billing/apple/notifications", "/checkout/system", "/pricing", "/api/billing/apple/../checkout"]) expect(status(path, "POST", IOS)).toBe(404);
  });
  it("keeps Apple's messages and payments already made open while buying is closed", () => {
    vi.stubEnv("KEEPWISE_PREVIEW", ""); vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    const status = (path: string, agent = "x") => serve(new NextRequest(`https://keepwise.example${path}`, { method: "POST", headers: { "user-agent": agent } })).status;
    expect(status("/api/billing/apple/notifications")).toBe(200); expect(status("/api/ops/apple")).toBe(200); expect(status("/api/billing/apple/transaction", IOS)).toBe(200);
    expect(status("/api/billing/apple/start", IOS)).toBe(404);
  });

  const post = (path: string, body: unknown, headers: Record<string, string> = {}) => new Request(`https://keepwise.example${path}`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "user-agent": IOS, origin: "https://keepwise.example", ...headers } });
  const signedIn = (session: object, answers: Record<string, unknown> = {}) => {
    const db = database(answers); vi.resetModules();
    vi.doMock("../lib/auth/session", () => ({ getAdultSession: async () => session })); vi.doMock("../lib/db", () => ({ getDb: () => db.client })); return db;
  };
  /** Every line the buy button waits for, or all but some of them. */
  const words = (missing: string[] = [], screen = true) => vi.doMock("../lib/apple-iap/copy", async original => { const real = await original<typeof import("../lib/apple-iap/copy")>();
    return { ...real, applePaywallCopy: () => screen ? {} : null, applePaywallGatedCopy: () => Object.fromEntries(Object.keys(real.APPLE_PAYWALL_GATED_COPY).map(key => [key, missing.includes(key) ? null : "x"])) }; });
  afterEach(() => { vi.doUnmock("../lib/apple-iap/copy"); });
  const here = (ago = 60_000) => ({ status: "authenticated", user: adult, signedInAt: Math.floor((Date.now() - ago) / 1000) });

  describe("Apple's reviewer, while sales are closed", () => {
    const reviewer = { id: randomUUID(), email: "review-apple4821@keepwise.uk" };
    const active = { id: randomUUID(), email: "review-active4821@keepwise.uk" };
    const START = "/api/billing/apple/start"; const LIVE = "https://keepwise.uk";
    const record = (more: object = {}) => apple.signed({ receiptType: "Sandbox", bundleId: APPLE_BUNDLE, applicationVersion: "1", receiptCreationDate: NOW, ...more });
    const review = (release = "r0m") => {
      for (const [name, value] of Object.entries({ KEEPWISE_PREVIEW: "", KEEPWISE_APPLE_IAP: "", KEEPWISE_RELEASE: release, KEEPWISE_HOLDING: "", KEEPWISE_READY: "1", APP_URL: LIVE, KEEPWISE_REVIEW_PURCHASE: "1",
        REVIEWER_NONE_EMAIL: reviewer.email, REVIEWER_NONE_CODE: "0123456789", REVIEWER_SIGN_IN: "1",
        REVIEWER_ACTIVE_EMAIL: active.email, REVIEWER_ACTIVE_CODE: "1234567890" })) vi.stubEnv(name, value);
    };
    const door = (path: string, method = "POST", agent = IOS) => serve(new NextRequest(`${LIVE}${path}`, { method, headers: { "user-agent": agent, host: "keepwise.uk", cookie: "kw_adult_session=x" } }));
    const go = async (session: object, body: object = { appTransaction: record() }, headers: Record<string, string> = {}, rpc: Record<string, unknown> = {}) => {
      const db = signedIn(session, rpc); if (!waiting) words();
      vi.doMock("../lib/billing/apple/signed", async (real) => { const all = await real<typeof import("../lib/billing/apple/signed")>(); return { ...all, readSigned: (s: unknown, o: object = {}) => all.readSigned(s, { ...o, root: apple.root }) }; });
      const { POST } = await import("../app/api/billing/apple/start/route");
      const response = await POST(new Request(`${LIVE}${START}`, { method: "POST", body: JSON.stringify({ productId: "uk.keepwise.family.monthly", attempt: ATTEMPT, account: accountMark((session as { user?: { id: string } }).user?.id ?? ""), ...body }), headers: { "user-agent": IOS, origin: LIVE, ...headers } }));
      vi.doUnmock("../lib/billing/apple/signed");
      return { status: response.status, body: await response.text(), type: response.headers.get("content-type"), cache: response.headers.get("cache-control"), db };
    };
    let waiting = false; beforeEach(() => { waiting = false; });
    const in_ = (user = reviewer) => ({ status: "authenticated", user, signedInAt: Math.floor(NOW / 1000) });

    it("can start one, in the quiet opening and in either release", async () => {
      for (const release of ["r0m", "r1"]) {
        review(release); expect(door(START).headers.get("x-middleware-next"), release).toBe("1");
        const { status, body, db } = await go(in_()); expect([status, JSON.parse(body)]).toEqual([200, { accountToken: reviewer.id, account: accountMark(reviewer.id), testShopOnly: true }]);
        // The same for every phone a reviewer signs in on, so one never waits for another.
        expect(db.rpc).toHaveBeenCalledWith("kwa_start", expect.objectContaining({ attempt: ATTEMPT, reviewing: true }));
      }
    });
    it("gives everyone else exactly the closed answer", async () => {
      vi.stubEnv("KEEPWISE_REVIEW_PURCHASE", ""); review(); vi.stubEnv("KEEPWISE_REVIEW_PURCHASE", "");
      const shut = door(START); const expected = { status: 404, body: await shut.text(), type: shut.headers.get("content-type"), cache: shut.headers.get("cache-control") };
      expect(shut.headers.get("x-middleware-next")).toBeNull();
      const same = async (answer: ReturnType<typeof go>) => { const { db, ...rest } = await answer; expect(rest).toEqual(expected); expect(db.rpc).not.toHaveBeenCalled(); };
      await same(go(in_())); // The setting is off.
      review();
      await same(go(in_(adult as typeof reviewer))); await same(go({ status: "absent" })); await same(go({ status: "unavailable" }));
      // Not Apple's test shop, or not proved by Apple.
      for (const appTransaction of [undefined, "Sandbox", record({ receiptType: "Production" }), record({ receiptType: "Xcode" }), record({ bundleId: "another.app" }), madeUpApple().signed({ receiptType: "Sandbox", bundleId: APPLE_BUNDLE, receiptCreationDate: NOW }),
        apple.signed(paid({ environment: "Sandbox" }))]) await same(go(in_(), { appTransaction, environment: "Sandbox" }));
      await same(go(in_(), undefined, { origin: "https://elsewhere.example" })); await same(go(in_(), undefined, { "user-agent": ANDROID }));
      // The "active" reviewer account never buys; review sign-in switched off; and builds that never sell.
      await same(go(in_(active)));
      vi.stubEnv("REVIEWER_SIGN_IN", ""); await same(go(in_())); vi.stubEnv("REVIEWER_SIGN_IN", "1");
      review("r0"); await same(go(in_())); expect(door(START).status).toBe(404);
      review(); vi.stubEnv("APPLE_IAP_KEY", ""); await same(go(in_()));
    });
    it("stays shut to members when sales are switched on in the code but the site hasn't opened", async () => {
      for (const release of ["r0m", "r1"]) {
        review(release); vi.stubEnv("KEEPWISE_APPLE_IAP", "1"); vi.resetModules();
        vi.doMock("../lib/account-release.mjs", async (real) => ({ ...await real<object>(), APPLE_SALES_READY: true }));
        expect((await import("../lib/apple-iap/config")).appleIapEnabled()).toBe(true);
        const { serve: again } = await import("../middleware");
        const ask = () => again(new NextRequest(`${LIVE}${START}`, { method: "POST", headers: { "user-agent": IOS, host: "keepwise.uk" } })).headers.get("x-middleware-next");
        expect(ask()).toBe("1"); // To the route, which turns them away:
        const member = await go(in_(adult as typeof reviewer)); expect([member.status, member.body]).toEqual([404, "Not found"]); expect(member.db.rpc).not.toHaveBeenCalled();
        expect((await go(in_())).status).toBe(200);
        vi.stubEnv("KEEPWISE_REVIEW_PURCHASE", ""); expect(ask()).toBeNull();
        vi.doUnmock("../lib/account-release.mjs"); vi.resetModules();
      }
    });
    it("never starts a real purchase, even once sales are open", async () => {
      review(); vi.stubEnv("KEEPWISE_REVIEW_PURCHASE", ""); vi.stubEnv("KEEPWISE_PREVIEW", "1"); vi.stubEnv("KEEPWISE_APPLE_IAP", "1"); vi.stubEnv("KEEPWISE_HOLDING", "off"); vi.stubEnv("APP_URL", "https://keepwise.example"); vi.stubEnv("APPLE_IAP_ENVIRONMENT", "Sandbox");
      const home = { origin: "https://keepwise.example" };
      expect((await go(in_(adult as typeof reviewer), {}, home)).status).toBe(200); expect((await go(in_(), undefined, home)).status).toBe(200);
      expect((await go(in_(), {}, home)).status).toBe(404); expect((await go(in_(), { appTransaction: record({ receiptType: "Production" }) }, home)).status).toBe(404);
      // Nor a test purchase from the "active" account, which could otherwise lose its state, or once review sign-in is off.
      expect((await go(in_(active), undefined, home)).status).toBe(404);
      vi.stubEnv("REVIEWER_SIGN_IN", ""); expect((await go(in_(), undefined, home)).status).toBe(404);
    });
    it("can't start while any approval the buy button needs is missing", async () => {
      const { KEY_FACTS } = await import("../lib/apple-iap/facts"); review(); waiting = true;
      const ask = async () => { const { status, db } = await go(in_()); return [status, db.rpc.mock.calls.length]; };
      words(); expect(await ask()).toEqual([200, 1]);
      words([], false); expect(await ask()).toEqual([503, 0]);
      for (const line of ["tierFamily", "factsHeading", "factsYear", "factsMonth", "appleTermsLink", ...KEY_FACTS]) { words([line]); expect(await ask(), line).toEqual([503, 0]); }
      words(["tierPlus"]); expect(await ask()).toEqual([200, 1]); // Another plan's line.
    });
    it("changes no sign-in cookies on the way to the closed answer", async () => {
      review(); const { middleware } = await import("../middleware"); const left = `kw_adult_session-${"ab".repeat(18)}=x`;
      const answer = await middleware(new NextRequest(`${LIVE}${START}`, { method: "POST", headers: { "user-agent": IOS, host: "keepwise.uk", cookie: left } }));
      expect(answer.headers.get("set-cookie")).toBeNull();
      // The same leftovers are cleared on any other page of theirs.
      expect((await middleware(new NextRequest(`${LIVE}/account`, { headers: { host: "keepwise.uk", cookie: left } }))).headers.get("set-cookie")).toContain("kw_adult_session-");
    });
    it("opens that one address and nothing else", () => {
      review(); const shut = (path: string, method?: string, agent?: string) => expect(door(path, method, agent).status, `${method} ${path}`).toBe(404);
      for (const method of ["GET", "HEAD", "PUT", "DELETE", "PATCH"]) shut(START, method);
      for (const path of [`${START}/`, `${START}/x`, "/api/billing/apple", "/api/billing/apple/other", "/api/billing/checkout", "/api/billing/gift", "/checkout/system", "/pricing", "/gift"]) { shut(path); shut(path, "GET"); }
      expect(door("/app/membership", "GET").headers.get("x-middleware-next")).toBe("1"); // The page itself turns everyone else away, below.
      shut(START, "POST", ANDROID); shut(START, "POST", "Mozilla/5.0");
      expect(door("/pricing", "GET", "Mozilla/5.0").headers.get("x-middleware-next")).toBeNull(); shut("/app/membership", "GET", ANDROID); expect(door("/app/membership", "GET", "Mozilla/5.0").headers.get("x-middleware-next")).toBeNull();
    });
    it("shows the purchase screen to the reviewer alone", async () => {
      const page = async (session: object) => {
        signedIn(session); vi.doMock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": IOS }) }));
        vi.doMock("../lib/apple-iap/copy", () => ({ applePaywallCopy: () => ({}), applePaywallGatedCopy: () => ({}) }));
        // Roll-85 Q02 J01-1, J01-4: while payments can be recovered, everyone else gets Restore and Manage only ("restore").
        const buying = (node: { props?: { buying?: boolean; children?: unknown } }): boolean | undefined =>
          node?.props?.buying ?? buying(node?.props?.children as never);
        try { return await (await import("../app/app/membership/page")).default().then(node => buying(node as never) ? "shown" : "restore", (e: Error) => /404|NOT_FOUND/.test(`${e.message}${(e as { digest?: string }).digest}`) ? "closed" : Promise.reject(e)); }
        finally { vi.doUnmock("next/headers"); vi.doUnmock("../lib/apple-iap/copy"); }
      };
      review(); expect([await page(in_()), await page(in_(active)), await page(in_(adult as typeof reviewer)), await page({ status: "absent" })]).toEqual(["shown", "restore", "restore", "restore"]);
      vi.stubEnv("KEEPWISE_REVIEW_PURCHASE", ""); expect(await page(in_())).not.toBe("shown");
    });
    it("is closed to an account the database remembers as a reviewer's, whatever its address is now (roll-106 Q06 J01-3)", async () => {
      review("r1"); vi.stubEnv("KEEPWISE_PREVIEW", "1"); vi.stubEnv("KEEPWISE_APPLE_IAP", "1"); vi.stubEnv("KEEPWISE_HOLDING", "off"); vi.stubEnv("APP_URL", "https://keepwise.example");
      const answer = await go(in_(adult as typeof reviewer), {}, { origin: "https://keepwise.example" }, { kwa_start: "reviewer" });
      expect([answer.status, answer.body]).toEqual([404, "Not found"]);
      expect(answer.db.rpc).toHaveBeenCalledWith("kwa_start", expect.objectContaining({ reviewing: false }));
    });
  });

  it("sells only what the website sells: Family Plus waits until it is on sale", async () => {
    const { appleProductsOnSale } = await import("../lib/apple-iap/review");
    const family = ["uk.keepwise.family.monthly", "uk.keepwise.family.yearly"]; const plus = "uk.keepwise.familyplus.yearly";
    const start = async (productId: string) => { signedIn({ status: "authenticated", user: adult, signedInAt: Math.floor(NOW / 1000) }, { kwa_start: null });
      const { POST } = await import("../app/api/billing/apple/start/route");
      return (await POST(new Request("https://keepwise.example/api/billing/apple/start", { method: "POST", body: JSON.stringify({ productId, attempt: ATTEMPT, account: accountMark(adult.id) }), headers: { "user-agent": IOS, origin: "https://keepwise.example" } }))).status; };
    for (const [name, value] of Object.entries({ KEEPWISE_PREVIEW: "1", KEEPWISE_APPLE_IAP: "1", KEEPWISE_HOLDING: "off", APP_URL: "https://keepwise.example", APPLE_IAP_ENVIRONMENT: "Sandbox", PLUS_ON_SALE: "0" })) vi.stubEnv(name, value);
    expect(appleProductsOnSale()).toEqual(family);
    expect(await start(family[0])).toBe(200); expect(await start(plus)).toBe(400);
    vi.stubEnv("PLUS_ON_SALE", "1");
    expect(appleProductsOnSale()).toEqual([...family, plus]); expect(await start(plus)).toBe(200);
  });

  it("answers whether this household can buy", async () => {
    const go = async (session: object, answers: Record<string, unknown> = {}, body: unknown = { productId: "uk.keepwise.family.monthly", attempt: ATTEMPT, account: accountMark(adult.id) }, headers = {}) => {
      signedIn(session, answers); const { POST } = await import("../app/api/billing/apple/start/route");
      const response = await POST(post("/api/billing/apple/start", body, headers)); return [response.status, await response.json().catch(() => null)];
    };
    expect(await go(here())).toEqual([200, { accountToken: adult.id, account: accountMark(adult.id) }]);
    const session = here(); const db = signedIn(session);
    await (await import("../app/api/billing/apple/start/route")).POST(post("/api/billing/apple/start", { productId: "uk.keepwise.family.monthly", attempt: ATTEMPT, account: accountMark(adult.id) }));
    expect(db.rpc.mock.calls[0]).toEqual(["kwa_start", expect.objectContaining({ adult: adult.id, attempt: ATTEMPT, reviewing: false })]);
    // Without an attempt nothing starts. Closing the sheet gives that attempt's place back, and nothing else.
    for (const attempt of [undefined, "", "me", 7]) expect(await go(here(), {}, { productId: "uk.keepwise.family.monthly", attempt })).toEqual([400, { reason: "attempt" }]);
    const closing = signedIn(here()); const closed = await (await import("../app/api/billing/apple/start/route")).POST(post("/api/billing/apple/start", { attempt: ATTEMPT, cancelled: true }));
    expect([closed.status, await closed.json(), closing.rpc.mock.calls]).toEqual([200, { released: true }, [["kwa_release", { adult: adult.id, attempt: ATTEMPT }]]]);
    expect((await go({ status: "absent" }, {}, { attempt: ATTEMPT, cancelled: true }))[0]).toBe(401);
    // With the start answer's token: that account's place, whoever is signed in by now, and never the other's (roll-141 J01-4).
    const first = "0b0c6f3e-6a4b-4c1e-9f7a-2d3e4f5a6b7c";
    for (const session of [here(), { status: "absent" }]) {
      const late = signedIn(session); const freed = await (await import("../app/api/billing/apple/start/route")).POST(post("/api/billing/apple/start", { attempt: ATTEMPT, cancelled: true, accountToken: first }));
      expect([freed.status, await freed.json(), late.rpc.mock.calls]).toEqual([200, { released: true }, [["kwa_release", { adult: first, attempt: ATTEMPT }]]]);
    }
    expect((await go({ status: "absent" }, {}, { attempt: ATTEMPT, cancelled: true, accountToken: "me" }))[0]).toBe(401);
    // Waiting for approval: that attempt's place is held longer (roll-113 H04 J01-1).
    const waits = { productId: "uk.keepwise.family.monthly", attempt: ATTEMPT, account: accountMark(adult.id), waiting: true };
    const asked = signedIn(here()); const held = await (await import("../app/api/billing/apple/start/route")).POST(post("/api/billing/apple/start", waits));
    expect([held.status, await held.json(), asked.rpc.mock.calls]).toEqual([200, { held: true }, [["kwa_wait", { adult: adult.id, product: waits.productId, attempt: ATTEMPT }]]]);
    expect((await go({ status: "absent" }, {}, waits))[0]).toBe(401); expect((await go(here(), {}, { ...waits, productId: "x" }))[0]).toBe(400);
    // The screen was drawn for somebody else, or doesn't say for whom: nothing is held on this account (G02 J01-10).
    for (const account of [accountMark("another"), null, undefined]) {
      const other = signedIn(here()); const { POST } = await import("../app/api/billing/apple/start/route");
      expect((await POST(post("/api/billing/apple/start", { productId: waits.productId, attempt: ATTEMPT, account }))).status).toBe(401);
      expect((await POST(post("/api/billing/apple/start", { ...waits, account }))).status).toBe(409); expect(other.rpc).not.toHaveBeenCalled();
    }
    expect(await go(here(), { kwa_start: "household" })).toEqual([409, { reason: "household" }]);
    expect((await go(here(), { kwa_start: "surprise" }))[0]).toBe(503);
    expect((await go({ status: "absent" }))[0]).toBe(401); expect((await go({ status: "unavailable" }))[0]).toBe(503);
    expect((await go(here(), {}, { productId: "x", attempt: ATTEMPT }))[0]).toBe(400); expect((await go(here(), {}, "{"))[0]).toBe(400);
    expect((await go(here(), {}, {}, { origin: "https://elsewhere.example" }))[0]).toBe(403); expect((await go(here(), {}, {}, { "user-agent": ANDROID }))[0]).toBe(404);
    vi.stubEnv("KEEPWISE_APPLE_IAP", ""); expect((await go(here()))[0]).toBe(404);
    vi.stubEnv("KEEPWISE_APPLE_IAP", "1"); vi.stubEnv("KEEPWISE_PREVIEW", ""); expect((await go(here()))[0]).toBe(404); // Ben's switch in the code
    vi.stubEnv("KEEPWISE_PREVIEW", "1"); vi.stubEnv("APPLE_IAP_KEY", ""); expect((await go(here()))[0]).toBe(503);
  });
  it("says a payment is recorded only when it is, and gives nothing away when it isn't", async () => {
    const result = vi.fn(); vi.doMock("../lib/billing/apple/record", async original => ({ ...await original<object>(), recordFromApp: result }));
    const go = async (session: object, body: unknown = { signedTransaction: "a.b.c", restore: true, account: accountMark(adult.id) }) => {
      signedIn(session); const { POST } = await import("../app/api/billing/apple/transaction/route");
      const response = await POST(post("/api/billing/apple/transaction", body)); return [response.status, await response.json()];
    };
    vi.stubEnv("KEEPWISE_APPLE_IAP", ""); // still open: somebody has already paid
    result.mockResolvedValue({ outcome: "recorded", access: "open", until: "2027-02-01T00:00:00Z" });
    expect(await go(here())).toEqual([200, { recorded: true, access: "open", until: "2027-02-01T00:00:00Z", account: accountMark(adult.id) }]);
    expect(result.mock.calls[0][3]).toEqual({ adult, restore: true, fresh: true });
    await go(here(700_000)); expect(result.mock.calls[1][3].fresh).toBe(false);
    // Somebody else has signed in since, or a Restore that names nobody: refused before the payment is read (roll-144 J01-6).
    for (const body of [{ restore: true, account: "fedcba9876543210" }, { restore: false, account: "fedcba9876543210" }, { restore: true }, { restore: true, account: null }])
      expect(await go(here(), { signedTransaction: "a.b.c", ...body })).toEqual([401, { recorded: false, reason: "sign_in" }]);
    expect(result).toHaveBeenCalledTimes(2);
    // The every-page sync names nobody and restores nothing.
    expect((await go(here(), { signedTransaction: "a.b.c", restore: false }))[0]).toBe(200); expect(result.mock.calls[2][3].restore).toBe(false);
    for (const [outcome, status, reason] of [["other_account", 409, "other_account"], ["needs_support", 409, "needs_support"], ["not_allowed", 409, "needs_support"], ["over", 409, "over"], ["sign_in_again", 401, "sign_in_again"]] as const) {
      result.mockResolvedValue({ outcome }); expect(await go(here())).toEqual([status, { recorded: false, reason }]);
    }
    result.mockRejectedValue(new Error("down")); expect((await go(here()))[0]).toBe(503);
    expect((await go({ status: "absent" }))[0]).toBe(401); expect((await go(here(), { signedTransaction: 5 }))[0]).toBe(400);
    vi.doUnmock("../lib/billing/apple/record");
  });
  it("asks Apple to send a message again unless it was dealt with", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const outcome = vi.fn(); vi.doMock("../lib/billing/apple/record", async original => ({ ...await original<object>(), recordNotice: outcome })); signedIn({});
    const { NotSigned } = await import("../lib/billing/apple/signed"); const { POST } = await import("../app/api/billing/apple/notifications/route");
    const send = () => POST(post("/api/billing/apple/notifications", { signedPayload: "x" })).then(r => r.status);
    outcome.mockResolvedValueOnce(true); expect(await send()).toBe(200);
    outcome.mockRejectedValueOnce(new NotSigned("x")); expect(await send()).toBe(400);
    outcome.mockRejectedValueOnce(new Error("down")); expect(await send()).toBe(503);
    vi.stubEnv("APPLE_IAP_KEY", ""); expect(await send()).toBe(503); vi.doUnmock("../lib/billing/apple/record");
  });
  it("lets only the timer start the daily check", async () => {
    signedIn({}); vi.stubEnv("NOTICES_JOB_SECRET", "s".repeat(32)); const { POST } = await import("../app/api/ops/apple/route");
    expect((await POST(post("/api/ops/apple", {}))).status).toBe(404); expect((await POST(post("/api/ops/apple", {}, { authorization: `Bearer ${"t".repeat(32)}` }))).status).toBe(404);
    vi.stubEnv("APPLE_IAP_KEY", ""); expect((await POST(post("/api/ops/apple", {}, { authorization: `Bearer ${"s".repeat(32)}` }))).status).toBe(409);
  });
});
