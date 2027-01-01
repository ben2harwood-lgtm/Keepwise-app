import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import Page from "../app/account/delete/page";
import { POST } from "../app/auth/delete-account/route";
import { serve as middleware } from "../middleware";
import { adultTag } from "../lib/household/adult-tag";
import { freshForDeletion } from "../lib/account-erasure";
import { claimSignedOff } from "../lib/trust/claims";
import { GIFT_CODE_CHECK, GIFT_DELETED, GIFT_UNCHECKED } from "../lib/billing/gift";
import { SUBSCRIPTION_BILLING_READY } from "../lib/checkout";
import { offersAllowed } from "../lib/billing/offers";

const mocks = vi.hoisted(() => ({ db: vi.fn(), cancel: vi.fn(), process: vi.fn(), send: vi.fn(), session: vi.fn(), approved: new Set<string>(), withheld: new Set<string>() }));
// A test can approve a line (approved) or hold it back (withheld) whatever the register says, so it never depends on the register's present state.
vi.mock("../lib/trust/claims", async (original) => { const real = await original<typeof import("../lib/trust/claims")>(); return { ...real, claimSignedOff: (id: string) => !mocks.withheld.has(id) && (mocks.approved.has(id) || real.claimSignedOff(id)) }; });
vi.mock("../lib/notices/quick-send", () => ({ sendAcknowledgement: mocks.send }));
vi.mock("../lib/auth/session", () => ({ authConfigured: () => true, getAdultSession: mocks.session }));
vi.mock("../lib/db", () => ({ getDb: mocks.db }));
vi.mock("../lib/notices/acknowledgement", () => ({ requestCancellation: mocks.cancel, processCancellation: mocks.process }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: () => ({ get: () => undefined, getAll: () => [] }) }));
const origin = "https://fixture.example";
const period = "2030-06-01T23:30:00Z";
const user = { id: "adult", hasPaidPurchase: true };
const rpc = vi.fn();
let subs: Record<string, unknown>[];
let payments: Record<string, unknown>[];
/** What the gift list answers: a list (none bought, unless a test adds one) or a failed read. */
let acks: Record<string, unknown>[];
let gifts: { data: unknown[] | null; error: unknown };
beforeEach(() => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("APP_URL", origin);
  vi.stubEnv("ERASURE_RECEIPT_SECRET", "r".repeat(32));
  mocks.session.mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now()/1000), user });
  mocks.cancel.mockResolvedValue(true); mocks.process.mockResolvedValue(true); mocks.approved.clear(); mocks.withheld.clear();
  gifts = { data: [], error: null };
  // Deletion state by default, and a clear "no gifts" answer from the gift list (kws_gifts_for).
  rpc.mockImplementation(async (name: string) => name === "kws_gifts_for" ? gifts : { data: { due: null, pending: false } });
  subs = [{ id: "own", user_id: user.id, plan: "family-year", status: "active", current_period_end: period }];
  payments = []; acks = [];
  mocks.db.mockReturnValue({ rpc, from: (table: string) => ({ select: () => ({ eq: () => ({
    data: table === "billing_subscriptions" ? subs : table === "notice_acknowledgements" ? acks : payments,
    single: async () => ({ data: { auth_subject: "subject" } }),
  }) }) }) });
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
const page = async (state?: string) => renderToStaticMarkup(await Page(state ? { searchParams: Promise.resolve({ state }) } : {}));
const submit = (confirm: string, extra = {}) => POST(new NextRequest(origin + "/auth/delete-account", {
  method: "POST", headers: { origin, "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ confirm, owner: adultTag(user.id), ...extra }),
}));

for (const ua of ["Safari", "KeepWiseApp/1 (ios)", "KeepWiseApp/1 (android)"]) {
  it.each(["active", "cancelling", "paused", "unpaid", "incomplete", "past_due", "ended", "none"])(
    ua + " offers the correct deletion action for %s", async status => {
      const headers = { "user-agent": ua };
      expect(middleware(new NextRequest(origin + "/account/delete", { headers })).status).toBe(200);
      expect(middleware(new NextRequest(origin + "/auth/delete-account", { method: "POST", headers })).status).toBe(200);
      if (status === "none") {
        subs = [];
        mocks.session.mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now()/1000), user: { ...user, hasPaidPurchase: false } });
      }
      else if (status === "ended") Object.assign(subs[0], { status: "canceled", ended_at: "2025-01-01" });
      else if (status === "cancelling") subs[0].cancel_at_period_end = true;
      else subs[0].status = status;
      const html = await page();
      expect(html).not.toMatch(/£|data-kw-buy|checkout\/system/);
      if (status === "active" || status === "cancelling") {
        expect(html).toContain(status === "active" ? "set to renew" : "will not renew");
        expect(html).toContain("Delete my account when my membership ends on 2 June 2030");
        expect(html).not.toContain("Permanently delete my account");
        rpc.mockResolvedValueOnce({ data: status === "active" });
        expect((await submit("queue", { period })).headers.get("location")).toContain("state=queued");
        expect(rpc).toHaveBeenCalledWith("kwe_queue_deletion", expect.objectContaining({ adult: "adult", sub: "own", period_end: period }));
        expect(mocks.cancel).toHaveBeenCalledTimes(status === "active" ? 1 : 0);
      } else if (status === "ended" || status === "none") {
        expect(html).toContain(status === "ended" ? "membership has ended" : "no membership");
        expect(html).toContain("Permanently delete my account");
      } else {
        expect(html).toContain(status.replace("_", " "));
        expect(html).toContain("End my membership now and continue");
        expect(html).not.toContain("Permanently delete my account");
        expect((await submit("end-now")).headers.get("location")).toContain("state=ending");
        expect(mocks.cancel).toHaveBeenCalledWith(expect.anything(), "adult", expect.objectContaining({ status }), "end-now", null, expect.any(Date));
      }
    });
}

