/** Astra roll-43 Q06 and Q03, roll-44 Q02: the day's places, one run's calls, and what an accepted email leaves behind. */
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const f = vi.hoisted(() => ({ approved: false, db: null as unknown }));
vi.mock("../../lib/trust/claims", async original => ({ ...await original<typeof import("../../lib/trust/claims")>(), claimSignedOff: () => f.approved }));
vi.mock("../../lib/db", () => ({ getDb: () => f.db }));
import { POST as events } from "../../app/api/notices/events/route";
import { ackDeadline } from "../../lib/notices/ack-deadline";
import { recoverCancellations } from "../../lib/notices/cancellation-recovery";
import { deliveryEvent } from "../../lib/notices/events";
import { runNotices } from "../../lib/notices/job";
import { alertOwner } from "../../lib/notices/owner-alert";
import { resendSender, SendFailed, type EmailMessage, type EmailSender } from "../../lib/notices/provider";
import { RequestBudget, RUN_REQUESTS } from "../../lib/notices/request-budget";

const NOW = new Date("2027-12-20T12:00:00Z"); const USER = "0b7e3c1a-9a4f-4c4e-8f6a-2d3e4f5a6b7c";
const options = { origin: "https://keepwise.test", now: NOW, dryRun: false, env: { NOTICES_TOKEN_SECRET: "s".repeat(40) } };
const reminder = (i: number, over = {}) => ({ user_id: USER, email: `p${i}@example.test`, plan: "family-year", renews_at: "2027-12-23T09:00:00Z",
  kind: "renewal_late", key: `sub${i}:x`, contract_made: "2026-12-23T09:00:00Z", anchor_at: null, ...over });
const ack = (i: number, hoursAgo = 1, over = {}) => ({ user_id: USER, email: `a${i}@example.test`, key: `ack${i}`, action: "end-now", ends_at: NOW.toISOString(),
  past_due: false, amount_pence: null, notified_at: new Date(NOW.getTime() - hoursAgo * 3_600_000).toISOString(), channel: "account", ...over });
const failedPayment = { user_id: USER, email: "d@example.test", plan: "family-year", renewed_at: "2027-12-19T09:00:00Z", key: "sub:p" };
type Answer = { data: unknown; error: { message: string } | null };
function world(lists: Record<string, unknown[]>, answer: (name: string, args: Record<string, unknown>) => Answer | void = () => {}, used = 0) {
  const calls: { name: string; args: Record<string, unknown> }[] = []; const sent: EmailMessage[] = []; let ids = 0; let reads = 0;
  const db = { from: () => { reads++; return { select: () => ({ eq: () => ({ not: () => ({ count: used, error: null }) }), is: () => ({ data: [], error: null }) }) }; },
    rpc: async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      return answer(name, args) ?? (name === "kwn_claim" ? { data: [{ id: `c${++ids}`, claim: "t", basis_at: args.at, words: args.new_words, capped: false, placed: true }], error: null }
        : ["kwn_finish", "kwn_support_place"].includes(name) ? { data: true, error: null } : { data: lists[name] ?? [], error: null });
    } };
  const sender: EmailSender = { name: "outbox", identity: "one", async send(m) { sent.push(m); return { id: `em_${sent.length}` }; } };
  return { db: db as never, calls, sent, sender, names: (name: string) => calls.filter((c) => c.name === name), total: () => calls.length + reads };
}
beforeEach(() => { f.approved = false; vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("one key never carries two emails", () => {
  const earlier = "2027-12-20T10:00:00.000Z";
  const again = (words: unknown) => (name: string) => name === "kwn_claim" ? { data: [{ id: "c1", claim: "t", basis_at: earlier, words, capped: false, placed: false }], error: null }
    : name === "kwn_reword" ? { data: "moved", error: null } : undefined;
  it("a retry gets a new key when the sender or reply address changed, or nobody knows the first words", async () => {
    vi.setSystemTime(new Date(earlier));
    const first = world({ kwn_due_renewals: [reminder(1)] }); await runNotices(first.db, first.sender, { ...options, now: new Date(earlier) });
    const words = first.names("kwn_claim")[0].args.new_words; vi.setSystemTime(NOW);
    const key = async (known: unknown, identity: string) => {
      const w = world({ kwn_due_renewals: [reminder(1)] }, again(known)); await runNotices(w.db, { ...w.sender, identity }, options);
      return w.sent[0].idempotencyKey;
    };
    expect(await key(words, "one")).toBe(`c1:${Date.parse(earlier)}`);
    expect(await key(words, "two")).toBe(`c1:${NOW.getTime()}`);
    expect(await key(null, "one")).toBe(`c1:${NOW.getTime()}`);
  });
  it("the sender's identity is the from and reply addresses, and every request names itself", async () => {
    const fetcher = vi.fn(async () => Response.json({ id: "em_1" }));
    const make = (from: string, replyTo?: string) => resendSender({ from, replyTo, apiKey: "re_12345678" }, fetcher as never);
    expect(new Set([make("a@k.test").identity, make("b@k.test").identity, make("a@k.test", "r@k.test").identity]).size).toBe(3);
    const w = world({ kwn_due_renewals: [reminder(1)] }); await runNotices(w.db, make("a@k.test"), options);
    const [, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body)).tags).toEqual([{ name: "send", value: "c1" }, { name: "basis", value: String(NOW.getTime()) }]);
  });
  it("new words that don't fit in the day wait, and nothing is sent", async () => {
    const w = world({ kwn_due_renewals: [reminder(1)] }, (name) => name === "kwn_reword" ? { data: "capped", error: null } : again(null)(name));
    const report = await runNotices(w.db, w.sender, options);
    expect(w.sent).toHaveLength(0);
    expect(report).toMatchObject({ skipped: { capped: 1 }, failed: { renewal_late: 0 }, backlog: { renewal_late: 1 } });
  });
});

