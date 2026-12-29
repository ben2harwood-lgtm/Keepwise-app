/** One bad record or a busy ledger never stops the other emails, and the new wording waits for its approval. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const f = vi.hoisted(() => ({ approved: false }));
vi.mock("../../lib/trust/claims", async original => ({ ...await original<typeof import("../../lib/trust/claims")>(),
  claimSignedOff: (id: string) => /^CLM-400-(1[34]\d|059|222|230)$/.test(id) && f.approved }));
import { runNotices } from "../../lib/notices/job";
import { acknowledgement, coolingOffNotice } from "../../lib/notices/templates";
import type { EmailMessage, EmailSender } from "../../lib/notices/provider";

const NOW = new Date("2027-12-20T12:00:00Z"); const USER = "0b7e3c1a-9a4f-4c4e-8f6a-2d3e4f5a6b7c";
const options = { origin: "https://keepwise.test", now: NOW, dryRun: false, env: { NOTICES_TOKEN_SECRET: "s".repeat(40) } };
const reminder = (i: number, over = {}) => ({ user_id: USER, email: `p${i}@example.test`, plan: "family-year", renews_at: "2027-12-25T09:00:00Z",
  kind: "renewal_late", key: `sub${i}:x`, contract_made: "2026-12-25T09:00:00Z", anchor_at: null, ...over });
type Answer = { data: unknown; error: { message: string } | null };
function world(lists: Record<string, unknown[]>, answer: (name: string, args: Record<string, unknown>) => Answer | void = () => {}) {
  const calls: { name: string; args: Record<string, unknown> }[] = []; const sent: EmailMessage[] = []; let ids = 0;
  const db = { from: () => ({ select: () => ({ eq: () => ({ not: () => ({ count: 0, error: null }) }) }) }), rpc: async (name: string, args: Record<string, unknown>) => {
    calls.push({ name, args });
    return answer(name, args) ?? (name === "kwn_claim" ? { data: [{ id: `c${++ids}`, claim: "try-3", basis_at: args.at, words: args.new_words, capped: false }], error: null }
      : ["kwn_finish", "kwn_note_outcome"].includes(name) ? { data: true, error: null } : { data: lists[name === "kwn_due_optin" ? String(args.what) : name] ?? [], error: null });
  } };
  const sender: EmailSender = { name: "outbox", async send(m) { sent.push(m); return { id: `em_${sent.length}` }; } };
  return { db: db as never, calls, sent, sender, finishes: () => calls.filter((c) => c.name === "kwn_finish").map((c) => c.args) };
}
const broken = { data: null, error: { message: "refused" } };

beforeEach(() => { f.approved = false; vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); });
afterEach(() => { vi.useRealTimers(); });

describe("one record never stops the rest", () => {
  it("when its facts can't be read or its email can't be written", async () => {
    const ack = { user_id: USER, email: "a@example.test", key: "ack", action: "refund", ends_at: NOW.toISOString(), past_due: false, amount_pence: null };
    const w = world({ kwn_due_renewals: [reminder(1, { plan: "retired-plan" }), reminder(2), reminder(3, { renews_at: null, key: "sub3:x" }), reminder(4)], kwn_due_acks: [ack] });
    const report = await runNotices(w.db, w.sender, options);
    expect(w.sent.map((m) => m.to)).toEqual(expect.arrayContaining(["p2@example.test", "p4@example.test"]));
    expect(w.sent.map((m) => m.to)).not.toContain("a@example.test");
    expect(report.exceptions.filter((e) => e.reason === "badRecord").map((e) => e.key)).toEqual(expect.arrayContaining(["sub1:x", "ack"]));
    // It can't be written, so it never takes one of the day's places.
    expect(w.calls.some((c) => c.name === "kwn_claim" && c.args.send_key === "ack")).toBe(false);
    expect(w.finishes().every((a) => a.claimed === "try-3" && a.outcome === "sent")).toBe(true);
  });
  it("when the ledger refuses its claim, until it refuses several in a row", async () => {
    const one = world({ kwn_due_renewals: [1, 2, 3].map((i) => reminder(i)) }, (name, args) => name === "kwn_claim" && args.send_key === "sub1:x" ? broken : undefined);
    const report = await runNotices(one.db, one.sender, options);
    expect(one.sent.map((m) => m.to)).toEqual(["p2@example.test", "p3@example.test"]);
    expect(report.exceptions).toContainEqual(expect.objectContaining({ key: "sub1:x", reason: "ledger" }));
    const down = world({ kwn_due_renewals: [1, 2, 3, 4, 5].map((i) => reminder(i)) }, (name) => name === "kwn_claim" ? broken : undefined);
    await runNotices(down.db, down.sender, options);
    expect(down.calls.filter((c) => c.name === "kwn_claim")).toHaveLength(3);
  });
  it("but a ledger that can't record an email that went stops the run, and that email is never counted", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const w = world({ kwn_due_renewals: [reminder(1), reminder(2)] }, (name, args) => name === "kwn_finish" && args.send === "c1" ? broken : undefined);
    const report = await runNotices(w.db, w.sender, options);
    expect(w.sent).toHaveLength(1);
    expect(report).toMatchObject({ sent: { renewal_late: 0 }, failed: { renewal_late: 1 }, backlog: { renewal_late: 2 } });
    expect(report.exceptions).toContainEqual(expect.objectContaining({ key: "sub1:x", reason: "ledger" }));
  });
});

describe("the day's limit", () => {
  it("is passed to the claim for the real provider, and stops the run when another run took the last place", async () => {
    const w = world({ kwn_due_renewals: [reminder(1), reminder(2)] }, (name) => name === "kwn_claim" ? { data: [{ id: null, claim: null, basis_at: null, capped: true }], error: null } : undefined);
    const report = await runNotices(w.db, { ...w.sender, name: "resend" }, { ...options, cap: 7 });
    expect(w.sent).toHaveLength(0);
    expect(w.calls.filter((c) => c.name === "kwn_claim").map((c) => c.args.day_cap)).toEqual([7]);
    expect(report.skipped.capped).toBe(2);
  });
  it("still lets a send that already holds a place be tried again", async () => {
    // An outage: every place is held by a send whose outcome is unknown, and a new reminder comes first in the queue.
    const w = world({ kwn_due_renewals: [reminder(1), reminder(2), reminder(3)], kwn_retry_keys: [{ kind: "renewal_late", key: "sub3:x" }] },
      (name, args) => name === "kwn_claim" && args.send_key !== "sub3:x" ? { data: [{ id: null, claim: null, basis_at: null, capped: true }], error: null } : undefined);
    const report = await runNotices(w.db, { ...w.sender, name: "resend" }, options);
    expect(w.sent.map((m) => m.to)).toEqual(["p3@example.test"]);
    expect(w.calls.filter((c) => c.name === "kwn_claim").map((c) => c.args.send_key)).toEqual(["sub1:x", "sub3:x"]);
    expect(report.skipped.capped).toBe(2);
  });
  it("lets one that holds a place be tried again when the day is already full", async () => {
    const w = world({ kwn_due_renewals: [reminder(1), reminder(2)], kwn_retry_keys: [{ kind: "renewal_late", key: "sub2:x" }] });
    const db = { from: () => ({ select: () => ({ eq: () => ({ not: () => ({ count: 90, error: null }) }) }) }), rpc: (w.db as unknown as { rpc: unknown }).rpc } as never;
    const report = await runNotices(db, { ...w.sender, name: "resend" }, options);
    expect(w.sent.map((m) => m.to)).toEqual(["p2@example.test"]);
    expect(w.calls.filter((c) => c.name === "kwn_claim").map((c) => c.args.send_key)).toEqual(["sub2:x"]);
    expect(report.skipped.capped).toBe(1);
  });
  it("leaves half of itself to required emails", async () => {
    const checkin = Array.from({ length: 5 }, (_, i) => ({ user_id: USER, email: `c${i}@example.test`, key: `${USER}:${i}` }));
    const w = world({ checkin, kwn_due_renewals: [reminder(1)] });
    const report = await runNotices(w.db, { ...w.sender, name: "resend" }, { ...options, cap: 6 });
    expect(w.sent.map((m) => m.to)).toEqual(["p1@example.test", "c0@example.test", "c1@example.test"]);
    expect(w.calls.filter((c) => c.name === "kwn_claim").map((c) => c.args.day_cap)).toEqual([6, 3, 3]);
    expect(report.backlog.checkin).toBe(3);
  });
  it("is kept for required emails while one of their lists can't be read", async () => {
    const lists = { checkin: [{ user_id: USER, email: "c@example.test", key: `${USER}:2027-Q4` }], kwn_due_renewals: [reminder(1)] };
    const well = world(lists); await runNotices(well.db, well.sender, options);
    expect(well.sent.map((m) => m.to)).toEqual(["p1@example.test", "c@example.test"]);
    const w = world(lists, (name) => name === "kwn_due_acks" ? broken : undefined);
    const report = await runNotices(w.db, w.sender, options);
    expect(w.sent.map((m) => m.to)).toEqual(["p1@example.test"]);
    expect(report.backlog.checkin).toBe(1);
  });
});

describe("the record of a Family Plus refund", () => {
  const ack = { user_id: USER, email: "u@example.test", key: "sub:req", action: "refund", ends_at: "2027-12-20T09:00:00Z", past_due: false, amount_pence: 11000,
    ended_on: "2027-12-20T09:00:00Z", upgrade: true, family_end: "2028-05-01T09:00:00Z", family_kept: null as boolean | null, later_payments: false };
  it("notes before it goes whether it could only say if, so the second follows", async () => {
    const notes = async (row: object) => {
      const w = world({ kwn_due_acks: [row] }, (name) => name === "kwn_note_outcome" ? { data: true, error: null } : undefined);
      await runNotices(w.db, w.sender, options);
      const names = w.calls.map((c) => c.name); const note = w.calls.find((c) => c.name === "kwn_note_outcome");
      if (note) expect(names.indexOf("kwn_note_outcome") < names.indexOf(note.args.owed ? "kwn_claim" : "kwn_finish")).toBe(note.args.owed);
      expect(w.sent).toHaveLength(1);
      return note?.args;
    };
    expect(await notes(ack)).toEqual({ request_key: "sub:req", owed: true });
    expect(await notes({ ...ack, family_kept: true })).toEqual({ request_key: "sub:req", owed: false });
    expect(await notes({ ...ack, family_end: "2027-12-01T09:00:00Z" })).toEqual({ request_key: "sub:req", owed: false });
    expect(await notes({ ...ack, key: "sub:req:outcome", family_kept: true })).toBeUndefined();
    expect(await notes({ ...ack, upgrade: false })).toBeUndefined();
  });
  it("keeps the second one owed when a run that knows how it settled sends nothing", async () => {
    const w = world({ kwn_due_acks: [{ ...ack, family_kept: true }] }, (name) => name === "kwn_claim" ? { data: [], error: null } : undefined);
    await runNotices(w.db, w.sender, options);
    expect(w.sent).toHaveLength(0); expect(w.calls.some((c) => c.name === "kwn_note_outcome")).toBe(false);
  });
  it.each([{ data: null, error: { message: "down" } }, { data: false, error: null }, { data: null, error: null }])("is not sent while that can't be written down (%o)", async (answer) => {
    const w = world({ kwn_due_acks: [ack] }, (name) => name === "kwn_note_outcome" ? answer : undefined);
    await runNotices(w.db, w.sender, options);
    expect(w.sent).toHaveLength(0);
  });
});

describe("a retry whose facts have changed", () => {
  const paid = { user_id: USER, email: "r@example.test", plan: "family-year", renewed_at: "2027-12-20T09:00:00Z", period_end: "2028-12-19T09:00:00Z", key: "sub:r",
    contract_made: "2027-01-05T09:00:00Z", dispatched_at: null, cancel_info_at: null, info_duty_met: null, paid_at: "2027-12-20T11:30:00Z", amount_pence: 9900 };
  const earlier = "2027-12-20T10:00:00.000Z";
  /** First run: not paid, and its answer is lost. The second sees `row`, with the ledger as the first run left it. */
  async function retried(row: object, lists = "kwn_due_cooling_off", first: object = { ...paid, paid_at: null, amount_pence: null }) {
    vi.setSystemTime(new Date(earlier));
    const one = world({ [lists]: [first] }); await runNotices(one.db, one.sender, { ...options, now: new Date(earlier) });
    vi.setSystemTime(NOW);
    const words = one.calls.find((c) => c.name === "kwn_claim")!.args.new_words;
    const w = world({ [lists]: [row] }, (name) => name === "kwn_claim" ? { data: [{ id: "c1", claim: "try-2", basis_at: earlier, capped: false, words }], error: null }
      : name === "kwn_reword" ? { data: "moved", error: null } : undefined);
    return { one, w, report: await runNotices(w.db, w.sender, options) };
  }
  it("never counts an email found wrong as its own correction (Astra roll-80 Q01 J01-5)", async () => {
    const found = { ...paid, contract_made: "2027-01-05T09:00:00Z", dispatched_at: "2027-12-21T10:00:00Z", info_duty_met: false };
    const words = async (row: object) => { const w = world({ kwn_due_cooling_off: [row] }); await runNotices(w.db, w.sender, options); return w.sent[0].text; };
    expect(await words({ ...found, info_corrected_at: null })).toContain("It now ends at the end of 2 January 2029 (UK time).");
    expect(await words({ ...found, info_corrected_at: "2028-01-05T10:00:00Z" })).not.toContain("2 January 2029");
  });
  it("repeats the same email under the same key while nothing changed", async () => {
    const { one, w } = await retried({ ...paid, paid_at: null, amount_pence: null });
    expect(w.sent).toEqual([{ ...one.sent[0], idempotencyKey: `c1:${Date.parse(earlier)}` }]);
    expect(w.calls.some((c) => c.name === "kwn_reword")).toBe(false);
  });
  it("sends what is true now under a new key, with the same day's dates and no extension", async () => {
    const { one, w } = await retried(paid);
    expect(one.sent[0].subject).toBe("Your KeepWise renewal and your 14 days to cancel");
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0].idempotencyKey).toBe(`c1:${NOW.getTime()}`);
    expect(w.sent[0].text).toContain("£99 was paid on 20 December 2027");
    expect(w.sent[0].text).not.toContain("extended");
    const args = w.calls.find((c) => c.name === "kwn_reword")!.args;
    expect(args).toEqual({ send: "c1", claimed: "try-2", at: NOW.toISOString(), day_cap: null, new_words: expect.stringMatching(/^[0-9a-f]{64}$/) });
  });
  it("does the same for an upgrade refund once Family's outcome is settled", async () => {
    const ack = { user_id: USER, email: "a@example.test", key: "ack", action: "refund", ends_at: earlier, past_due: false, amount_pence: 11000, ended_on: earlier,
      upgrade: true, family_end: "2028-06-01T12:00:00Z", family_kept: null, later_payments: false };
    const { w } = await retried({ ...ack, family_kept: true }, "kwn_due_acks", ack);
    expect(w.sent[0].text).toContain("Your KeepWise Family access continues until 1 June 2028 and will not renew.");
    expect(w.sent[0].idempotencyKey).toBe(`c1:${NOW.getTime()}`);
  });
  it("sends no second copy of an optional email", async () => {
    const row = { user_id: USER, email: "c@example.test", key: `${USER}:2027-Q4` };
    const { w } = await retried({ ...row, email: "new@example.test" }, "checkin", row);
    expect(w.sent).toHaveLength(0);
    expect(w.finishes()).toEqual([expect.objectContaining({ outcome: "unknown" })]);
  });
});