it("says it couldn't check for an unused gift when the gift list can't be read, and never calls that no gift", async () => {
  mocks.approved.add("CLM-400-174"); mocks.approved.add("CLM-400-212");
  gifts = { data: null, error: { message: "gift_unavailable" } };
  const html = await page();
  expect(html).toContain(GIFT_UNCHECKED);
  // The gift page link wherever the gift page works, on sale or not; never a price.
  expect(html.includes('href="/gift"')).toBe(SUBSCRIPTION_BILLING_READY && await offersAllowed());
  expect(html).not.toMatch(/£|checkout\/system/);
  // A clear "no gifts" answer says nothing about gifts.
  gifts = { data: [], error: null };
  const none = await page();
  expect(none).not.toContain(GIFT_UNCHECKED);
  expect(none).not.toContain('href="/gift"');
  // Held back, the unclear line shows nowhere, even when the list can't be read.
  mocks.approved.delete("CLM-400-212"); mocks.withheld.add("CLM-400-212");
  gifts = { data: null, error: { message: "gift_unavailable" } };
  expect(await page()).not.toContain(GIFT_UNCHECKED);
});

it("points to the existing fast refund and does not trust a stale date or an injected owner", async () => {
  payments = [{ subscription_id: "own", paid_at: new Date().toISOString(), cancel_info_at: new Date().toISOString() }];
  expect(await page()).toContain("14-day refund window");
  expect((await submit("queue", { period: "2031-01-01" })).headers.get("location")).toContain("state=membership");
  expect((await submit("queue", { period, adult: "other" })).headers.get("location")).toContain("state=confirm");
  expect(mocks.cancel).not.toHaveBeenCalled();
  // Only the page's own deletion-state read reaches the database; neither refused submit queues or deletes anything.
  // The page also reads the gift list once while its gift lines are approved (CLM-400-174), and never otherwise.
  expect(rpc.mock.calls.map(([name]) => name)).toEqual(["kwe_deletion_state", ...(claimSignedOff("CLM-400-174") ? ["kws_gifts_for"] : [])]);
});
it("shows durable scheduled deletion, holds recovery and allows withdrawal", async () => {
  subs = [];
  rpc.mockResolvedValueOnce({ data: { due: period, pending: true } });
  const html = await page();
  expect(html).toContain("finishing your cancellation");
  expect(html).toContain("Cancel scheduled deletion");
  expect(html).not.toContain("Permanently delete my account");
  rpc.mockResolvedValueOnce({ data: true });
  expect((await submit("unqueue")).headers.get("location")).toContain("state=cancelled");
  expect(rpc).toHaveBeenCalledWith("kwe_cancel_deletion", { adult: "adult" });
  // Only with a recent sign-in, like every other change here (roll-113 G02 J01-5).
  rpc.mockClear(); mocks.session.mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000) - 601, user });
  expect((await submit("unqueue")).headers.get("location")).toContain("/sign-in?reason=pay&next=/account/delete");
  expect(rpc).not.toHaveBeenCalled();
});
it("holds unfinished billing even without a scheduled deletion", async () => {
  subs = [];
  rpc.mockResolvedValueOnce({ data: { due: null, pending: true } });
  expect(await page()).not.toContain("Permanently delete my account");
});
it("shows only the public request route in rollback", async () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  vi.stubEnv("KEEPWISE_DELETION_ROLLBACK", "1");
  const html = await page();
  expect(html).toContain("mailto:");
  expect(html).not.toMatch(/<form|href="\/sign-in/);
});
it("accepts only the first ten minutes", () => {
  expect(freshForDeletion(1000, 1599999)).toBe(true);
  for (const issued of [undefined, 1000, 1601]) expect(freshForDeletion(issued, 1600000)).toBe(false);
});

