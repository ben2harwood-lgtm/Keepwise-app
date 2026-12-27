import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ACCOUNTS_PER_RUN, eraseLapsedMembers, retentionRunTime } from "../lib/billing/retention";
import { receiptHash } from "../lib/account-erasure";

const mocks = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/db", () => ({ getDb: () => mocks.db }));
import { POST } from "../app/api/ops/retention/route";

const row = (i: number) => ({ user_id: `u${String(i).padStart(4, "0")}`, auth_subject: `s${i}`, due: `2024-01-01T00:00:${String(i % 60).padStart(2, "0")}Z` });
/** A fake database: `members` is the full lapsed list; kws_lapsed_members pages it by (ended, id). */
function fakeDb(members: ReturnType<typeof row>[], opts: { pending?: string[]; refuse?: Record<string, string>; listError?: boolean; unpaid?: Record<string, unknown[]>;
  signIns?: { auth_subject: string; due: string }[]; signInRefuse?: string[] } = {}) {
  const signIns = [...(opts.signIns ?? [])];
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const rpc = vi.fn(async (fn: string, args: Record<string, unknown>) => {
    calls.push({ fn, args });
    if (fn === "kws_set_access_days") return { data: null, error: null };
    if (fn === "kws_lapsed_signins") {
      const sorted = [...(opts.signIns ?? [])].sort((a, b) => a.due.localeCompare(b.due) || a.auth_subject.localeCompare(b.auth_subject));
      const after = args.after_due ? sorted.findIndex(m => m.due === args.after_due && m.auth_subject === args.after_id) + 1 : 0;
      return { data: sorted.slice(after, after + (args.max_rows as number)), error: null };
    }
    if (fn === "kws_clear_short_records") return { data: { receipts: 0, codes: 0, grants: 0 }, error: null };
    if (fn === "kws_note_retention_run") return { data: null, error: null };
    // The database deletes them itself, each under its own lock (tests-db/retention-cover.test.ts).
    if (fn === "kws_erase_lapsed_signins") {
      const mine = signIns.splice(0, args.max_rows as number);
      const held = mine.filter(m => opts.signInRefuse?.includes(m.auth_subject)).length;
      return { data: { found: mine.length, erased: mine.length - held, held, faults: 0 }, error: null };
    }
    if (fn === "kws_lapsed_members") {
      if (opts.listError) return { data: null, error: { message: "boom" } };
      const sorted = [...members].sort((a, b) => a.due.localeCompare(b.due) || a.user_id.localeCompare(b.user_id));
      const after = args.after_due ? sorted.findIndex(m => m.due === args.after_due && m.user_id === args.after_id) + 1 : 0;
      return { data: sorted.slice(after, after + (args.max_rows as number)), error: null };
    }
    if (fn === "kws_erase_lapsed") {
      const reason = opts.refuse?.[args.subject as string];
      return { data: null, error: reason ? { message: `P0001: ${reason}` } : null };
    }
    throw new Error(fn);
  });
  const not = vi.fn(() => ({ limit: async () => ({ data: (opts.pending ?? []).map(subject => ({ receipt_hash: `h-${subject}`, subject })), error: null }) }));
  const cleared: string[] = [];
  const update = vi.fn(() => ({ eq: async (_col: string, hash: string) => { cleared.push(hash); return { error: null }; } }));
  // billing_intents: the unpaid checkouts read for terminal proofs (none unless `unpaid` names the user).
  const intents = (user: string) => { const chain = { eq: (col: string, v: string) => { if (col === "user_id") user = v; return chain; },
    is: () => chain, then: (ok: (r: unknown) => unknown) => ok({ data: opts.unpaid?.[user] ?? [], error: null }) }; return chain; };
  const from = vi.fn((table: string) => table === "billing_intents" ? { select: () => intents("") } : { select: () => ({ not }), update });
  return { db: { rpc, from } as unknown as SupabaseClient, calls, from, not, cleared };
}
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
    expect(calls.map(c => c.fn)).toEqual(["kws_lapsed_signins", "kws_lapsed_members"]); // it only reads
    expect(calls[1]).toEqual({ fn: "kws_lapsed_members", args: { at: "2029-03-14T23:59:00.000Z", max_rows: 500 } });
    expect(calls.some(c => c.fn === "kws_erase_lapsed")).toBe(false); expect(finish).not.toHaveBeenCalled();
    expect(result).toMatchObject({ pending: 1, finished: 0, found: 3, erased: 0, held: [], dryRun: true });
  });

  it("mirrors the access period first, then lists and deletes abandoned sign-ups through the locked re-check (Astra, PR 76 round 7)", async () => {
    const signIns = Array.from({ length: 101 }, (_, i) => ({ auth_subject: `a${String(i).padStart(3, "0")}`, due: "2028-01-01T00:00:00Z" }));
    const { db, calls } = fakeDb([], { signIns, signInRefuse: ["a003"] });
    const result = await eraseLapsedMembers(db, new Date("2029-03-15T00:00:00Z"), { dryRun: false, finish: vi.fn(), receipt, accessDays: 365 });
    expect(calls[0]).toEqual({ fn: "kws_set_access_days", args: { days: 365 } });
    // The short time limits go before any account, in one request each.
    expect(calls.map(c => c.fn)).toEqual(["kws_set_access_days", "kws_clear_short_records", "kws_erase_lapsed_signins", "kws_lapsed_members", "kws_note_retention_run"]);
    expect(result.signIns).toEqual({ found: 101, erased: 100, held: 1 });
    const dry = fakeDb([], { signIns });
    expect((await eraseLapsedMembers(dry.db, new Date("2029-03-15T00:00:00Z"), { dryRun: true, receipt })).signIns).toEqual({ found: 101, erased: 0, held: 0 });
    expect(dry.calls.some(c => c.fn === "kws_erase_lapsed_signins")).toBe(false);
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
    expect(second.from).toHaveBeenCalledWith("kwe_erasure_jobs"); expect(second.not).toHaveBeenCalledWith("subject", "is", null);
    expect(removeProvider).toHaveBeenCalledWith(second.db, "s1"); expect(second.cleared).toEqual(["h-s1"]);
    expect(rederived).not.toHaveBeenCalled(); expect(run2).toMatchObject({ pending: 1, finished: 1 });
  });

  it("pages past held accounts so they never block later ones, up to the run's cap", async () => {
    const members = Array.from({ length: 250 }, (_, i) => row(i + 1));
    const refuse = Object.fromEntries(members.slice(0, 120).map(m => [m.auth_subject, "payment_in_progress"]));
    const { db, calls } = fakeDb(members, { refuse });
    const result = await eraseLapsedMembers(db, new Date(), { dryRun: false, finish: async () => {}, receipt });
    expect(result).toMatchObject({ found: 250, erased: 130 }); expect(result.held).toHaveLength(120);
    expect(calls.filter(c => c.fn === "kws_lapsed_members")).toHaveLength(1);
    const capped = await eraseLapsedMembers(fakeDb(members).db, new Date(), { dryRun: true, maxAccounts: 150 });
    expect(capped.found).toBe(150);
  });

  it("deletes a few accounts a run, inside the host's request limit, and takes turns past held ones (Astra Q03 J01-8)", async () => {
    const members = Array.from({ length: 12 }, (_, i) => row(i + 1)), held = members.slice(0, 6).map(m => m.auth_subject);
    const refuse = Object.fromEntries(held.map(s => [s, "payment_in_progress"]));
    const tried = new Set<string>();
    for (let run = 0; run < 12; run += 1) {
      const { db, calls } = fakeDb(members, { refuse });
      const result = await eraseLapsedMembers(db, new Date(Date.parse("2029-03-15T03:00:00Z") + run * 6 * 3_600_000), { dryRun: false, finish: async () => {}, receipt, perRun: ACCOUNTS_PER_RUN });
      const mine = calls.filter(c => c.fn === "kws_erase_lapsed").map(c => String(c.args.subject));
      expect(mine).toHaveLength(ACCOUNTS_PER_RUN); mine.forEach(s => tried.add(s));
      // These have waited for years, so each one left behind is a fault support hears about.
      expect(result.faults).toBe(members.length - result.erased);
    }
    expect(tried.size).toBe(12);
    // One that fell due yesterday can wait for the next run.
    const fresh = members.map(m => ({ ...m, due: "2029-03-14T00:00:00Z" }));
    expect((await eraseLapsedMembers(fakeDb(fresh).db, new Date("2029-03-15T00:00:00Z"), { dryRun: false, finish: async () => {}, receipt, perRun: ACCOUNTS_PER_RUN })).faults).toBe(0);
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
  const SECRET = "x".repeat(40);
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
    expect(fake.calls.every(c => c.fn === "kws_lapsed_members" || c.fn === "kws_lapsed_signins")).toBe(true);
  });

  it("erases only with RETENTION_ERASE=1, the switch the privacy notice reads", async () => {
    vi.stubEnv("RETENTION_JOB_SECRET", SECRET); vi.stubEnv("RETENTION_ERASE", "");
    const fake = fakeDb([row(1)]); mocks.db = fake.db;
    const refused = await call(`Bearer ${SECRET}`, { mode: "erase" });
    expect(refused.status).toBe(409); expect(await refused.json()).toEqual({ error: "erase_off" });
    expect(fake.calls).toHaveLength(0);
  });

  it("answers with a fault when a started deletion still can't be finished, so the timer tells support", async () => {
    vi.stubEnv("RETENTION_JOB_SECRET", SECRET); vi.stubEnv("RETENTION_ERASE", "1");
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
      : { data: fn === "kws_lapsed_members" ? [] : null, error: null })) as never);
    expect((await call(`Bearer ${SECRET}`, { mode: "erase" })).status).toBe(500);
    // An open payment holds an account on purpose, until it has held it for days. A run with a fault proves nothing.
    const today = { ...row(1), due: new Date(Date.now() - 3_600_000).toISOString() };
    const held = fakeDb([today], { refuse: { s1: "payment_in_progress" } }); mocks.db = held.db;
    expect((await call(`Bearer ${SECRET}`, { mode: "erase" })).status).toBe(200);
    expect(held.calls.some(c => c.fn === "kws_note_retention_run")).toBe(true);
    const old = fakeDb([row(1)], { refuse: { s1: "payment_in_progress" } }); mocks.db = old.db;
    expect((await call(`Bearer ${SECRET}`, { mode: "erase" })).status).toBe(500);
    expect(old.calls.some(c => c.fn === "kws_note_retention_run")).toBe(false);
  });
});

describe("deletion really runs (Astra Q03 J01-9)", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it("counts only while a run finished in the last day, whatever the switches say", async () => {
    const { deletionRuns } = await import("../lib/billing/retention-run");
    const now = Date.parse("2027-02-10T12:00:00Z"), says = (data: unknown, error: unknown = null) => { mocks.db = { rpc: async () => ({ data, error }) }; };
    says("2027-02-10T09:00:00Z");
    expect(await deletionRuns(now)).toBe(false); // switched off
    vi.stubEnv("RETENTION_JOB_SECRET", "x".repeat(40)); vi.stubEnv("RETENTION_ERASE", "1");
    expect(await deletionRuns(now)).toBe(true);
    for (const [data, error] of [["2027-02-09T11:00:00Z", null], [null, null], [null, { message: "down" }]]) {
      says(data, error); expect(await deletionRuns(now)).toBe(false);
    }
    mocks.db = null; expect(await deletionRuns(now)).toBe(false);
  });
});
