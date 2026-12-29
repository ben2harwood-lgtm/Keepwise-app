import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectedPence } from "../lib/billing/subscription-events";
import { DEFAULT_DAILY_CAP, runNotices, type NoticeKind } from "../lib/notices/job";
import { SendFailed, type EmailSender } from "../lib/notices/provider";

const origin = "https://keepwise.example";
const day = (offset: number) => new Date(Date.UTC(2028, 6, 1 + offset, 7));
// 00:15 on 1 July in London. Using the UTC date would move every deadline a day early.
const renewal = "2028-06-30T23:15:00Z";
const keys = Array.from({ length: 300 }, (_, i) => "sub" + i);
const member = (key: string) => ({ key, user_id: key, email: `${key}@example.test`, plan: "family-year",
  contract_made: "2027-07-01T00:00:00Z", renews_at: renewal });
const purchase = (key: string, now: Date) => ({ ...member(key), paid_at: now.toISOString(),
  amount_pence: expectedPence("family-year"), renews_at: "2029-07-01T00:00:00Z" });
const purchases = (d: number) => {
  const paid = new Date(day(d).getTime() - 15 * 60_000);
  return ["quick", "sale", "retry"].map(key => purchase(key + d, paid));
};
const cooling = (key: string) => ({ ...member(key), renewed_at: renewal, period_end: "2029-07-01T00:00:00Z" });

// Stand in for the due RPCs and ledger. Acceptances consume quota even while delivery is pending.
function ledger(holdDelivery?: string) {
  const accepted = new Map<string, number>();
  const delivered = new Map<string, number>();
  const attempts: { id: string; at: number }[] = [];
  const due = { bought: [] as ReturnType<typeof purchase>[], renewals: [] as (ReturnType<typeof member> & { kind: NoticeKind })[],
    cooling: [] as ReturnType<typeof cooling>[] };
  let offset = 0;
  function deliver(id: string) {
    expect(accepted.has(id)).toBe(true);
    delivered.set(id, offset);
  }
  const db = {
    from(table: string) {
      expect(table).toBe("notice_places");
      return { select: () => ({ eq: (column: string, since: string) => {
        expect(column).toBe("day");
        expect(since).toBe(day(offset).toISOString().slice(0, 10));
        return { not: (...left: string[]) => { expect(left).toEqual(["request", "like", "support:%"]);
          return { count: [...accepted.values()].filter(d => d === offset).length, error: null }; } };
      } }) };
    },
    async rpc(name: string, args: Record<string, string>) {
      switch (name) {
        case "kwn_not_ready": return { data: [] };
        case "kwn_renewal_support": return { data: [] };
        case "kwn_late_receipts": return { data: [] };
        case "kwn_due_acks": return { data: [] };
        case "kwn_due_gift_confirmations": return { data: [] };
        case "kwn_due_confirmations": return { data: due.bought.filter(r => !accepted.has("purchase_confirmation/" + r.key)) };
        case "kwn_due_renewals":
          expect(args).toEqual({ at: expect.any(String) });
          return { data: due.renewals.filter(r => !accepted.has(r.kind + "/" + r.key)) };
        case "kwn_due_cooling_off":
          expect(args.within_days).toBe(400);
          return { data: due.cooling.filter(r => !accepted.has("cooling_off/" + r.key)) };
        case "kwn_due_optin": return { data: [] };
        // Read only once the declined-payment wording is approved: no renewal here was declined, so none are due.
        case "kwn_due_payment_failed": return { data: [] };
        case "kwn_claim": return { data: [{ id: args.what + "/" + args.send_key, basis_at: args.at }] };
        case "kwn_finish":
          if (args.outcome === "sent") accepted.set(args.provider, offset);
          return { data: true };
        case "kwn_delivery_event":
          if (args.event === "delivered") deliver(args.provider);
          return { data: null };
        default: throw new Error(name);
      }
    },
  };
  const refused = new Set<string>();
  const sender: EmailSender = { name: "resend", async send(message) {
    const id = message.idempotencyKey.split(":")[0];
    attempts.push({ id, at: Date.now() });
    const refuseOnce = id.startsWith("purchase_confirmation/retry") ||
      (offset === -30 && id === "renewal_early/sub0") || (offset === 0 && id === "cooling_off/sub0");
    if (refuseOnce && !refused.has(id)) {
      refused.add(id);
      throw new SendFailed("status_422", false);
    }
    if (offset === -7 && attempts.length === 10) throw new SendFailed("status_429", true);
    return { id, delivered: id !== holdDelivery };
  } };
  async function run(d: number, options: { dryRun?: boolean; only?: "confirmations"; cap?: number } = {}, minutes = 0) {
    offset = d;
    attempts.length = 0;
    const now = day(d);
    now.setUTCMinutes(options.only ? -15 : minutes);
    vi.setSystemTime(now);
    const result = runNotices(db as never, sender, { origin, now, dryRun: false, ...options });
    await vi.runAllTimersAsync();
    return result;
  }
  return { run, attempts, accepted, delivered, deliver, due };
}