it("shows the scheduled date and withdrawal on Account without a query flag", async () => {
  rpc.mockResolvedValueOnce({ data: { due: period, pending: false } });
  const { default: Account } = await import("../app/account/page");
  const html = renderToStaticMarkup(await Account({}));
  expect(html).toContain("2 June 2030");
  expect(html).toContain("Cancel scheduled deletion");
  expect(html).toContain('value="unqueue"');
});

it("does not show destructive controls on a stale sign-in and offers email reauthentication", async () => {
  mocks.session.mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now()/1000) - 601, user });
  const html = await page();
  expect(html).toContain("/sign-in?next=/account/delete");
  expect(html).not.toContain('value="queue"');
  expect((await submit("queue", { period })).headers.get("location")).toBe(origin + "/sign-in?next=/account/delete");
  expect(mocks.cancel).not.toHaveBeenCalled();
  const { default: SignIn } = await import("../app/sign-in/page");
  const signIn = renderToStaticMarkup(await SignIn({ searchParams: Promise.resolve({ next: "/account/delete" }) }));
  expect(signIn).toContain('action="/auth/request"');
  expect(signIn).toContain('name="next" value="/account/delete"');
});

it("changes nothing for an adult the page was not made for (R73 J01-2)", async () => {
  for (const [confirm, extra] of [["delete", {}], ["queue", { period }], ["delete-now", { period }], ["end-now", {}], ["unqueue", {}]] as const) {
    for (const owner of [adultTag("someone-else"), ""]) expect((await submit(confirm, { ...extra, owner })).headers.get("location")).toBe(origin + "/account/delete?state=confirm");
  }
  expect(rpc).not.toHaveBeenCalled(); expect(mocks.cancel).not.toHaveBeenCalled();
  expect(await page()).toContain(`name="owner" value="${adultTag(user.id)}"`);
});