describe("optional emails", () => {
  it("the declined-payment email waits like the opt-in ones, for a list that can't be read and for half the day", async () => {
    f.approved = true;
    const lists = { kwn_due_payment_failed: [failedPayment], kwn_due_renewals: [reminder(1)] };
    const w = world(lists, (name) => name === "kwn_due_acks" ? { data: null, error: { message: "down" } } : undefined);
    const report = await runNotices(w.db, w.sender, options);
    expect(w.sent.map((m) => m.to)).toEqual(["p1@example.test"]); expect(report.backlog.payment_failed).toBe(1);
    const late = world(lists, undefined, 44);
    const second = await runNotices(late.db, { ...late.sender, name: "resend" }, options);
    expect(late.sent.map((m) => m.to)).toEqual(["p1@example.test"]); expect(second.backlog.payment_failed).toBe(1);
    const free = world(lists); await runNotices(free.db, { ...free.sender, name: "resend" }, options);
    expect(free.names("kwn_claim").map((c) => c.args.day_cap)).toEqual([90, 45]);
    expect(free.sent.at(-1)!.headers).toBeUndefined();
  });
});

describe("the day's places", () => {
  it("a broken address takes none, and a refusal gives its own back within the same run", async () => {
    const w = world({ kwn_due_renewals: [reminder(1, { email: "broken" }), reminder(2), reminder(3)] }, undefined, 89);
    const send = vi.fn().mockRejectedValueOnce(new SendFailed("status_422", false)).mockResolvedValue({ id: "em" });
    const report = await runNotices(w.db, { ...w.sender, name: "resend", send }, options);
    expect(w.names("kwn_claim").map((c) => c.args.send_key)).toEqual(["sub2:x", "sub3:x"]);
    expect(report).toMatchObject({ sent: { renewal_late: 1 }, failed: { renewal_late: 2 } });
    expect(report.exceptions).toContainEqual(expect.objectContaining({ key: "sub1:x", reason: "badRecord" }));
  });
  it("keeps the place of an email that may have gone", async () => {
    const w = world({ kwn_due_renewals: [reminder(2), reminder(3)] }, undefined, 89);
    const send = vi.fn().mockRejectedValueOnce(new SendFailed("status_500", true)).mockResolvedValue({ id: "em" });
    expect((await runNotices(w.db, { ...w.sender, name: "resend", send }, options)).skipped.capped).toBe(1);
    expect(send).toHaveBeenCalledOnce();
  });
  it("says when the provider refused everything", async () => {
    const w = world({ kwn_due_renewals: [reminder(1), reminder(2)] });
    const report = await runNotices(w.db, { ...w.sender, send: async () => { throw new SendFailed("status_429", true); } }, options);
    expect(report.providerRefused).toBe("status_429");
  });
  it.each(["status_503", "network"])("fails the run in an outage (%s), and not once anything has gone (Astra roll-96 Q04 J01-2)", async (reason) => {
    const due = { kwn_due_renewals: [reminder(1), reminder(2)] }; const send = vi.fn().mockRejectedValueOnce(new SendFailed(reason, true)).mockResolvedValue({ id: "em" });
    const none = world(due); const some = world(due);
    expect((await runNotices(none.db, { ...none.sender, send: async () => { throw new SendFailed(reason, true); } }, options)).providerRefused).toBe(reason);
    expect((await runNotices(some.db, { ...some.sender, send }, options)).providerRefused).toBeUndefined();
  });
  it("says so when the sender breaks in a way we don't know, and only when nothing had gone (roll-106 Q04 J01-5)", async () => {
    const due = { kwn_due_renewals: [reminder(1), reminder(2)] }; const none = world(due); const some = world(due);
    expect((await runNotices(none.db, { ...none.sender, send: async () => { throw new TypeError("broken"); } }, options)).providerRefused).toBe("unexpected");
    expect((await runNotices(some.db, { ...some.sender, send: vi.fn().mockResolvedValueOnce({ id: "em" }).mockRejectedValue(new TypeError("broken")) }, options)).providerRefused).toBeUndefined();
  });
  it("fails the cancellation run too, once the money has been dealt with (roll-106 Q04 J01-5)", async () => {
    const w = world({ kwn_due_acks: [ack(1)] });
    await expect(recoverCancellations(w.db, { ...w.sender, send: async () => { throw new SendFailed("status_503", true); } }, options.origin, NOW, false)).rejects.toThrow("cancellation_sender_unavailable");
    expect(w.names("kws_gift_refund_work")).toHaveLength(1);
  });
});

