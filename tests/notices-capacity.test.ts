import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expectedPence } from "../lib/billing/subscription-events";
import { DEFAULT_DAILY_CAP, runNotices, type NoticeKind } from "../lib/notices/job";
import { SendFailed, type EmailSender } from "../lib/notices/provider";

const origin = "https://keepwise.example";
const day = (offset: number) => new Date(Date.UTC(2028, 6, 1 + offset, 7));
// 00:15 on 1 July in London. Using the UTC date would move every deadline a day early.
const renewal = "2028-06-30T23:15:00Z";
const member = (key: string) => ({ key, user_id: key, email: `${key}@example.test`, plan: "standard-year",
  contract_made: "2027-07-01T00:00:00Z", renews_at: renewal });
const purchase = (key: string, now: Date) => ({ ...member(key), paid_at: now.toISOString(),
  amount_pence: expectedPence("standard-year", false), renews_at: "2029-07-01T00:00:00Z" });
const cooling = (key: string) => ({ ...member(key), renewed_at: renewal, period_end: "2029-07-01T00:00:00Z" });

// Stand in for the due RPCs and ledger. A refused attempt stays due. An accepted one gets a delivery event.
function ledger() {
  const accepted = new Map<string, number>();
  const attempts: { id: string; at: number }[] = [];
  const due = { bought: [] as ReturnType<typeof purchase>[], renewals: [] as (ReturnType<typeof member> & { kind: NoticeKind })[],
    cooling: [] as ReturnType<typeof cooling>[] };
  let offset = 0;
  const db = {
    from(table: string) {
      expect(table).toBe("notice_deliveries");
      return { select: () => ({ gte: (column: string, since: string) => {
        expect(column).toBe("accepted_at");
        expect(since).toBe(day(offset).toISOString().slice(0, 10) + "T00:00:00.000Z");
        return { count: [...accepted.values()].filter(d => d === offset).length, error: null };
      } }) };
    },
    async rpc(name: string, args: Record<string, string>) {
      switch (name) {
        case "kwn_renewal_support": return { data: [] };
        case "kwn_due_acks": return { data: [] };
        case "kwn_due_confirmations": return { data: due.bought.filter(r => !accepted.has("purchase_confirmation/" + r.key)) };
        case "kwn_due_renewals":
          expect(args).toMatchObject({ early_days: 30, late_days: 7, retry_days: 4 });
          return { data: due.renewals.filter(r => !accepted.has(r.kind + "/" + r.key)) };
        case "kwn_due_cooling_off":
          expect(args.within_days).toBe(400);
          return { data: due.cooling.filter(r => !accepted.has("cooling_off/" + r.key)) };
        case "kwn_due_optin": return { data: [] };
        case "kwn_claim": return { data: [{ id: args.what + "/" + args.send_key, basis_at: args.at }] };
        case "kwn_finish": return { data: null };
        case "kwn_delivery_event": accepted.set(args.provider, offset); return { data: null };
        default: throw new Error(name);
      }
    },
  };
  const refused = new Set<string>();
  const sender: EmailSender = { name: "resend", async send(message) {
    const id = message.idempotencyKey.split(":")[0];
    attempts.push({ id, at: Date.now() });
    if (id.startsWith("purchase_confirmation/retry") && !refused.has(id)) {
      refused.add(id);
      throw new SendFailed("status_422", false);
    }
    if (offset === -7 && attempts.length === 10) throw new SendFailed("status_429", true);
    if ((offset === -30 && id === "renewal_early/sub0") || (offset === 0 && id === "cooling_off/sub0"))
      throw new SendFailed("status_422", false);
    return { id, delivered: true };
  } };
  async function run(d: number, options: { dryRun?: boolean; only?: "confirmations"; cap?: number } = {}) {
    offset = d;
    attempts.length = 0;
    const now = day(d);
    if (options.only) now.setUTCMinutes(-15);
    vi.setSystemTime(now);
    const result = runNotices(db as never, sender, { origin, now, dryRun: false, ...options });
    await vi.runAllTimersAsync();
    return result;
  }
  return { run, attempts, accepted, due };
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
      { ...member("lastEarly"), kind: "renewal_early", renews_at: day(26).toISOString() },
      { ...member("later"), kind: "renewal_late", renews_at: day(6).toISOString() },
      { ...member("monthly"), kind: "renewal_monthly", plan: "standard-month", renews_at: day(4).toISOString() },
      { ...member("lastLate"), kind: "renewal_late", renews_at: day(3).toISOString() },
    ];
    const report = await run(0, { cap: 3 });
    expect(attempts.map(a => a.id)).toEqual(["purchase_confirmation/sale", "cooling_off/renewed", "renewal_late/lastLate"]);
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

  it("accounts for every notice for 300 simultaneous renewals, including retries and competing purchases", async () => {
    expect(DEFAULT_DAILY_CAP).toBe(90);
    const { due, run, attempts, accepted } = ledger();
    const keys = Array.from({ length: 300 }, (_, i) => "sub" + i);
    for (let d = -30; d <= 3; d++) {
      // Mirror the mutually exclusive UK windows in kwn_due_renewals and the post-renewal lookback.
      due.renewals = d <= -26 || (d >= -7 && d <= -3) ? keys.map(key => ({ ...member(key), kind: d < -7 ? "renewal_early" : "renewal_late" })) : [];
      due.cooling = d >= 0 ? keys.map(cooling) : [];
      const paid = new Date(day(d).getTime() - 15 * 60_000);
      due.bought = ["quick", "sale", "retry"].map(key => purchase(key + d, paid));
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
      expect(attempts.length + 2).toBeLessThanOrEqual(90);
      for (let i = 1; i < attempts.length; i++) expect(attempts[i].at - attempts[i - 1].at).toBeGreaterThanOrEqual(100);
      expect(report.sent.purchase_confirmation).toBe(1);
      if (d === -30) expect(report.failed.renewal_early).toBe(1);
      if (d === -7) {
        expect(attempts).toHaveLength(10);
        expect(report.failed.renewal_late).toBe(1);
        expect(report.backlog.renewal_late).toBe(292);
      }
      if (d < 0) expect(report.exceptions).toEqual([]);
      if (d > 0) expect(report.exceptions.filter(e => e.reason === "sentLate")).toHaveLength(report.sent.cooling_off);
      if (d === 0) {
        expect(report.sent.cooling_off).toBe(86);
        expect(report.backlog.cooling_off).toBe(214);
        expect(report.exceptions).toEqual(keys.filter(key => !accepted.has("cooling_off/" + key)).map(key =>
          ({ kind: "cooling_off", key, lastSafeDay: "2028-07-01", reason: key === "sub0" ? "failed" : "capped" })));
        expect(JSON.stringify(report)).not.toContain("@example.test");
      }
    }
    for (const key of keys) {
      expect(accepted.get("renewal_early/" + key)).toBeLessThanOrEqual(-26);
      expect(accepted.get("renewal_late/" + key)).toBeLessThanOrEqual(-3);
      expect(accepted.get("cooling_off/" + key)).toBeLessThanOrEqual(3);
    }
    expect(accepted.size).toBe(900 + 34 * 3);
  }, 20_000);
});