describe("deleting now, beside deleting at the end (Astra roll-46 Q04 J01-1)", () => {
  const approve = () => ["CLM-400-120", "CLM-400-123"].forEach(id => mocks.approved.add(id));
  it("shows nothing new until both lines are approved", async () => {
    for (const [id, other] of [["CLM-400-120", "CLM-400-123"], ["CLM-400-123", "CLM-400-120"]]) {
      mocks.approved.clear(); mocks.withheld.clear(); mocks.approved.add(id); mocks.withheld.add(other); expect(await page()).not.toContain("delete-now");
    }
  });
  it("offers both, says what is lost, and still offers it after a deletion was scheduled", async () => {
    approve(); const html = await page();
    expect(html).toContain("Delete my account when my membership ends on 2 June 2030"); expect(html).toContain('value="delete-now"');
    expect(html).toContain("everyone covered by your membership loses access"); expect(html).toContain("We automatically refund the whole of any payment for your current membership that is still in its cancellation period.");
    // One refund line, and it allows for that renewal (roll-80 Q11 J01-2, Q14 J01-1).
    expect(html).toContain("we automatically refund recent membership payments, as explained below"); expect(html).not.toContain("does not give you a refund. Request any refund first."); expect(html).not.toMatch(/£|data-kw-buy|checkout\/system/);
    rpc.mockResolvedValueOnce({ data: { due: period, pending: false } }); const queued = await page();
    expect(queued).toContain("Cancel scheduled deletion"); expect(queued).toContain('value="delete-now"');
    subs[0].status = "past_due"; expect(await page()).not.toContain('value="delete-now"');
  });
  it("stores both halves, sends the record and asks Stripe, and a Stripe fault leaves them stored", async () => {
    const row = { key: "k1", notified_at: "2027-01-10T10:00:00Z", action: "end-now", invoice_id: null };
    for (const answer of [() => mocks.process.mockResolvedValueOnce(true), () => mocks.process.mockRejectedValueOnce(new Error("stripe"))]) {
      answer(); rpc.mockResolvedValueOnce({ data: [row] });
      expect((await submit("delete-now", { period })).headers.get("location")).toContain("state=ending");
    }
    expect(rpc).toHaveBeenCalledWith("kwe_delete_now", expect.objectContaining({ adult: "adult", sub: "own", period_end: period, refunds: [] }));
    expect(mocks.send).toHaveBeenCalledWith(expect.anything(), "k1");
    expect(mocks.process).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: "own" }), row, "recovery");
  });
  it("gives back every payment still in its time to cancel, by itself, and no other (roll-152 D507)", async () => {
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
    const paid = (invoice: string, days: number, more = {}) => ({ subscription_id: "own", invoice_id: invoice, payment_id: `pi_${invoice}`, amount_pence: 1100, renewal: false, paid_at: day(days),
      cancel_info_at: day(days), dispatched_at: day(days), info_duty_met: true, contract_made: day(days), period_end: day(days + 30), refunded: false, ...more });
    const old = (invoice: string, more = {}) => paid(invoice, -70, more);
    const asked = async (...rows: object[]) => { payments = rows as Record<string, unknown>[]; rpc.mockClear(); rpc.mockResolvedValueOnce({ data: [] }); await submit("delete-now", { period });
      return (rpc.mock.calls.find(([name]) => name === "kwe_delete_now")![1] as { refunds: string[] }).refunds; };
    expect(await asked(paid("first", -3))).toEqual(["first"]); expect(await asked(old("first"))).toEqual([]);
    expect(await asked(old("first"), paid("renewed", -2, { renewal: true, contract_made: day(-70), renewed_at: day(-2) }))).toEqual(["renewed"]);
    expect(await asked(paid("first", -3, { refunded: true }))).toEqual([]);
    // Our cancellation details never arrived, so that first payment has longer, and a renewal since goes back as well.
    expect(await asked(old("first", { cancel_info_at: null, dispatched_at: null, info_duty_met: false }), paid("renewed", -2, { renewal: true, contract_made: day(-70), renewed_at: day(-2) }))).toEqual(["first", "renewed"]);
    Object.assign(subs[0], { upgrade_invoice: "up" }); expect(await asked(old("first"), paid("up", -1, { renewal: true }))).toEqual(["up"]); expect(await asked(paid("first", -3), paid("up", -1, { renewal: true }))).toEqual(["first", "up"]);
  });
  it("asks Stripe for the ending first and then each refund, and one that fails never keeps back another", async () => {
    const at = "2027-01-10T10:00:00Z"; const rows = [{ key: "k1", notified_at: at, action: "end-now", invoice_id: null }, { key: "k2", notified_at: at, action: "refund", invoice_id: "in_1" }, { key: "k3", notified_at: at, action: "refund", invoice_id: "in_2" }];
    mocks.process.mockRejectedValueOnce(new Error("stripe")); rpc.mockResolvedValueOnce({ data: rows });
    expect((await submit("delete-now", { period })).headers.get("location")).toContain("state=ending");
    expect(mocks.process.mock.calls.map(c => c[2])).toEqual(rows); expect(mocks.send.mock.calls.map(c => c[1])).toEqual(["k1", "k2", "k3"]);
    mocks.process.mockClear(); rpc.mockResolvedValueOnce({ data: [rows[1]] }); // No ending stored: nothing is asked of Stripe.
    expect((await submit("delete-now", { period })).headers.get("location")).toContain("state=held"); expect(mocks.process).not.toHaveBeenCalled();
  });
  it("says refunds are on their way while they are, and never offers one again or says there is none (roll-158 Q02 J01-3)", async () => {
    const at = new Date().toISOString(); const line = "We are processing your membership refund. You do not need to ask for it again."; const against = /does not refund|does not give you a refund|refund first|14-day refund window|ask for a refund/;
    payments = [{ subscription_id: "own", invoice_id: "in_1", paid_at: at, cancel_info_at: at, refunded: false }]; Object.assign(subs[0], { status: "canceled", ended_at: at });
    const ask = { subscription_id: "own", action: "refund", invoice_id: "in_1", completed_at: null, resumed_at: null }; const waiting = { data: { due: at, pending: true, ending: false } };
    for (const row of [ask, { ...ask, completed_at: at }]) for (const approved of [true, false]) {
      mocks.approved.clear(); mocks.withheld.clear(); (approved ? mocks.approved : mocks.withheld).add("CLM-400-397"); acks = [row]; rpc.mockResolvedValueOnce(waiting);
      const html = await page(); expect(html.includes(line)).toBe(approved); expect(html).not.toMatch(against);
    }
    // The ending is still being carried out, so its refunds may not be stored yet.
    acks = []; Object.assign(subs[0], { status: "past_due", ended_at: null }); rpc.mockResolvedValueOnce({ data: { due: null, pending: true, ending: true } }); expect(await page()).not.toMatch(against);
    // Stripe has ended it, and a later step is still to do: our record shows the end, and no refund is stored yet.
    Object.assign(subs[0], { status: "canceled", ended_at: at }); acks = [{ ...ask, action: "end-now", invoice_id: null }]; rpc.mockResolvedValueOnce({ data: { due: null, pending: true, ending: false } }); expect(await page()).not.toMatch(against);
    // Somebody's other membership, one turned back, or one our record already shows: back to the usual lines.
    Object.assign(subs[0], { status: "canceled", ended_at: at }); mocks.withheld.clear(); mocks.approved.add("CLM-400-397");
    for (const row of [{ ...ask, subscription_id: "older" }, { ...ask, resumed_at: at }, { ...ask, action: "end-now", completed_at: at }]) { acks = [row]; const html = await page(); expect(html).not.toContain(line); expect(html).toMatch(against); }
    acks = [ask]; payments[0].refunded = true; expect(await page()).not.toContain(line);
  });
  it("tells someone whose renewal failed about the same refunds, once that line is approved (roll-158 Q02 J01-2)", async () => {
    subs[0].status = "past_due"; mocks.approved.add("CLM-400-398"); const html = await page();
    expect(html).toContain("We automatically refund the whole of any payment for your current membership that is still in its cancellation period."); expect(html).toContain("If you end your membership here, we automatically refund recent membership payments");
    expect(html).toContain('value="end-now"'); expect(html).not.toMatch(/does not refund earlier payments|does not give you a refund/);
    mocks.approved.clear(); mocks.withheld.add("CLM-400-398"); expect(await page()).not.toContain("We automatically refund");
  });
  it("does nothing for a stale page, a missing period or a refusal", async () => {
    expect((await submit("delete-now", { period: "2031-01-01" })).headers.get("location")).toContain("state=membership");
    expect((await submit("delete-now")).headers.get("location")).toContain("state=confirm"); expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({ data: null, error: { message: "membership_changed" } });
    expect((await submit("delete-now", { period })).headers.get("location")).toContain("state=held"); expect(mocks.process).not.toHaveBeenCalled();
  });
  it("warns about an Apple purchase that may still go through, and never holds the deletion for it (roll-113 H05 J01-5)", async () => {
    const line = "You started an Apple purchase that may still be waiting for approval."; subs = [];
    let waiting: { data: unknown; error?: unknown } = { data: period };
    rpc.mockImplementation(async (name: string) => name === "kwa_waiting" ? waiting : name === "kws_gifts_for" ? gifts : { data: { due: null, pending: false } });
    vi.stubEnv("KEEPWISE_APPLE_IAP", "1"); mocks.withheld.add("CLM-400-358"); expect(await page()).not.toContain(line); expect(rpc.mock.calls.some(([name]) => name === "kwa_waiting")).toBe(false);
    mocks.withheld.clear(); mocks.approved.add("CLM-400-358"); const html = await page(); expect(html).toContain(line); expect(html).toContain("Permanently delete my account");
    // It couldn't be looked up: never silence. Its own line, once approved, says "if".
    const unsure = "If you started an Apple purchase that is still waiting for approval, it could still go through after you delete your account.";
    waiting = { data: null, error: { message: "down" } }; expect(await page()).not.toContain(unsure); mocks.approved.add("CLM-400-359"); expect(await page()).toContain(unsure);
    for (const answer of [{ data: null }]) { waiting = answer; const none = await page(); expect(none).not.toContain(line); expect(none).not.toContain(unsure); expect(none).toContain("Permanently delete my account"); }
    waiting = { data: period }; vi.stubEnv("KEEPWISE_APPLE_IAP", ""); expect(await page()).not.toContain(line);
  });
  it("says Apple goes on charging only when we sell through Apple and the line is approved", async () => {
    const link = "https://apps.apple.com/account/subscriptions"; mocks.approved.add("CLM-400-121"); vi.stubEnv("KEEPWISE_APPLE_IAP", "0"); expect(await page()).not.toContain(link);
    vi.stubEnv("KEEPWISE_APPLE_IAP", "1"); expect(await page()).toContain(link);
    // Before sign-in too, and while only support can delete (roll-112 Q01 J01-4).
    mocks.session.mockResolvedValueOnce({ status: "absent", user: null }); expect(await page()).toContain(link);
    vi.stubEnv("KEEPWISE_DELETION_ROLLBACK", "1"); expect(await page()).toContain(link); vi.stubEnv("KEEPWISE_DELETION_ROLLBACK", "");
    mocks.approved.clear(); mocks.withheld.add("CLM-400-121"); expect(await page()).not.toContain(link);
  });
});
it("names no phone system once its shorter first line is approved (roll-112 Q03 J01-11)", async () => {
  mocks.withheld.add("CLM-400-356"); expect(await page()).toContain("on iPhone and Android");
  mocks.withheld.clear(); mocks.approved.add("CLM-400-356"); const html = await page();
  expect(html).toContain("This deletes your account for the KeepWise app and keepwise.uk."); expect(html).not.toContain("Android");
});
it("says a cancellation is being finished only from a stored record, never from the address (Astra roll-46 Q04 J01-2)", async () => {
  subs[0].status = "past_due";
  const typed = await page("ending"); expect(typed).toContain("End my membership now and continue"); expect(typed).not.toContain("finishing your cancellation");
  rpc.mockResolvedValueOnce({ data: { due: null, pending: false, ending: true } });
  const stored = await page(); expect(stored).toContain("finishing your cancellation"); expect(stored).not.toContain("End my membership now and continue");
});