describe("a list that isn't a list", () => {
  it.each([null, undefined, {}])("%s is a fault, never an empty list", async (data) => {
    const w = world({}, (name) => name === "kwn_due_renewals" ? { data, error: null } : undefined);
    const report = await runNotices(w.db, w.sender, options);
    expect(report.exceptions).toEqual([expect.objectContaining({ kind: "renewal_late", key: "list-unreadable" })]);
    const missed = world({}, (name) => name === "kwn_note_missed" ? { data, error: null } : undefined);
    await expect(alertOwner(missed.db, missed.sender, report, NOW)).rejects.toThrow("notices_kwn_note_missed");
  });
});

describe("the deadline of a cancellation record", () => {
  it("is 24 hours, or the third working day after a letter", () => {
    expect(ackDeadline("account", NOW).toISOString()).toBe("2027-12-21T12:00:00.000Z");
    // Friday 24 December 2027. Christmas is a Saturday, so Monday and Tuesday are holidays: Wednesday to Friday.
    expect(ackDeadline("post", new Date("2027-12-24T12:00:00Z")).toISOString()).toBe("2028-01-01T00:00:00.000Z");
  });
  it("puts one close to it before everything else, and reports one that is close or past", async () => {
    const paid = { user_id: USER, email: "new@example.test", key: "in_1", plan: "family-year", amount_pence: 9900, paid_at: NOW.toISOString(), renews_at: "2028-12-20T12:00:00Z",
      contract_made: NOW.toISOString(), dispatched_at: null, cancel_info_at: null, info_duty_met: null, refunded: false, membership: "renews", membership_until: null, upgrade_family_end: null, start_wording: null, start_requested_at: null };
    const lists = { kwn_due_confirmations: [paid], kwn_due_acks: [ack(1, 1), ack(2, 20), ack(3, 25)] };
    const w = world(lists); const report = await runNotices(w.db, w.sender, options);
    expect(w.sent.map((m) => m.to)).toEqual(["a2@example.test", "a3@example.test", "new@example.test", "a1@example.test"]);
    expect(report.exceptions).toEqual([{ kind: "acknowledgement", key: "ack3", lastSafeDay: "2027-12-20", reason: "sentLate" }]);
    const full = await runNotices(world(lists, undefined, 90).db, { ...w.sender, name: "resend" }, options);
    expect(full.exceptions.filter((e) => e.kind === "acknowledgement").map((e) => [e.key, e.reason])).toEqual([["ack2", "capped"], ["ack3", "capped"]]);
  });
});

