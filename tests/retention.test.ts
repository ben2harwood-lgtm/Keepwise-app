import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ACCOUNTS_PER_RUN, eraseLapsedMembers, REQUESTS_PER_RUN, retentionRunTime } from "../lib/billing/retention";
import { receiptHash } from "../lib/account-erasure";

const mocks = vi.hoisted(() => ({ db: null as unknown, words: false }));
/** Approved only where a test is about the email. */
vi.mock("../lib/billing/deletion-email", () => ({ deletionEmailApproved: () => mocks.words }));
vi.mock("../lib/trust/claims", async original => ({ ...await original<typeof import("../lib/trust/claims")>(), claimSignedOff: () => true }));
vi.mock("../lib/db", () => ({ getDb: () => mocks.db }));
import { GET, POST } from "../app/api/ops/retention/route";
import { dueJobs } from "../workers/timer/worker.mjs";

const row = (i: number) => ({ user_id: `u${String(i).padStart(4, "0")}`, auth_subject: `s${i}`, due: `2024-01-01T00:00:${String(i % 60).padStart(2, "0")}Z` });
type Member = ReturnType<typeof row>;
/** A fake database. `members` is the lapsed list, and kws_retention_work answers from it as the real one does (tests-db/retention-cover.test.ts). */
function fakeDb(members: Member[], opts: { pending?: string[]; refuse?: Record<string, string>; listError?: boolean; unpaid?: Record<string, unknown[]>;
  signIns?: { auth_subject: string; due: string }[]; signInRefuse?: string[]; checkouts?: Record<string, number>; removes?: boolean; stuck?: number; suppressed?: string[]; entryHeld?: (entry: string) => unknown; email?: string; untold?: number; holdsDue?: number } = {}) {
  const signIns = [...(opts.signIns ?? [])];
  let list = [...members], jobs = [...(opts.pending ?? [])];
  const place = { job: "", account: "", urgent: false };
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const checkouts = { ...opts.checkouts };
  /** The next `most` after the last one tried, then from the start again. */
  const turn = <T,>(rows: T[], key: (r: T) => string, tried: string, most: unknown) => {
    const sorted = [...rows].sort((x, y) => key(x).localeCompare(key(y)));
    return [...sorted.filter(r => key(r) > tried), ...sorted.filter(r => key(r) <= tried)].slice(0, most === null ? undefined : most as number);
  };
  const rpc = vi.fn(async (fn: string, args: Record<string, unknown>) => {
    calls.push({ fn, args });
    if (["kws_set_access_days", "kws_note_retention_run"].includes(fn)) return { data: null, error: null };
    if (fn === "kws_clear_short_records") return { data: { receipts: 0, codes: 0, grants: 0, faults: opts.stuck ?? 0 }, error: null };
    // The database deletes them itself, each under its own lock (tests-db/retention-cover.test.ts).
    if (fn === "kws_erase_lapsed_signins") {
      const mine = signIns.splice(0, args.max_rows as number);
      const held = mine.filter(m => opts.signInRefuse?.includes(m.auth_subject)).length;
      return { data: { found: mine.length, erased: mine.length - held, held, faults: 0 }, error: null };
    }
    if (fn === "kws_retention_work") {
      if (opts.listError) return { data: null, error: { message: "boom" } };
      const soon = (m: Member) => Date.parse(m.due) < Date.parse(args.late_before as string) + 12 * 3_600_000;
      return { data: { pending: jobs.length, jobs: turn(jobs, j => `h-${j}`, place.job, args.most).map(subject => ({ receipt_hash: `h-${subject}`, subject, created_at: "2024-01-01T00:00:00Z" })),
        found: list.length, overdue: list.filter(m => Date.parse(m.due) < Date.parse(args.late_before as string)).length,
        // Those within 12 hours of the two-day limit first, each group in its own turns.
        accounts: [true, false].flatMap(urgent => turn(list.filter(m => soon(m) === urgent), m => m.due + m.user_id, place.account, null).map(m => ({ ...m, urgent })))
          .slice(0, args.most === null ? undefined : args.most as number).map(m => ({ ...m, checkouts: checkouts[m.user_id] ?? 0, email: opts.email ?? "" })),
        signins: signIns.length, suppressed: opts.suppressed ?? [], untold: opts.untold ?? 0, holds_due: opts.holdsDue ?? 0 }, error: null };
    }
    if (fn === "kwe_confirmations_told") return { data: args.told === opts.untold, error: null };
    if (fn === "kws_keep_retention_place") {
      place.job = args.job_receipt as string ?? "";
      place.account = args.account_id ? `${args.account_due}${args.account_id}` : ""; place.urgent = args.account_urgent === true;
      return { data: null, error: null };
    }
    if (fn === "kwe_entry_held") return { data: opts.entryHeld ? opts.entryHeld(String(args.entry)) : false, error: null };
    if (fn === "kwe_held") return { data: false, error: null };
    if (fn === "kwe_suppressions_removed") return { data: null, error: null };
    if (fn === "kwa8b_retire_intent") { checkouts[String(args.intent).split("-")[0]] -= 1; return { data: null, error: null }; }
    if (fn === "kws_erase_lapsed" || fn === "kwe_erase_noted") {
      const reason = opts.refuse?.[args.subject as string];
      if (!reason && opts.removes) list = list.filter(m => m.auth_subject !== args.subject);
      return { data: null, error: reason ? { message: `P0001: ${reason}` } : null };
    }
    throw new Error(fn);
  });
  const cleared: string[] = [];
  const update = vi.fn(() => ({ eq: async (_col: string, hash: string) => { cleared.push(hash); if (opts.removes) jobs = jobs.filter(j => `h-${j}` !== hash); return { error: null }; } }));
  // billing_intents: the unpaid checkouts read for terminal proofs (none unless `unpaid` names the user).
  const intents = (user: string) => { const chain = { eq: (col: string, v: string) => { if (col === "user_id") user = v; return chain; },
    is: () => chain, then: (ok: (r: unknown) => unknown) => ok({ data: opts.unpaid?.[user] ?? [], error: null }) }; return chain; };
  const from = vi.fn((table: string) => table === "billing_intents" ? { select: () => intents("") } : { update });
  return { db: { rpc, from } as unknown as SupabaseClient, calls, from, cleared, add: (m: Member) => { list.push(m); } };
}
const tried = (calls: { fn: string; args: Record<string, unknown> }[]) => calls.filter(c => c.fn === "kws_erase_lapsed").map(c => String(c.args.subject));
const receipt = (s: string) => `r-${s}`.padEnd(8, "x");