describe("gifts on the deletion page (Astra roll-80 Q05 J01-3, Q11 J01-1)", () => {
  const waiting = { data: { due: null, pending: true, gift_only: true } };
  it("does not call a gift refund a membership cancellation, and keeps the membership choices", async () => {
    for (const id of ["CLM-400-120", "CLM-400-123", "CLM-400-321"]) mocks.approved.add(id);
    rpc.mockResolvedValueOnce(waiting); const html = await page();
    expect(html).toContain("waiting for the refund of a gift you cancelled"); expect(html).not.toContain("finishing your cancellation");
    expect(html).toContain('value="queue"'); expect(html).toContain('value="delete-now"');
  });
  it("offers no final deletion until that refund is done, with or without the new line", async () => {
    subs = [];
    for (const approved of [true, false]) {
      mocks.approved.clear(); mocks.withheld.clear(); (approved ? mocks.approved : mocks.withheld).add("CLM-400-321");
      rpc.mockResolvedValueOnce(waiting); const html = await page();
      expect(html).not.toContain("Permanently delete my account");
      expect(html).toContain(approved ? "waiting for the refund of a gift you cancelled" : "Refund awaiting confirmation. Your gift is closed.");
      expect(html).not.toContain("finishing your cancellation");
    }
  });
  it("tells a buyer to check they still have a code that was already made", async () => {
    const gift = { intent: "x", redeemed: false, refunded: false, pending: false };
    for (const id of ["CLM-400-174", "CLM-400-320"]) mocks.approved.add(id);
    mocks.approved.add("CLM-400-211");
    const kept = { ...gift, issued: true, code_kept: true }, broken = { ...gift, issued: true, code_kept: false };
    gifts = { data: [kept], error: null }; const only = await page();
    expect(only).toContain(GIFT_CODE_CHECK); expect(only).not.toContain(GIFT_DELETED);
    // A code whose download failed is refunded, and nothing beside it says that it isn't (roll-106 Q04 J01-2).
    for (const one of [{ ...gift, issued: false }, broken]) {
      gifts = { data: [one], error: null }; const none = await page();
      expect(none).toContain(GIFT_DELETED); expect(none).not.toContain(GIFT_CODE_CHECK);
    }
    gifts = { data: [kept, broken], error: null }; const both = await page();
    expect(both).toContain(GIFT_DELETED); expect(both).toContain(GIFT_CODE_CHECK);
  });
});