describe("one run's calls", () => {
  it("go only to Stripe, Apple and the email sender (roll-83 Q02 J01-7)", async () => {
    const budget = new RequestBudget(); const asked = vi.fn(async () => new Response("ok")); const send = budget.fetch(asked);
    for (const to of ["https://api.stripe.com/v1/refunds", "https://api.storekit.apple.com/x", "https://api.storekit-sandbox.apple.com/x", "https://api.resend.com/emails"]) await send(to);
    expect(asked).toHaveBeenCalledTimes(4);
    for (const to of ["https://api.stripe.com.example.test/v1", "http://api.stripe.com/v1", "https://example.test", "/api/x"]) await expect(send(to), to).rejects.toThrow("unexpected_destination");
    await expect(send(new Request("https://example.test/"))).rejects.toThrow("unexpected_destination");
    expect(asked).toHaveBeenCalledTimes(4); expect(budget.used).toBe(9);
  });
  it("never pass the host's limit, and a queue that can't be taken yet doesn't use them up", async () => {
    const many = Array.from({ length: 60 }, (_, i) => reminder(i)); const budget = new RequestBudget();
    const w = world({ kwn_due_renewals: many }, (name) => name === "kwn_not_ready" ? { data: many.slice(0, 50).map((r) => ({ kind: r.kind, key: r.key })), error: null } : undefined);
    const report = await runNotices(budget.db(w.db), w.sender, { ...options, budget });
    expect(w.sent.map((m) => m.to)[0]).toBe("p50@example.test"); expect(w.sent.length).toBeGreaterThan(5);
    expect(report.skipped.claimed).toBe(50);
    expect(w.total() + w.sent.length).toBe(budget.used); expect(budget.used).toBeLessThanOrEqual(RUN_REQUESTS);
  });
  it("a claim that is refused counts too", async () => {
    const budget = new RequestBudget(); const w = world({ kwn_due_renewals: Array.from({ length: 80 }, (_, i) => reminder(i)) }, (name) => name === "kwn_claim" ? { data: [], error: null } : undefined);
    const report = await runNotices(budget.db(w.db), w.sender, { ...options, budget });
    expect(budget.used).toBeLessThanOrEqual(RUN_REQUESTS); expect(report.skipped.batched).toBeGreaterThan(0);
  });
  it("the cancellation run leaves room for refunds behind a long queue of records, and starts further along each time", async () => {
    const work = Array.from({ length: 4 }, (_, i) => ({ key: `case${i}`, user_id: `u${i}`, subscription_id: `s${i}`, action: "end-now", invoice_id: null, notified_at: NOW.toISOString(),
      channel: "account", billing_pending: true, check_end: false, retry_unconfirmed: false, ack_state: "delivered" }));
    const first = async (now: Date) => {
      const seen: string[] = [];
      const w = world({ kwn_due_acks: Array.from({ length: 40 }, (_, i) => ack(i)), kwn_cancellation_work: work });
      const inner = w.db as unknown as { from: (t: string) => unknown };
      const from = inner.from; inner.from = (table: string) => table === "billing_subscriptions"
        ? { select: () => ({ eq: (_: string, id: string) => { seen.push(id); throw new Error("down"); } }) } : from(table);
      const result = await recoverCancellations(w.db, w.sender, options.origin, now, false);
      expect(w.sent.filter((m) => m.to.startsWith("a")).length).toBeGreaterThan(1);
      expect(w.total() + w.sent.length).toBeLessThanOrEqual(RUN_REQUESTS);
      expect(result.needsSupport).toBe(4);
      return seen[0];
    };
    expect(await first(NOW)).not.toBe(await first(new Date(NOW.getTime() + 5 * 60_000)));
  });
  it("starts no outside call once only the last ones are left, so what was done can still be recorded", async () => {
    const budget = new RequestBudget(5); const fetcher = vi.fn(async () => new Response("{}")); const get = budget.fetch(fetcher as never, 2);
    for (let i = 0; i < 3; i++) await get("https://api.stripe.com/");
    await expect(get("https://api.stripe.com/")).rejects.toThrow("requests_spent");
    expect(fetcher).toHaveBeenCalledTimes(3); expect(budget.used).toBe(3); expect(budget.room(2)).toBe(true);
  });
  it("sends nothing on to another place, and says so when it is asked to (roll-102)", async () => {
    for (const status of [301, 307, 308]) {
      const fetcher = vi.fn(async (..._: unknown[]) => new Response(null, { status, headers: { location: "https://elsewhere.example/" } })); const get = new RequestBudget(5).fetch(fetcher as never);
      await expect(get("https://api.resend.com/emails", { method: "POST", body: "a@b.example" })).rejects.toThrow("unexpected_destination");
      expect(fetcher).toHaveBeenCalledTimes(1); expect(fetcher.mock.calls[0][1]).toMatchObject({ redirect: "manual" });
    }
  });
  it("counts support's own email", async () => {
    const failing = { kwn_cancellation_work: [{ key: "case", user_id: "u", subscription_id: "s", action: "cancel", invoice_id: null, notified_at: NOW.toISOString(), channel: "account",
      billing_pending: false, check_end: true, retry_unconfirmed: false, ack_state: "delivered" }] };
    const spend = vi.spyOn(RequestBudget.prototype, "spend"); const w = world(failing);
    await recoverCancellations(w.db, w.sender, options.origin, NOW, false);
    expect(w.sent.map((m) => m.to)).toEqual(["hello@keepwise.uk"]); expect(spend).toHaveBeenCalledTimes(w.total() + 1);
  });
  it("support's emails have their own few places, and say when they are gone", async () => {
    const failing = { kwn_cancellation_work: [{ key: "case", user_id: "u", subscription_id: "s", action: "cancel", invoice_id: null, notified_at: NOW.toISOString(), channel: "account",
      billing_pending: false, check_end: true, retry_unconfirmed: false, ack_state: "delivered" }] };
    const w = world(failing, (name) => name === "kwn_support_place" ? { data: false, error: null } : undefined);
    const result = await recoverCancellations(w.db, { ...w.sender, name: "resend" }, options.origin, NOW, false);
    expect(result).toMatchObject({ needsSupport: 1, supportEmail: "limit" }); expect(w.sent).toHaveLength(0);
    expect(w.names("kwn_support_place")[0].args.most).toBe(4);
  });
});