describe("renewal capacity", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("orders shuffled work by last safe UK day, with immediate notices and final reminders first on ties", async () => {
    const { due, run, attempts } = ledger();
    due.bought = [purchase("sale", day(0))];
    due.cooling = [cooling("renewed")];
    due.renewals = [
      { ...member("early"), kind: "renewal_early", renews_at: day(30).toISOString() },
      { ...member("lastEarly"), kind: "renewal_early", renews_at: day(8).toISOString() },
      { ...member("later"), kind: "renewal_late", renews_at: day(6).toISOString() },
      { ...member("monthly"), kind: "renewal_monthly", plan: "family-month", renews_at: day(4).toISOString() },
      { ...member("lastFinal"), kind: "renewal_late", renews_at: day(3).toISOString() },
    ];
    const report = await run(0, { cap: 3 });
    expect(attempts.map(a => a.id)).toEqual(["purchase_confirmation/sale", "cooling_off/renewed", "renewal_late/lastFinal"]);
    expect(report.exceptions).toEqual([{ kind: "renewal_early", key: "lastEarly", lastSafeDay: "2028-07-01", reason: "capped" }]);
    await run(0);
    expect(attempts.map(a => a.id)).toEqual(["renewal_early/lastEarly", "renewal_monthly/monthly", "renewal_late/later", "renewal_early/early"]);
  });

  it("lists both the rate-limited attempt and unattempted last-day reminders when Resend stops the run", async () => {
    const { due, run, attempts } = ledger();
    due.renewals = Array.from({ length: 12 }, (_, i) =>
      ({ ...member("sub" + i), kind: "renewal_late", renews_at: day(-4).toISOString() }));
    const report = await run(-7);
    expect(attempts).toHaveLength(10);
    expect(report.backlog.renewal_late).toBe(3);
    expect(report.exceptions).toEqual(["sub9", "sub10", "sub11"].map(key => ({
      kind: "renewal_late", key, lastSafeDay: "2028-06-24", reason: key === "sub9" ? "failed" : "providerStopped",
    })));
  });

  it("keeps a missed deadline visible even when the dry run has room for recovery", async () => {
    const { due, run, attempts } = ledger();
    due.cooling = [cooling("late")];
    const dry = await run(1, { dryRun: true });
    expect(dry.backlog.cooling_off).toBe(0);
    expect(dry.exceptions).toEqual([{ kind: "cooling_off", key: "late", lastSafeDay: "2028-07-01", reason: "overdue" }]);
    expect(attempts).toHaveLength(0);
  });

  it.each([
    ["renewal_early", -8, "2028-06-23"],
    ["renewal_late", -3, "2028-06-28"],
    ["renewal_monthly", -3, "2028-06-28"],
  ] as const)("flags the 210 excess %s reminders only from the last safe UK day", async (kind, last, lastSafeDay) => {
    const { due, run, attempts } = ledger();
    due.renewals = keys.map(key => ({ ...member(key), kind, plan: kind === "renewal_monthly" ? "family-month" : "family-year" }));
    const before = await run(last - 1, { dryRun: true });
    expect(before.backlog[kind]).toBe(210);
    expect(before.exceptions).toEqual([]);
    const onDeadline = await run(last, { dryRun: true });
    expect(onDeadline.exceptions).toEqual(keys.slice(90).map(key => ({ kind, key, lastSafeDay, reason: "capped" })));
    expect(attempts).toHaveLength(0);
  });

  it("delivers 300 eligible monthly reminders by their last safe day despite competing confirmations and a 429", async () => {
    const { due, run, accepted, delivered } = ledger();
    due.renewals = keys.map(key => ({ ...member(key), kind: "renewal_monthly", plan: "family-month" }));
    for (let d = -7; d < 0; d++) {
      due.bought = purchases(d);
      expect((await run(d, { only: "confirmations" })).sent.purchase_confirmation).toBe(2);
      const report = await run(d);
      expect(report.sent.purchase_confirmation).toBe(1);
      expect([...accepted.values()].filter(a => a === d).length).toBeLessThanOrEqual(90);
      if (d === -7) {
        expect(report.failed.renewal_monthly).toBe(1);
        expect(report.backlog.renewal_monthly).toBe(292);
      }
      expect(report.exceptions).toEqual([]);
    }
    for (const key of keys) expect(delivered.get("renewal_monthly/" + key)).toBeLessThanOrEqual(-3);
  });

  it("rehearses a deputy taking over the 213 exceptions with hypothetical same-day capacity", async () => {
    const held = "cooling_off/sub0";
    const { due, run, attempts, accepted, delivered, deliver } = ledger(held);
    due.cooling = keys.map(cooling);
    due.bought = purchases(0);
    await run(0, { only: "confirmations" });
    const first = await run(0);
    const handover = first.exceptions.map(e => e.kind + "/" + e.key);
    expect(handover).toHaveLength(213);
    expect(first.failed.cooling_off).toBe(1);
    expect(first.skipped.capped).toBe(212);
    // The refused one used no place, so another went instead.
    expect(accepted.size).toBe(90);

    // After the refusal's backoff, rerunning alone still leaves 213. Only the fixture has extra slots.
    const check = await run(0, { dryRun: true }, 15);
    expect(check.backlog.cooling_off).toBe(213);
    expect(attempts).toHaveLength(0);
    const cap = 303;
    expect((await run(0, { dryRun: true, cap }, 15)).exceptions).toEqual([]);
    const recovery = await run(0, { cap }, 15);
    expect(attempts.map(a => a.id)).toEqual(handover);
    for (let i = 1; i < attempts.length; i++) expect(attempts[i].at - attempts[i - 1].at).toBeGreaterThanOrEqual(125);
    expect(recovery.exceptions).toEqual([]);
    expect(recovery.backlog.cooling_off).toBe(0);
    expect(accepted.size).toBe(303);
    expect(handover.filter(id => !delivered.has(id))).toEqual([held]);
    expect((await run(0, { cap }, 30)).due.cooling_off).toBe(0);
    expect(attempts).toHaveLength(0);
    // Simulate the outstanding delivery event. Neither a clean report nor acceptance closes the case.
    deliver(held);
    for (const key of keys) expect(delivered.get("cooling_off/" + key)).toBe(0);
    expect(delivered.size).toBe(303);
  });

  it("accounts for every notice for 300 simultaneous renewals, including retries and competing purchases", async () => {
    expect(DEFAULT_DAILY_CAP).toBe(90);
    const { due, run, attempts, accepted, delivered } = ledger();
    const missed = new Set<string>();
    for (let d = -30; d <= 3; d++) {
      // Mirror the mutually exclusive UK windows in kwn_due_renewals and the post-renewal lookback.
      due.renewals = d < 0 ? keys.map(key => ({ ...member(key), kind: d < -7 ? "renewal_early" : "renewal_late" })) : [];
      due.cooling = d >= 0 ? keys.map(cooling) : [];
      due.bought = purchases(d);
      const quick = await run(d, { only: "confirmations" });
      expect(quick.sent.purchase_confirmation).toBe(2);
      expect(quick.exceptions).toEqual([{ kind: "purchase_confirmation", key: "retry" + d,
        lastSafeDay: day(d).toISOString().slice(0, 10), reason: "failed" }]);
      if (d === 0) {
        const dry = await run(d, { dryRun: true });
        expect(attempts).toHaveLength(0);
        expect(dry.due.cooling_off).toBe(300);
        expect(dry.backlog.cooling_off).toBe(213);
        expect(dry.exceptions).toHaveLength(213);
        expect(accepted.size).toBe(600 + 30 * 3 + 2);
      }
      const report = await run(d);
      expect([...accepted.values()].filter(a => a === d).length).toBeLessThanOrEqual(90);
      for (let i = 1; i < attempts.length; i++) expect(attempts[i].at - attempts[i - 1].at).toBeGreaterThanOrEqual(100);
      expect(report.sent.purchase_confirmation).toBe(1);
      for (const row of due.bought) expect(delivered.get("purchase_confirmation/" + row.key)).toBe(d);
      if (d === -30) expect(report.failed.renewal_early).toBe(1);
      if (d === -7) {
        expect(attempts).toHaveLength(10);
        expect(report.failed.renewal_late).toBe(1);
        expect(report.backlog.renewal_late).toBe(292);
      }
      if (d < 0) expect(report.exceptions).toEqual([]);
      if (d > 0) expect(report.exceptions.filter(e => e.reason === "sentLate")).toHaveLength(report.sent.cooling_off);
      for (const e of report.exceptions) {
        if (d === 0) missed.add(e.key);
        if (e.reason === "sentLate") {
          expect(e.lastSafeDay).toBe("2028-07-01");
          expect(delivered.get("cooling_off/" + e.key)).toBe(d);
          expect(missed.delete(e.key)).toBe(true);
        }
      }
      if (d === 0) {
        expect(report.sent.cooling_off).toBe(87);
        expect(report.backlog.cooling_off).toBe(213);
        expect(missed.size).toBe(213);
        expect(report.exceptions).toEqual(keys.filter(key => !accepted.has("cooling_off/" + key)).map(key =>
          ({ kind: "cooling_off", key, lastSafeDay: "2028-07-01", reason: key === "sub0" ? "failed" : "capped" })));
        expect(JSON.stringify(report)).not.toContain("@example.test");
      }
    }
    for (const key of keys) {
      expect(accepted.get("renewal_early/" + key)).toBeLessThanOrEqual(-8);
      expect(accepted.get("renewal_late/" + key)).toBeLessThanOrEqual(-3);
      expect(accepted.get("cooling_off/" + key)).toBeLessThanOrEqual(3);
      expect(delivered.get("renewal_early/" + key)).toBeLessThanOrEqual(-8);
      expect(delivered.get("renewal_late/" + key)).toBeLessThanOrEqual(-3);
    }
    expect(missed.size).toBe(0);
    expect(delivered.size).toBe(900 + 34 * 3);
    expect(accepted.size).toBe(900 + 34 * 3);
  }, 20_000);
});