describe("retention run time", () => {
  it("is a minute behind this server's clock, so it is never later than the database's time", () => {
    expect(retentionRunTime(new Date("2030-02-28T12:00:00.000Z")).toISOString()).toBe("2030-02-28T11:59:00.000Z");
  });
});

describe("eraseLapsedMembers", () => {
  it("uses independent job receipts without the member signing key and reports only the pending cancellation", async () => {
    vi.stubEnv("ERASURE_RECEIPT_SECRET", undefined);
    try {
      const { db, calls } = fakeDb([row(1), row(2), row(3)], { refuse: { s2: "cancellation_pending" } });
      const finish = vi.fn(async (_db: SupabaseClient, _receipt: string) => {});
      const now = new Date();
      const dry = await eraseLapsedMembers(db, now, { dryRun: true });
      const run = await eraseLapsedMembers(db, now, { dryRun: false, finish });
      expect(dry.found).toBe(3);
      expect(run).toMatchObject({ found: dry.found, erased: 2, held: [{ user: "u0002", reason: "cancellation_pending" }] });
      const attempts = calls.filter(c => c.fn === "kws_erase_lapsed").map(c => c.args);
      expect(new Set(attempts.map(a => a.receipt_hash)).size).toBe(3);
      expect(finish).toHaveBeenCalledTimes(2);
      for (const [index, subject] of ["s1", "s3"].entries()) {
        const key = finish.mock.calls[index][1];
        expect(attempts).toContainEqual(expect.objectContaining({ subject, receipt_hash: receiptHash(key) }));
      }
    } finally { vi.unstubAllEnvs(); }
  });

  it("a dry run counts pending jobs and lapsed members and changes nothing", async () => {
    const { db, calls } = fakeDb([row(1), row(2), row(3)], { pending: ["p1"] }); const finish = vi.fn();
    const result = await eraseLapsedMembers(db, new Date("2029-03-15T00:00:00Z"), { dryRun: true, finish, receipt });
    // It only reads, once.
    expect(calls).toEqual([{ fn: "kws_retention_work", args: { at: "2029-03-14T23:59:00.000Z", late_before: "2029-03-12T23:59:00.000Z", most: 0 } }]);
    expect(finish).not.toHaveBeenCalled();
    expect(result).toMatchObject({ pending: 1, finished: 0, found: 3, erased: 0, held: [], dryRun: true });
  });

  it("mirrors the access period first, then lists and deletes abandoned sign-ups through the locked re-check (Astra, PR 76 round 7)", async () => {
    const signIns = Array.from({ length: 101 }, (_, i) => ({ auth_subject: `a${String(i).padStart(3, "0")}`, due: "2028-01-01T00:00:00Z" }));
    const { db, calls } = fakeDb([], { signIns, signInRefuse: ["a003"] });
    const result = await eraseLapsedMembers(db, new Date("2029-03-15T00:00:00Z"), { dryRun: false, finish: vi.fn(), receipt, accessDays: 365 });
    expect(calls[0]).toEqual({ fn: "kws_set_access_days", args: { days: 365 } });
    // The short time limits go before any account, in one request each.
    expect(calls.map(c => c.fn)).toEqual(["kws_set_access_days", "kws_clear_short_records", "kws_erase_lapsed_signins", "kws_retention_work", "kws_keep_retention_place"]);
    expect(result.signIns).toEqual({ found: 101, erased: 100, held: 1, left: 0 });
    const dry = fakeDb([], { signIns });
    expect((await eraseLapsedMembers(dry.db, new Date("2029-03-15T00:00:00Z"), { dryRun: true, receipt })).signIns).toEqual({ found: 101, erased: 0, held: 0, left: 0 });
    expect(dry.calls.some(c => c.fn === "kws_erase_lapsed_signins")).toBe(false);
  });

  it.each([[501, 501, 0], [1700, 1500, 200]])("a rehearsal over %i unused sign-ins counts what the real run removes, and says what is left (Astra Q15 J01-12)", async (count, found, left) => {
    const signIns = Array.from({ length: count }, (_, i) => ({ auth_subject: `a${i}`, due: "2028-01-01T00:00:00Z" }));
    const at = new Date("2029-03-15T00:00:00Z");
    expect((await eraseLapsedMembers(fakeDb([], { signIns }).db, at, { dryRun: true, receipt })).signIns).toEqual({ found, erased: 0, held: 0, left });
    expect((await eraseLapsedMembers(fakeDb([], { signIns }).db, at, { dryRun: false, receipt })).signIns).toEqual({ found, erased: found, held: 0, left });
  });

  it("erases through the locked re-check with the receipt's hash and the same cutoff, then finishes the provider step", async () => {
    const { db, calls } = fakeDb([row(1), row(2)], { refuse: { s2: "not_lapsed" } });
    const finish = vi.fn(async () => {});
    const result = await eraseLapsedMembers(db, new Date("2029-03-15T00:00:00Z"), { dryRun: false, finish, receipt });
    expect(calls).toContainEqual({ fn: "kws_erase_lapsed", args: { subject: "s1", receipt_hash: receiptHash(receipt("s1")), at: "2029-03-14T23:59:00.000Z", terminal_proofs: [] } });
    expect(finish).toHaveBeenCalledTimes(1); expect(finish).toHaveBeenCalledWith(db, receipt("s1"));
    expect(result).toMatchObject({ found: 2, erased: 1, held: [{ user: "u0002", reason: "not_lapsed" }] });
  });

  it("finishes a provider deletion that failed last time on the next run, by the stored job id (not a re-derived receipt)", async () => {
    const first = fakeDb([row(1)]);
    const failing = vi.fn(async () => { throw new Error("provider_deletion_pending"); });
    const run1 = await eraseLapsedMembers(first.db, new Date(), { dryRun: false, finish: failing, receipt });
    expect(run1).toMatchObject({ erased: 0, held: [{ user: "u0001", reason: "provider_deletion_pending" }] });
    // The account row is gone now, so it is no longer listed; its job is still pending.
    const second = fakeDb([], { pending: ["s1"] });
    const removeProvider = vi.fn(async () => {}); const rederived = vi.fn(() => { throw new Error("key rotated"); });
    const run2 = await eraseLapsedMembers(second.db, new Date(), { dryRun: false, removeProvider, receipt: rederived });
    expect(second.from).toHaveBeenCalledWith("kwe_erasure_jobs");
    expect(removeProvider).toHaveBeenCalledWith(second.db, "s1"); expect(second.cleared).toEqual(["h-s1"]);
    expect(rederived).not.toHaveBeenCalled(); expect(run2).toMatchObject({ pending: 1, finished: 1 });
  });

  it("tells each adult once that their deletion is complete, and support when that email can't go (roll-106 Q07 J01-4)", async () => {
    mocks.words = true; onTestFinished(() => { mocks.words = false; });
    const sent: string[] = [];
    const sender = { name: "outbox" as const, send: vi.fn(async (m: { to: string; subject: string }) => { sent.push(`${m.to} ${m.subject}`); return { id: "em" }; }) };
    const run = (db: SupabaseClient, more = {}) => eraseLapsedMembers(db, new Date(), { dryRun: false, finish: async () => {}, receipt, sender, ...more });
    expect(await run(fakeDb([row(1)], { email: "a@example.test", refuse: { s2: "not_lapsed" } }).db)).toMatchObject({ erased: 1, untold: 0 });
    expect(sent).toEqual(["a@example.test Your KeepWise account has been deleted"]);
    // Not finished, so nobody is told yet. The run that finishes it is asked to.
    const stuck = fakeDb([row(1)], { email: "a@example.test" });
    expect(await run(stuck.db, { finish: async () => { throw new Error("provider_deletion_pending"); } })).toMatchObject({ erased: 0 });
    expect(sent).toHaveLength(1); expect(stuck.cleared).toEqual([]); // The deletion stored that it's owed (tests-db/delete-account.test.ts).
    sender.send.mockRejectedValueOnce(new Error("down")); // Once is tried again.
    expect(await run(fakeDb([row(1)], { email: "a@example.test" }).db)).toMatchObject({ untold: 0 }); expect(sent).toHaveLength(2);
    sender.send.mockRejectedValue(new Error("down"));
    const none = await run(fakeDb([row(1)], { email: "a@example.test" }).db); expect(none).toMatchObject({ erased: 1, untold: 1 }); expect(none.faults).toBeGreaterThan(0);
    // Nothing to send it with counts as well (roll-113 Q01 J01-4).
    expect(await run(fakeDb([row(1)], { email: "a@example.test" }).db, { sender: null })).toMatchObject({ erased: 1, untold: 1 });
  });

  it("lists every account that is due, past a thousand, and one that is held never blocks later ones", async () => {
    const members = Array.from({ length: 1250 }, (_, i) => row(i + 1));
    const refuse = Object.fromEntries(members.slice(0, 1020).map(m => [m.auth_subject, "payment_in_progress"]));
    const { db } = fakeDb(members, { refuse });
    const result = await eraseLapsedMembers(db, new Date(), { dryRun: false, finish: async () => {}, receipt });
    expect(result).toMatchObject({ found: 1250, erased: 230 }); expect(result.held).toHaveLength(1020);
    expect((await eraseLapsedMembers(fakeDb(members).db, new Date(), { dryRun: true })).found).toBe(1250);
  });

  const runAt = (start: string, n: number) => new Date(Date.parse(start) + n * 6 * 3_600_000);
  const small = { dryRun: false, finish: async () => {}, receipt, perRun: ACCOUNTS_PER_RUN, requests: REQUESTS_PER_RUN };

  it("one held account doesn't delay another past its turn, and a missed limit is a fault even once deleted (Astra Q15 J01-8)", async () => {
    // The reviewer's case: 40 due at once, the first held, runs every six hours. They all become urgent before the seventh.
    const members = Array.from({ length: 40 }, (_, i) => ({ ...row(i + 1), due: "2029-02-22T02:00:00Z" }));
    const refuse: Record<string, string> = { s1: "payment_in_progress" };
    const { db, calls } = fakeDb(members, { refuse, removes: true });
    const faults: number[] = [];
    for (let run = 0; run < 8; run += 1) faults.push((await eraseLapsedMembers(db, runAt("2029-02-22T03:00:00Z", run), small)).faults);
    // Eight runs of five. The held one never takes another's turn when they become urgent (Astra roll-80 Q09 J01-8).
    expect(tried(calls)).toEqual(members.map(m => m.auth_subject));
    expect(faults).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    // The hold clears after the two-day limit. The run that ends it still says the limit was missed.
    delete refuse.s1;
    const late = await eraseLapsedMembers(db, runAt("2029-02-22T03:00:00Z", 9), { ...small, scheduled: true });
    expect(late).toMatchObject({ erased: 1, overdue: 1, faults: 1 });
    expect(calls.some(c => c.fn === "kws_note_retention_run")).toBe(false);
  });

  it("takes one about to miss its limit before newer ones, so a second held account isn't late (Astra roll-44 Q05 J01-8)", async () => {
    // The reviewer's case: A and B are held in hour 1, B clears in hour 2, and 34 more fall due.
    const start = "2029-02-22T03:00:00Z", at = (hour: number) => new Date(Date.parse(start) + (hour - 1) * 3_600_000).toISOString();
    const refuse: Record<string, string> = { s1: "payment_in_progress", s2: "payment_in_progress" };
    const { db, calls, add } = fakeDb([1, 2].map(i => ({ ...row(i), due: at(0.5) })), { refuse, removes: true });
    await eraseLapsedMembers(db, runAt(start, 0), small);
    delete refuse.s2; for (let i = 3; i <= 36; i += 1) add({ ...row(i), due: at(2) });
    const overdue: number[] = [];
    for (let run = 1; run <= 7; run += 1) overdue.push((await eraseLapsedMembers(db, runAt(start, run), small)).overdue);
    expect(tried(calls).filter(s => s === "s2")).toHaveLength(2); expect(overdue).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it("settles some of the checkouts of an account with too many to fit one run, and lets the others have their turn (Astra roll-44 Q05 J01-16)", async () => {
    const { db, calls } = fakeDb([row(1), row(2)], { checkouts: { u0001: 22 }, removes: true });
    const asked: number[] = [];
    const proofs = async (_db: SupabaseClient, user: string, most?: number) => { if (most) asked.push(most);
      return Array.from({ length: most ?? 0 }, (_, i) => ({ intent: `${user}-${i}`, provider_session: "cs_test_1" })); };
    const now = new Date("2029-03-15T03:00:00Z");
    const first = await eraseLapsedMembers(db, now, { ...small, proofs });
    // 8 of its own, and half of the 42 left: 1 to read five checkouts and 4 for each. The account behind it goes in the
    // other half, so one that is always too big never keeps the rest waiting. Before, it alone would have made 80.
    expect(first).toMatchObject({ erased: 1, held: [{ user: "u0001", reason: "checkouts_left" }] }); expect(asked).toEqual([5]);
    expect(tried(calls)).toEqual(["s2"]);
    // Alone, it gets the whole run, and then it fits.
    expect((await eraseLapsedMembers(db, now, { ...small, proofs })).erased).toBe(0); expect(asked).toEqual([5, 10]);
    expect((await eraseLapsedMembers(db, now, { ...small, proofs })).erased).toBe(1); expect(tried(calls)).toEqual(["s2", "s1"]);
    // One that isn't late yet is held on purpose, so it's no fault.
    const fresh = fakeDb([{ ...row(1), due: "2029-03-15T01:00:00Z" }], { checkouts: { u0001: 20 } });
    expect((await eraseLapsedMembers(fresh.db, now, { ...small, proofs })).faults).toBe(0);
  });

  it("counts a household or record the clean-up couldn't clear as a fault, and still deletes accounts", async () => {
    const { db } = fakeDb([{ ...row(1), due: "2029-03-15T01:00:00Z" }], { stuck: 2 });
    expect(await eraseLapsedMembers(db, new Date("2029-03-15T03:00:00Z"), small)).toMatchObject({ erased: 1, faults: 2 });
  });

  describe("Resend's list of addresses it won't send to", () => {
    const now = new Date("2029-03-15T03:00:00Z"), today = { ...row(1), due: "2029-03-15T01:00:00Z" }, entry = "e169aa45-1ecf-4183-9955-b1499d5701d3", email = "parent+1@example.test";
    const resend = (...answers: [number, object][]) => { const asked: string[] = [];
      vi.stubEnv("RESEND_SUPPRESSIONS_KEY", "re_madeup_key");
      vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => { asked.push(`${init.method} ${url}`); expect(init.redirect).toBe("manual"); const [status, body] = answers.shift()!; return Response.json(body, { status }); }));
      return asked; };
    afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
    it("looks the address up before our copy goes and keeps only the entry's id", async () => {
      const asked = resend([200, { object: "suppression", id: entry, email }]); const { db, calls } = fakeDb([today], { email });
      expect(await eraseLapsedMembers(db, now, small)).toMatchObject({ erased: 1, faults: 0 });
      expect(asked).toEqual(["GET https://api.resend.com/suppressions/parent%2B1%40example.test"]);
      expect(calls.find(c => c.fn === "kwe_erase_noted")?.args).toMatchObject({ subject: "s1", entry });
      expect(JSON.stringify(calls)).not.toContain(email);
    });
    it("deletes as usual when the address isn't on it", async () => {
      resend([404, { name: "not_found" }]); const { db, calls } = fakeDb([today], { email });
      expect((await eraseLapsedMembers(db, now, small)).erased).toBe(1); expect(tried(calls)).toEqual(["s1"]);
    });
    it.each([[401, { name: "restricted_api_key" }], [500, {}], [302, {}], [404, {}], [200, { object: "suppression", id: entry, email: "other@example.test" }], [200, {}]])(
      "keeps the account and answers with a fault when Resend can't say (%i %o)", async (status, body) => {
        resend([status, body]); const { db, calls } = fakeDb([today], { email });
        expect(await eraseLapsedMembers(db, now, small)).toMatchObject({ erased: 0, faults: 1, held: [{ user: "u0001", reason: "suppression_unknown" }] });
        expect(calls.some(c => /erase_lapsed$|erase_noted/.test(c.fn))).toBe(false);
      });
    it("removes entries left from earlier deletions by their id, and tries again for one that stays", async () => {
      const asked = resend([200, { object: "suppression", id: entry, deleted: true }], [404, { name: "not_found" }], [500, {}], [200, {}]);
      const { db, calls } = fakeDb([], { suppressed: [entry, "gone-already", "still-there"] });
      expect(await eraseLapsedMembers(db, now, small)).toMatchObject({ suppressed: 1, faults: 1 });
      expect(asked.slice(0, 3)).toEqual([entry, "gone-already", "still-there"].map(e => `DELETE https://api.resend.com/suppressions/${e}`));
      expect(calls.find(c => c.fn === "kwe_suppressions_removed")?.args).toEqual({ entries: [entry, "gone-already"] });
    });
    it("asks about a hold for each one straight before it goes, leaves a held one alone, and one it can't ask about (roll-130 J01-1)", async () => {
      const asked = resend([200, { object: "suppression", id: entry, deleted: true }], [200, {}]);
      expect(await eraseLapsedMembers(fakeDb([], { suppressed: [entry, "just-held"], entryHeld: (e) => { asked.push(`HELD? ${e}`); return e === "just-held"; } }).db, now, small)).toMatchObject({ suppressed: 0 });
      expect(asked.slice(0, 3)).toEqual([`HELD? ${entry}`, `DELETE https://api.resend.com/suppressions/${entry}`, "HELD? just-held"]); expect(asked.filter(a => a.startsWith("DELETE"))).toHaveLength(1);
      const { db } = fakeDb([], { suppressed: [entry], entryHeld: () => null }), again = resend([200, {}]);
      expect(await eraseLapsedMembers(db, now, small)).toMatchObject({ suppressed: 1 }); expect(again.filter(a => a.startsWith("DELETE"))).toEqual([]);
    });
    it("makes 50 requests and no more in the fullest run: emails sent on the second try, entries left at Resend, and an account that doesn't fit", async () => {
      mocks.words = true; onTestFinished(() => { mocks.words = false; });
      for (const accounts of [[], [row(1)], [row(1), row(2)]]) {
        const went = (id: string): [number, object] => [200, { object: "suppression", id, deleted: true }];
        const asked = resend(went("entry-left-1"), went("entry-left-2"), went("entry-left-3"), [200, {}]);
        const { db, calls, cleared } = fakeDb(accounts, { pending: ["p1", "p2", "p3", "p4", "p5"], email, suppressed: ["entry-left-1", "entry-left-2", "entry-left-3"], checkouts: { u0001: 9, u0002: 9 } });
        let sends = 0; const send = vi.fn(async () => { sends += 1; if (sends % 2) throw new Error("busy"); return { id: "em" }; }), proofs = vi.fn(async () => []);
        const work = (await db.rpc("kws_retention_work", { late_before: now.toISOString(), most: 5 })).data as { jobs: object[] };
        const listed = db.rpc; (db as { rpc: unknown }).rpc = async (fn: string, args: Record<string, unknown>) => { const got = await listed(fn as never, args as never) as { data: unknown };
          return fn === "kws_retention_work" ? { ...got, data: { ...(got.data as object), jobs: (got.data as { jobs: object[] }).jobs.map(j => ({ ...j, confirm: true, email })) } } : got; };
        expect(work.jobs).toHaveLength(5); const before = calls.length; let provider = 0;
        await eraseLapsedMembers(db, now, { ...small, proofs, sender: { name: "outbox", send }, removeProvider: async () => { provider += 1; } });
        // And three this list does not make: two more pages of sign-ins, and the note that the timer ran.
        expect(calls.length - before + cleared.length + asked.length + sends + provider + 3 + proofs.mock.calls.length).toBe(50);
      }
    });
    it("holds the account and answers with a fault when both keys are lost, and only on a site that sends through Resend", async () => {
      vi.stubEnv("RESEND_SUPPRESSIONS_KEY", ""); vi.stubEnv("RESEND_API_KEY", ""); const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
      vi.stubEnv("NOTICES_SENDER", "resend"); const { db, calls } = fakeDb([today], { email });
      expect(await eraseLapsedMembers(db, now, small)).toMatchObject({ erased: 0, faults: 1, held: [{ user: "u0001", reason: "suppression_unknown" }] });
      expect(calls.some(c => /erase_lapsed$|erase_noted/.test(c.fn))).toBe(false);
      expect((await eraseLapsedMembers(fakeDb([]).db, now, small)).faults).toBe(1);
      vi.stubEnv("NOTICES_SENDER", "outbox"); expect(await eraseLapsedMembers(fakeDb([today], { email }).db, now, small)).toMatchObject({ erased: 1, faults: 0 });
      expect(fetcher).not.toHaveBeenCalled();
    });
    it("tells support when the address was on that list, because no email could reach it (roll-113 Q01 J01-4)", async () => {
      mocks.words = true; onTestFinished(() => { mocks.words = false; });
      const send = vi.fn(async () => ({ id: "em" })); resend([200, { object: "suppression", id: entry, email }]);
      expect(await eraseLapsedMembers(fakeDb([today], { email }).db, now, { ...small, sender: { name: "outbox", send } })).toMatchObject({ erased: 1, untold: 1 }); expect(send).not.toHaveBeenCalled();
    });
    it("finds out that the key can't use the list even when nobody is due", async () => {
      resend([401, { name: "restricted_api_key" }]); expect((await eraseLapsedMembers(fakeDb([]).db, now, small)).faults).toBe(1);
      resend([200, {}]); expect((await eraseLapsedMembers(fakeDb([]).db, now, small)).faults).toBe(0);
    });
  });

  it("carries on from its stored place whatever the time of the run, and reaches accounts past the first thousand held", async () => {
    const members = Array.from({ length: 1005 }, (_, i) => row(i + 1));
    const refuse = Object.fromEntries(members.slice(0, 1000).map(m => [m.auth_subject, "payment_in_progress"]));
    const { db, calls } = fakeDb(members, { refuse, removes: true });
    const now = new Date("2029-03-15T03:00:00Z");
    for (let run = 0; run < 201; run += 1) await eraseLapsedMembers(db, now, small);
    expect(new Set(tried(calls)).size).toBe(1005);
    expect(tried(calls)).toHaveLength(1005);
  });

  it("gives deletions left to finish the same turns, so ones that keep failing never block the rest", async () => {
    const pending = Array.from({ length: 12 }, (_, i) => `p${String(i).padStart(2, "0")}`);
    const { db } = fakeDb([], { pending, removes: true });
    const asked: string[] = [];
    const removeProvider = async (_db: SupabaseClient, subject: string) => { asked.push(subject); if (subject < "p07") throw new Error("provider_deletion_pending"); };
    const results = [];
    for (let run = 0; run < 3; run += 1) results.push(await eraseLapsedMembers(db, new Date("2029-03-15T03:00:00Z"), { ...small, removeProvider }));
    expect(asked.slice(0, 12)).toEqual(pending);
    // Every one still unfinished is a fault, not only the ones this run tried.
    expect(results.map(r => [r.pending, r.finished, r.faults])).toEqual([[12, 0, 12], [12, 3, 9], [9, 2, 7]]);
  });

  it("stays inside the host's 50 outgoing requests, and keeps its place when open checkouts make it take fewer", async () => {
    const members = Array.from({ length: 6 }, (_, i) => row(i + 1)), pending = ["p1", "p2", "p3", "p4", "p5"];
    const { db, calls } = fakeDb(members, { pending, checkouts: Object.fromEntries(members.map(m => [m.user_id, 3])) });
    const removeProvider = async () => {};
    await eraseLapsedMembers(db, new Date(), { ...small, removeProvider });
    // 8 + 5 × 3 + 1 × (6 + 3 × 3) = 38. A second would make 53.
    expect(tried(calls)).toEqual(["s1"]);
    await eraseLapsedMembers(db, new Date(), { ...small, removeProvider });
    expect(tried(calls)).toEqual(["s1", "s2"]);
    // With none open: 8 + 5 × 3 + 4 × 6 = 47.
    const usual = fakeDb(members, { pending });
    await eraseLapsedMembers(usual.db, new Date(), { ...small, removeProvider });
    expect(tried(usual.calls)).toHaveLength(4);
    // With an email for each: 8 + 5 × 3 + 2 × (6 + 4) = 43. A third would make 53.
    mocks.words = true; onTestFinished(() => { mocks.words = false; });
    const emailed = fakeDb(members, { pending, email: "a@example.test" });
    await eraseLapsedMembers(emailed.db, new Date(), { ...small, removeProvider, sender: { name: "outbox", send: async () => ({ id: "em" }) } });
    expect(tried(emailed.calls)).toHaveLength(2);
  });

  it("passes read-only proofs that abandoned checkouts have ended, and holds an account whose checkout may still be paid", async () => {
    const { db, calls } = fakeDb([row(1), row(2)]);
    const proofs = vi.fn(async (_db: SupabaseClient, user: string) => {
      if (user === "u0002") throw new Error("payment_in_progress");
      return [{ intent: "i1", provider_session: "cs_test_1" }];
    });
    const result = await eraseLapsedMembers(db, new Date("2029-03-15T00:00:00Z"), { dryRun: false, finish: async () => {}, receipt, proofs });
    expect(proofs).toHaveBeenCalledWith(db, "u0001");
    expect(calls).toContainEqual({ fn: "kws_erase_lapsed", args: expect.objectContaining({ subject: "s1",
      terminal_proofs: [{ intent: "i1", provider_session: "cs_test_1" }] }) });
    expect(calls.some(c => c.fn === "kws_erase_lapsed" && c.args.subject === "s2")).toBe(false);
    expect(result).toMatchObject({ erased: 1, held: [{ user: "u0002", reason: "payment_in_progress" }] });
  });

  it("by default reads the adult's unpaid checkouts and holds the account when no provider proof is possible", async () => {
    const { db, calls } = fakeDb([row(1)], { unpaid: { u0001: [{ id: "i1", session_id: "cs_test_1" }] } });
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    const result = await eraseLapsedMembers(db, new Date(), { dryRun: false, finish: async () => {}, receipt });
    vi.unstubAllEnvs();
    expect(calls.some(c => c.fn === "kws_erase_lapsed")).toBe(false);
    expect(result).toMatchObject({ erased: 0, held: [{ user: "u0001", reason: "payment_in_progress" }] });
  });

  it("fails closed when the listing fails", async () => {
    await expect(eraseLapsedMembers(fakeDb([], { listError: true }).db, new Date(), { dryRun: true })).rejects.toThrow("retention_unavailable");
  });
});