describe("the provider's own event", () => {
  const body = (tags: unknown) => JSON.stringify({ type: "email.delivered", created_at: "2027-12-20T11:59:00.000Z", data: { email_id: "em_9", tags } });
  const tags = { send: "11111111-2222-4333-8444-555555555555", basis: "1829304000000" };
  it("names the request, as a map or as a list, and ignores anything else", () => {
    expect(deliveryEvent(body(tags))!.request).toEqual({ send: tags.send, basis: 1829304000000 });
    expect(deliveryEvent(body(Object.entries(tags).map(([name, value]) => ({ name, value }))))!.request).toEqual({ send: tags.send, basis: 1829304000000 });
    for (const bad of [undefined, null, "x", {}, { ...tags, send: "x" }, { ...tags, basis: "1e3" }, [null]]) expect(deliveryEvent(body(bad))).not.toHaveProperty("request");
  });
  it("records the acceptance before the delivery, and asks to be told again when it can't", async () => {
    const secret = `whsec_${Buffer.from("k".repeat(24)).toString("base64")}`; vi.stubEnv("RESEND_WEBHOOK_SECRET", secret);
    const post = (db: unknown) => { f.db = db; const text = body(tags); const at = String(Math.floor(NOW.getTime() / 1000));
      const signature = `v1,${createHmac("sha256", Buffer.from(secret.slice(6), "base64")).update(`m.${at}.${text}`).digest("base64")}`;
      return events(new Request("https://keepwise.test/api/notices/events", { method: "POST", body: text, headers: { "svix-id": "m", "svix-timestamp": at, "svix-signature": signature } })); };
    const names: string[] = [];
    expect((await post({ rpc: async (name: string) => { names.push(name); return { data: true, error: null }; } })).status).toBe(200);
    expect(names).toEqual(["kwn_accepted", "kwn_delivery_event"]);
    expect((await post({ rpc: async (name: string) => name === "kwn_accepted" ? { data: null, error: null } : { data: true, error: null } })).status).toBe(503);
  });
});