describe("wording waiting for approval", () => {
  const refund = (over = {}) => acknowledgement({ action: "refund", endsAt: new Date("2028-02-03T12:00:00Z"), pastDue: false, amountPence: 9900,
    endedOn: new Date("2028-02-01T12:00:00Z"), ...over }).text;
  const familyEnd = new Date("2028-06-01T12:00:00Z");
  it("the refund record gives the real end date, or what decides it", () => {
    expect(refund()).toContain("The membership that payment was for ended on 1 February 2028 and will not renew.");
    expect(refund()).not.toContain("later payment");
    expect(refund({ laterPayments: true })).toContain("We also refund any later payment this cancellation covers.");
    expect(refund({ upgrade: { familyEnd, kept: null } })).toContain("Your membership contract, including Family Plus, ended on 1 February 2028 and will not renew.\n\nIf your Family payment is still inside its refund period when we refund Plus, your Family access continues until 1 June 2028 and will not renew. Otherwise, you have no remaining Family access.");
    expect(refund({ upgrade: { familyEnd, kept: true } })).toContain("Your KeepWise Family access continues until 1 June 2028 and will not renew.");
    // Family's own time was already over, or the refund did not bring it back.
    for (const upgrade of [{ familyEnd: new Date("2028-02-02T12:00:00Z"), kept: null }, { familyEnd, kept: false }]) expect(refund({ upgrade })).toContain("ended on 1 February 2028");
  });
  it("the renewal notice before payment says End now is there while the payment is being taken", () => {
    const pending = () => coolingOffNotice({ origin: "https://keepwise.test", plan: "family-year", renewedAt: new Date("2028-01-05T10:00:00Z"), paidAt: null,
      deliveredAt: new Date("2028-01-05T11:00:00Z"), pence: 9900, periodEnd: new Date("2029-01-04T10:00:00Z"), contractMade: new Date("2027-01-05T10:00:00Z") });
    expect(pending().subject).toBe("Your KeepWise renewal and your 14 days to cancel");
    expect(pending().text).toContain('We haven’t yet confirmed receipt of that payment.');
    expect(pending().text).toContain('If the payment has not gone through yet, choose "End now".');
    expect(pending().text).not.toContain("another card");
  });
  it("the email about a declined payment is separate, and isn't sent before its wording is approved", async () => {
    const lists = { kwn_due_payment_failed: [{ user_id: USER, email: "d@example.test", plan: "family-year", renewed_at: "2027-12-19T09:00:00Z", key: "sub:p" }] };
    const held = world(lists); await runNotices(held.db, held.sender, options);
    expect(held.calls.some((c) => c.name === "kwn_due_payment_failed")).toBe(false);
    f.approved = true;
    const w = world(lists); const report = await runNotices(w.db, w.sender, options);
    expect(report.sent.payment_failed).toBe(1);
    expect(w.sent[0].subject).toBe("KeepWise: your renewal payment has not gone through");
    expect(w.sent[0].text).toContain("Your KeepWise Family membership renewed on 19 December 2027. We have not been able to take the £99 payment.");
    expect(w.sent[0].text).toContain('choose "Pay with another card"');
    expect(w.sent[0].text).toContain('choose "End now" on the same page');
  });
});