describe("POST /api/ops/retention", () => {
  const SECRET = "x".repeat(40), TIMER = "t".repeat(40);
  const call = (auth: string | null, body: unknown = { mode: "dry-run" }) => POST(new Request("https://app.example/api/ops/retention", {
    method: "POST", headers: auth ? { authorization: auth } : {}, body: JSON.stringify(body) }));
  afterEach(() => { vi.unstubAllEnvs(); });

  it("is off without a long enough secret, and refuses a wrong one before touching the database", async () => {
    const fake = fakeDb([row(1)]); mocks.db = fake.db;
    vi.stubEnv("RETENTION_JOB_SECRET", "");
    expect((await call(`Bearer ${SECRET}`)).status).toBe(404);
    vi.stubEnv("RETENTION_JOB_SECRET", "short");
    expect((await call("Bearer short")).status).toBe(404);
    vi.stubEnv("RETENTION_JOB_SECRET", SECRET);
    expect((await call(null)).status).toBe(404);
    expect((await call(`Bearer ${SECRET}y`)).status).toBe(404);
    expect((await call(`Basic ${SECRET}`)).status).toBe(404);
    expect(fake.calls).toHaveLength(0);
  });

  it("needs an explicit mode, and a dry run reports counts without erasing", async () => {
    vi.stubEnv("RETENTION_JOB_SECRET", SECRET);
    const fake = fakeDb([row(1), row(2)]); mocks.db = fake.db;
    expect((await call(`Bearer ${SECRET}`, {})).status).toBe(400);
    const response = await call(`Bearer ${SECRET}`);
    expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toMatchObject({ found: 2, erased: 0, dryRun: true });
    expect(fake.calls.every(c => c.fn === "kws_retention_work")).toBe(true);
  });

  it("erases only with RETENTION_ERASE=1, the switch the privacy notice reads", async () => {
    vi.stubEnv("RETENTION_JOB_SECRET", SECRET); vi.stubEnv("RETENTION_ERASE", "");
    const fake = fakeDb([row(1)]); mocks.db = fake.db;
    const refused = await call(`Bearer ${SECRET}`, { mode: "erase" });
    expect(refused.status).toBe(409); expect(await refused.json()).toEqual({ error: "erase_off" });
    expect(fake.calls).toHaveLength(0);
  });

  it("answers with a fault when a started deletion still can't be finished, so the timer tells support", async () => {
    vi.stubEnv("RETENTION_JOB_SECRET", SECRET); vi.stubEnv("RETENTION_TIMER_SECRET", TIMER); vi.stubEnv("RETENTION_ERASE", "1");
    mocks.db = fakeDb([]).db;
    expect((await call(`Bearer ${SECRET}`, { mode: "erase" })).status).toBe(200);
    // This made-up database has no sign-in service, so the stored deletion can't finish.
    mocks.db = fakeDb([], { pending: ["p1"] }).db;
    const stuck = await call(`Bearer ${SECRET}`, { mode: "erase" });
    expect(stuck.status).toBe(500); expect(await stuck.json()).toMatchObject({ pending: 1, finished: 0 });
    // An unused sign-in that can't be removed is a fault too. One that signed in meanwhile isn't, nor is an open payment.
    const due = [{ auth_subject: "a1", due: "2024-01-01T00:00:00Z" }];
    const refusing = fakeDb([], { signIns: due, signInRefuse: ["a1"] }); mocks.db = refusing.db;
    expect((await call(`Bearer ${SECRET}`, { mode: "erase" })).status).toBe(200);
    vi.mocked(refusing.db.rpc).mockImplementation(((fn: string) => Promise.resolve(fn === "kws_erase_lapsed_signins" ? { data: { found: 1, erased: 0, held: 0, faults: 1 }, error: null }
      : { data: fn === "kws_retention_work" ? { pending: 0, jobs: [], found: 0, overdue: 0, accounts: [], signins: 1 } : null, error: null })) as never);
    expect((await call(`Bearer ${SECRET}`, { mode: "erase" })).status).toBe(500);
    // An open payment holds an account on purpose, until it has held it for days. A run with a fault proves nothing.
    const today = { ...row(1), due: new Date(Date.now() - 3_600_000).toISOString() };
    const held = fakeDb([today], { refuse: { s1: "payment_in_progress" } }); mocks.db = held.db;
    expect((await call(`Bearer ${TIMER}`, { mode: "erase" })).status).toBe(200);
    expect(held.calls.some(c => c.fn === "kws_note_retention_run")).toBe(true);
    const old = fakeDb([row(1)], { refuse: { s1: "payment_in_progress" } }); mocks.db = old.db;
    const late = await call(`Bearer ${TIMER}`, { mode: "erase" });
    expect(late.status).toBe(500); expect(late.headers.get("x-overdue")).toBe("1");
    expect(old.calls.some(c => c.fn === "kws_note_retention_run")).toBe(false);
  });
});

describe("what the run leaves for a person", () => {
  const SECRET = "x".repeat(40);
  const call = (body: unknown) => POST(new Request("https://app.example/api/ops/retention", { method: "POST", headers: { authorization: `Bearer ${SECRET}` }, body: JSON.stringify(body) }));
  afterEach(() => { vi.unstubAllEnvs(); });
  it("answers with both counts while the run itself is fine, and forgets the untold ones once support has heard", async () => {
    vi.stubEnv("RETENTION_JOB_SECRET", SECRET); vi.stubEnv("RETENTION_TIMER_SECRET", "t".repeat(40)); vi.stubEnv("RETENTION_ERASE", "1");
    const fake = fakeDb([], { untold: 2, holdsDue: 1 }); mocks.db = fake.db;
    const run = await call({ mode: "erase" }); expect([run.status, run.headers.get("x-untold"), run.headers.get("x-holds-due")]).toEqual([200, "2", "1"]);
    expect(await (await call({ mode: "told", untold: 2 })).json()).toEqual({ cleared: true });
    for (const untold of [undefined, 0, "2", 1.5]) expect((await call({ mode: "told", untold })).status).toBe(400);
    expect(fake.calls.filter(c => c.fn === "kwe_confirmations_told").map(c => c.args)).toEqual([{ told: 2 }]);
  });
});

describe("deletion really runs (Astra Q03 J01-9)", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it("only a run with the timer's own key is proof, never one started by hand (Astra roll-44 Q05 J01-9)", async () => {
    const SECRET = "x".repeat(40), TIMER = "t".repeat(40);
    vi.stubEnv("RETENTION_JOB_SECRET", SECRET); vi.stubEnv("RETENTION_TIMER_SECRET", TIMER); vi.stubEnv("RETENTION_ERASE", "1");
    const noted = async (secret: string, body: object, headers: Record<string, string> = {}) => {
      const fake = fakeDb([]); mocks.db = fake.db;
      expect((await POST(new Request("https://app.example/api/ops/retention", { method: "POST",
        headers: { authorization: `Bearer ${secret}`, ...headers }, body: JSON.stringify(body) }))).status).toBe(200);
      return fake.calls.some(c => c.fn === "kws_note_retention_run");
    };
    // Exactly what the timer sends.
    const [job] = dueJobs(new Date("2027-01-10T03:00:00Z")).filter(j => j.name === "retention");
    expect(await noted(TIMER, job.body)).toBe(true);
    expect(await noted(SECRET, job.body)).toBe(false);
    expect(await noted(SECRET, { mode: "erase", scheduled: true })).toBe(false);
    expect(await noted(TIMER, { mode: "dry-run" })).toBe(false);
    // Everything from the internet carries this header.
    expect(await noted(TIMER, job.body, { "cf-connecting-ip": "192.0.2.1" })).toBe(false);
    // With one key for both, nothing can tell the timer from a person.
    vi.stubEnv("RETENTION_TIMER_SECRET", SECRET); expect(await noted(SECRET, job.body)).toBe(false);
  });
  it("answers a watcher outside our own timer with yes or no and nothing else (Astra roll-44 Q05 J01-17)", async () => {
    const answer = async () => { const response = await GET(); return [response.status, await response.json()]; };
    mocks.db = { rpc: async () => ({ data: new Date().toISOString(), error: null }) };
    expect(await answer()).toEqual([503, { running: false }]); // switched off
    vi.stubEnv("RETENTION_TIMER_SECRET", "t".repeat(40)); vi.stubEnv("RETENTION_ERASE", "1"); expect(await answer()).toEqual([200, { running: true }]);
    mocks.db = { rpc: async () => ({ data: new Date(Date.now() - 14 * 3_600_000).toISOString(), error: null }) }; expect(await answer()).toEqual([503, { running: false }]);
  });
  it("counts only while the timer has run it lately, whatever the switches say", async () => {
    const { deletionRuns } = await import("../lib/billing/retention-run");
    const now = Date.parse("2027-02-10T12:00:00Z"), says = (data: unknown, error: unknown = null) => { mocks.db = { rpc: async () => ({ data, error }) }; };
    says("2027-02-10T09:00:00Z");
    expect(await deletionRuns(now)).toBe(false); // switched off
    vi.stubEnv("RETENTION_TIMER_SECRET", "x".repeat(40)); vi.stubEnv("RETENTION_ERASE", "1");
    expect(await deletionRuns(now)).toBe(true);
    // One missed run doesn't change the notice, even when the clocks go back, or when the next one is a little late. Two do.
    for (const [ran, runs] of [["2027-02-10T00:00:00Z", true], ["2027-02-09T22:35:00Z", true], ["2027-02-09T22:29:00Z", false], ["2027-02-09T18:00:00Z", false],
      // The database's clock may be a little ahead. Further ahead proves nothing.
      ["2027-02-10T12:04:00Z", true], ["2027-02-10T12:06:00Z", false], ["2027-02-11T11:00:00Z", false]] as const) {
      says(ran); expect(await deletionRuns(now), ran).toBe(runs);
    }
    for (const [data, error] of [["2027-02-09T11:00:00Z", null], [null, null], [null, { message: "down" }]]) {
      says(data, error); expect(await deletionRuns(now)).toBe(false);
    }
    mocks.db = null; expect(await deletionRuns(now)).toBe(false);
  });
});
