/** Deleting an account asked for by email (`npm run test:db`): scripts/delete-account on real PostgreSQL. Made-up people only. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { arrivedAt, makeReference, requestProof, runDeletion } from "../scripts/delete-account/run";
import { getDb } from "../lib/db";
import { finishErasure } from "../lib/account-erasure";
import { eraseLapsedMembers } from "../lib/billing/retention";

/** The deletion email's words count as approved only where a test says so. */
const words = vi.hoisted(() => ({ on: false }));
vi.mock("../lib/trust/claims", async original => { const real = await original<typeof import("../lib/trust/claims")>();
  return { ...real, claimSignedOff: (id: string) => words.on || real.claimSignedOff(id) }; });

let stack: Awaited<ReturnType<typeof startStack>>; let db: SupabaseClient;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});
beforeAll(async () => {
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "delete-account"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3994", reset: true });
  Object.assign(process.env, stack.env); db = getDb()!;
});
afterAll(async () => { await stack?.stop(); });
beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("BILLING_MODE", "off");
});

const one = async (sql: string, args: unknown[] = []) => (await stack.sql(sql, args)).rows[0];
let count = 0;
/** Joined three days ago. The request came yesterday. */
async function person({ joined = true } = {}) {
  const email = `person-${++count}@example.test`;
  const subject = await signIn(email);
  const id = joined ? await account(email, subject) : "";
  return { email, subject, id };
}
const signIn = async (email: string, ago = "3 days") =>
  (await one("insert into auth.users (email, email_confirmed_at, last_sign_in_at, created_at) values ($1, now(), now(), now() - $2::interval) returning id", [email, ago])).id as string;
const account = async (email: string, subject: string | null, ago = "3 days") =>
  (await one("insert into users (email, auth_subject, created_at) values ($1, $2, now() - $3::interval) returning id", [email, subject, ago])).id as string;
/** A paid membership, over unless told otherwise. */
async function member(status = "canceled") {
  const who = await person(); const tag = randomUUID().replace(/-/g, "");
  const intent = await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [who.subject]);
  const sub = await one(`insert into billing_subscriptions(user_id, auth_subject, intent_id, provider_subscription, plan, status, access_starts,
      current_period_end, status_at, contract_made, ended_at) values ($1, $2, $3, $4, 'family-month', $5, now() - interval '40 days', now() - interval '9 days', now(),
      now() - interval '40 days', case when $5 = 'canceled' then now() - interval '9 days' end) returning id`, [who.id, who.subject, intent.id, `sub_${tag}`, status]);
  await stack.sql(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
    values ($1, $2, $3, 1100, 'GBP', false, now() - interval '40 days', now() - interval '9 days')`, [`in_${tag}`, sub.id, `pi_${tag}`]);
  await stack.sql("update billing_intents set paid_at = now() - interval '40 days', payment_id = $2, session_id = $3 where id = $1", [intent.id, `pi_${tag}`, `cs_test_${tag}`]);
  return { ...who, sub: sub.id as string, invoice: `in_${tag}` };
}
type Answer = string | (() => Promise<string>);
const uk = (at: number) => new Date(at).toLocaleString("sv-SE", { timeZone: "Europe/London" }).slice(0, 16);
const ARRIVED = uk(Date.now() - 86_400_000);
/** Makes the list. `decisions` are delete or keep, one for each form record. */
const prepare = (email: string, decisions: string[] = [], number = "CASE-1") => talk("prepare", "yes", "yes", number, email, ARRIVED, ...decisions);
/** What Ben copies into his note. */
const noteOf = (text: string) => ({ code: /Code {12}([A-Z0-9-]{11})/.exec(text)?.[1] ?? "AAAAA-AAAAA", remove: /Delete {10}(\d+)/.exec(text)?.[1] ?? "0",
  keep: /Keep {12}(\d+)/.exec(text)?.[1] ?? "0", began: /began {3}(.+)/.exec(text)?.[1] ?? "none" });
const approved = async (email: string, decisions: string[] = []) => {
  const made = await prepare(email, decisions); expect(made.text, made.text).toContain("Nothing is approved yet."); return noteOf(made.text);
};
const remove = (email: string, note: ReturnType<typeof noteOf>, ...answers: Answer[]) =>
  talk("delete", "yes", "case-1", email, note.code, note.remove, note.keep, note.began, ...answers);
/** The account holder agreed when it's safe to delete it. */
const sure = ["yes"];
/** The whole way: a list, Ben's approval of it, then the deletion. Stops with the list if that was refused. */
async function run(email: string, decisions: string[], ...answers: Answer[]) {
  const made = await prepare(email, decisions);
  return made.result === "prepared" ? remove(email, noteOf(made.text), ...answers) : made;
}
const enquiry = async (email: string, ago = "2 days") =>
  (await one("insert into enquiries (kind, contact_name, email, created_at) values ('concierge', 'Made-up Person', $1, now() - $2::interval) returning id", [email, ago])).id as string;
const enquiries = async (email: string) => (await one("select count(*)::int as n from enquiries where email = $1", [email])).n;
const CONTACT = "Never write to the account's inbox, and tell nobody whether there is an account.";
const referenceIn = (text: string) => /record now: ([a-f0-9-]{29})/.exec(text)![1];
/** What the proof shows about the account, and about the form records in turn. Both are yes unless a test says otherwise. */
let proof = { account: "yes", records: [] as string[], list: "yes" };
afterEach(() => { proof = { account: "yes", records: [], list: "yes" }; });
/** Answers in order. A function runs first, so something can change while the question waits. */
async function talk(...answers: Answer[]) {
  const said: string[] = []; const left = [...answers];
  const result = await runDeletion({ say: (line) => { said.push(line); }, ask: async (question) => {
    said.push(question);
    if (question.startsWith("Does the proof Ben wrote down")) return proof.account;
    if (question.startsWith("Does the proof show")) return proof.records.shift() ?? "yes";
    if (question.startsWith("This address is on Resend's list")) return proof.list;
    const next = left.shift();
    if (next === undefined) throw new Error(`no answer left for: ${question}`);
    return typeof next === "string" ? next : next();
  }, secret: async () => { throw new Error("no keys here"); } }, db);
  return { result, text: said.join("\n"), unasked: left.length };
}
/** Every table, searched for the address and the two ids. */
async function traces(...values: string[]) {
  const tables = (await stack.sql(`select table_schema || '.' || quote_ident(table_name) as name from information_schema.tables
    where table_schema in ('public', 'auth') and table_type = 'BASE TABLE'`)).rows as { name: string }[];
  const found: string[] = [];
  for (const { name } of tables) for (const value of values)
    if ((await one(`select count(*)::int as n from ${name} t where strpos(lower(t::text), $1) > 0`, [value.toLowerCase()])).n) found.push(`${name}: ${value}`);
  return found;
}
const everything = async () => {
  const all: Record<string, unknown> = {};
  for (const name of ["auth.users", "users", "billing_intents", "billing_subscriptions", "billing_payments", "kwe_erasure_jobs", "enquiries", "plus_interest", "quiz_responses"])
    all[name] = (await stack.sql(`select t::text from ${name} t order by 1`)).rows;
  return all;
};

describe("deleting an account asked for by email", () => {
  it("shows what they pay Apple and a purchase still waiting, and never holds the deletion for it (Astra roll-113 H05 J01-4)", async () => {
    const free = await person(); const none = await prepare(free.email); expect(none.text).toMatch(/Apple {11}none/); expect(none.text).not.toContain("apps.apple.com");
    let n = 0;
    const pays = (id: string, status: string, renews = true, days = 25) => stack.sql("select kwa_apply($1)", [{ original: `30000${Date.now()}${++n}`, token: id, product: "uk.keepwise.family.monthly",
      environment: "Production", own_only: false, plan: "family-month", status, auto_renew: renews, grace_until: null, signed_at: new Date().toISOString(),
      transactions: [{ id: `40000${Date.now()}${n}`, token: id, purchased_at: new Date(Date.now() - 40 * 86_400_000).toISOString(), expires_at: new Date(Date.now() + days * 86_400_000).toISOString(),
        price_milli: 11000, currency: "GBP", signed_at: new Date().toISOString(), revoked_at: null, replaced: false }] }]);
    for (const [status, renews, days, says, warns] of [["active", true, 25, /Apple {11}running, paid until .+ It renews automatically/, true], ["active", false, 25, /It won't renew/, true],
      ["retry", true, -1, /couldn't take the last payment and may try again/, true], ["expired", false, -1, /Apple {11}ended/, false]] as const) {
      const who = await person(); await pays(who.id, status, renews, days); const { text } = await prepare(who.email);
      expect(text, status).toMatch(says); expect(text.includes("doesn't stop Apple charging them"), status).toBe(warns);
    }
    const who = await person(); await stack.sql("select kwa_wait($1, 'uk.keepwise.family.monthly', $2)", [who.id, randomUUID()]);
    const made = await prepare(who.email); expect(made.text).toMatch(/Apple purchase {2}started and not finished, held until 20/); expect(made.text).toContain("Apple charges them and nothing opens");
    const paying = await person(); await pays(paying.id, "active");
    for (const one of [who, paying]) { const { result, text } = await run(one.email, [], ...sure, one.email); expect(result).toBe("deleted"); expect(text).toMatch(/Apple/); }
  });
  it("shows who it is, then removes every trace of them and nobody else, keeping the payment", async () => {
    const other = await member(); const who = await member(); await enquiry(who.email);
    const made = await prepare(`  ${who.email.toUpperCase()} `, ["delete"]);
    expect(made.result).toBe("prepared"); expect(made.text).toMatch(/Joined {10}\d/); expect(made.text).toMatch(/Membership {6}ended/); expect(made.text).toMatch(/Paid orders {5}1/);
    const { result, text } = await remove(who.email, noteOf(made.text), ...sure, who.email);
    expect(result).toBe("deleted"); expect(text).toContain("Removed    the account, the sign-in, 1 form record");
    for (const screen of [made.text, text]) expect(screen).not.toContain(who.email); // The operator typed it. The script never adds it to the screen.
    expect(text).toContain("Don't tell them yet."); expect(await traces(who.email, who.subject, who.id)).toEqual([]);
    expect((await one("select count(*)::int as n from billing_payments where invoice_id = $1", [who.invoice])).n).toBe(1);
    expect(await one("select user_id, auth_subject from billing_subscriptions where id = $1", [who.sub])).toEqual({ user_id: null, auth_subject: null });
    expect((await traces(other.email)).length).toBeGreaterThan(1);
  });

  it.each([
    ["no agreed time", [""]], ["a time they haven't agreed", ["no"]],
    ["a different address", [...sure, "someone-else@example.test"]], ["just yes", [...sure, "yes"]], ["nothing typed", [...sure, ""]],
  ])("deletes nothing after %s", async (_, answers) => {
    const who = await member(); const before = await everything();
    const { result, text } = await run(who.email, [], ...answers);
    expect(result).toBe("stopped"); expect(text).toContain("Nothing was deleted."); expect(await everything()).toEqual(before);
  });

  it.each(["active", "trialing", "past_due", "unpaid", "paused", "incomplete"])("refuses while a membership is %s, without sending anyone to the inbox", async (status) => {
    const who = await member(status); const before = await everything();
    const { result, text } = await prepare(who.email);
    expect(result).toBe("stopped"); expect(text).toContain("A membership is still running. Don't end it, and don't ask them to sign in."); expect(await everything()).toEqual(before);
  });

  it("refuses when a membership starts after the approval, or while the questions wait", async () => {
    const who = await member(); const note = await approved(who.email);
    const start = () => stack.sql("update billing_subscriptions set status = 'active', ended_at = null where id = $1", [who.sub]);
    const during = await remove(who.email, note, ...sure, async () => { await start(); return who.email; });
    for (const { result, text } of [during, await remove(who.email, note)]) { expect(result).toBe("stopped"); expect(text).toContain("A membership is still running."); }
    expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
  });

  it("sets aside a checkout that never reached Stripe, and refuses one that did unless Stripe can be asked", async () => {
    const early = await person(); await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [early.subject]);
    expect((await run(early.email, [], ...sure, early.email)).result).toBe("deleted");
    const late = await person(); const intent = await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [late.subject]);
    const reached = () => stack.sql("update billing_intents set session_id = 'cs_test_madeup1' where id = $1", [intent.id]);
    const during = await run(late.email, [], ...sure, async () => { await reached(); return late.email; });
    for (const { result, text } of [during, await prepare(late.email)]) { expect(result).toBe("stopped"); expect(text).toContain("BILLING_MODE is off"); }
    vi.stubEnv("BILLING_MODE", "test");
    const unasked = await run(late.email, [], ...sure, late.email);
    expect(unasked.result).toBe("stopped"); expect(unasked.text).toContain("Stripe couldn't be asked");
    expect(await one("select id from users where id = $1", [late.id])).toBeTruthy();
  });

  it("finishes a deletion the member began when their sign-in could not be removed, without asking them to sign in", async () => {
    const who = await member(); await stack.sql("select kwe_erase_account($1, $2)", [who.subject, "e".repeat(64)]);
    const made = await prepare(who.email); expect(made.text).toContain("This finishes it.");
    const { result, text } = await remove(who.email, noteOf(made.text), ...sure, who.email);
    expect(result).toBe("deleted"); expect(text).toContain("Removed    the sign-in, 0 form records"); expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("can be asked again about a finished deletion, by its reference only", async () => {
    const who = await member(); const { text } = await run(who.email, [], ...sure, who.email);
    const again = await prepare(who.email); // As someone would after losing the first screen.
    expect(again.result).toBe("stopped"); expect(again.text).toContain("It doesn't show that an earlier deletion finished."); expect(again.text).not.toContain("Deleted");
    const known = await talk(referenceIn(text), who.email);
    expect(known.result).toBe("deleted"); expect(known.text).toContain("is finished."); expect(known.text).toContain("Removed    the account, the sign-in, 0 form records");
  });

  it("never says nothing was deleted when the first step may still be running", async () => {
    const who = await member(); const note = await approved(who.email); const real = db.rpc.bind(db);
    const slow = vi.spyOn(db, "rpc").mockImplementation(((name: string, args: never) => name === "kwe_delete_checked"
      ? Promise.resolve({ data: null, error: { message: "timed out" } }) : real(name, args)) as never);
    const { result, text } = await remove(who.email, note, ...sure, who.email); slow.mockRestore();
    expect(result).toBe("unfinished"); expect(text).toContain("NOT CONFIRMED"); expect(text).not.toContain("Nothing was deleted");
  });

  it("carries on when the answer to the first step is lost", async () => {
    const who = await member(); const note = await approved(who.email); const real = db.rpc.bind(db);
    const lost = vi.spyOn(db, "rpc").mockImplementation(((name: string, args: never) => name === "kwe_delete_checked"
      ? real(name, args).then(() => ({ data: null, error: { message: "fetch failed" } })) : real(name, args)) as never);
    const { result } = await remove(who.email, note, ...sure, who.email); lost.mockRestore();
    expect(result).toBe("deleted"); expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("removes the sign-in record of someone who asked for a code and never joined", async () => {
    const who = await person({ joined: false }); const made = await prepare(who.email); expect(made.text).toContain("a sign-in record and no account");
    expect((await remove(who.email, noteOf(made.text), ...sure, "no")).result).toBe("stopped"); expect(await traces(who.email)).toEqual([`auth.users: ${who.email}`]);
    const { result } = await remove(who.email, noteOf(made.text), ...sure, who.email);
    expect(result).toBe("deleted"); expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("refuses an account whose sign-in record has another address, or none attached, and two that match", async () => {
    const moved = await person(); await stack.sql("update auth.users set email = $2 where id = $1", [moved.subject, `new-${moved.email}`]);
    expect((await prepare(moved.email)).text).toContain("a different address from the account");
    expect((await prepare(`new-${moved.email}`)).text).toContain("belongs to an account with a different address");
    const loose = await person(); await stack.sql("update users set auth_subject = null where id = $1", [loose.id]);
    expect((await prepare(loose.email)).text).toContain("no sign-in record attached");
    const who = await person(); await stack.sql("update users set email = initcap(email) where id = $1", [who.id]);
    expect((await prepare(who.email)).text).toContain("This address has an account");
    await account(who.email, null); expect((await prepare(who.email)).text).toContain("More than one record");
  });

  it("changes nothing for an unknown address, a wrong date or missing settings, and says only what it looked at", async () => {
    const before = await everything(); const nobody = await prepare("nobody@example.test");
    expect(nobody.result).toBe("stopped"); expect(nobody.text).toContain("This looked only for an account, a sign-in and form records with this exact address."); expect(nobody.text).not.toMatch(/Nothing was found|There is no account/);
    const reference = await talk(makeReference("nobody@example.test"), "nobody@example.test");
    expect(reference.result).toBe("stopped"); expect(reference.text).toContain("Nothing was found with this reference in this project."); expect(reference.text).not.toMatch(/Deleted/);
    expect((await prepare("not an address")).result).toBe("stopped");
    for (const at of ["2026-02-31 10:00", "yesterday", uk(Date.now() + 86_400_000)]) expect((await talk("prepare", "yes", "yes", "CASE-1", "nobody@example.test", at)).text).toContain("isn't a date and time in the past");
    vi.stubEnv("BILLING_MODE", ""); expect((await talk()).text).toContain("BILLING_MODE must be");
    vi.stubEnv("BILLING_MODE", "off"); vi.stubEnv("SUPABASE_URL", "http://project.example.test"); expect((await talk()).text).toContain("SUPABASE_URL must be https://");
    expect(await everything()).toEqual(before);
  });
  it("reads the time a request arrived as UK time", () => {
    const means = (typed: string) => { const at = arrivedAt(typed); return at && [new Date(at.from).toISOString(), new Date(at.to).toISOString()]; };
    expect(means("2026-07-01 12:00")).toEqual(["2026-07-01T11:00:00.000Z", "2026-07-01T11:01:00.000Z"]);
    expect(means("2026-12-01 12:00:43")).toEqual(["2026-12-01T12:00:43.000Z", "2026-12-01T12:00:44.000Z"]);
    // The hour that comes twice means either, unless the email's own offset says which. The one that never comes means nothing.
    expect(means("2026-10-25 01:30")).toEqual(["2026-10-25T00:30:00.000Z", "2026-10-25T01:31:00.000Z"]);
    expect(means("2026-10-25 01:30:05 +01:00")).toEqual(["2026-10-25T00:30:05.000Z", "2026-10-25T00:30:06.000Z"]);
    expect(means("2026-10-25 01:30:05 +0000")).toEqual(["2026-10-25T01:30:05.000Z", "2026-10-25T01:30:06.000Z"]);
    expect(means("2026-12-01 07:00:05 -05:00")).toEqual(["2026-12-01T12:00:05.000Z", "2026-12-01T12:00:06.000Z"]);
    for (const wrong of ["2026-03-29 01:30", "2026-02-30 10:00", "2026-02-30 10:00:00 +00:00", "2026-12-01 25:00", "2026-12-01 12:00:61", "2026-12-01 12:00 +15:00"]) expect(arrivedAt(wrong), wrong).toBeUndefined();
  });

  it("says it stopped when the records can't be read", async () => {
    const who = await member(); const down = vi.spyOn(db, "rpc").mockResolvedValue({ data: null, error: { message: "timed out" } } as never);
    const { result, text } = await prepare(who.email); down.mockRestore();
    expect(result).toBe("stopped"); expect(text).toContain("couldn't reach the database"); expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
  });

  it("says finished only when the job itself reads back as finished", async () => {
    const who = await member(); const note = await approved(who.email); const real = db.from.bind(db);
    const deaf = vi.spyOn(db, "from").mockImplementation(((table: string) => {
      if (table === "kwe_erasure_jobs") throw new Error("timed out");
      return real(table);
    }) as never);
    const first = await remove(who.email, note, ...sure, who.email); deaf.mockRestore();
    expect(first.result).toBe("unfinished"); expect(first.text).toContain("NOT CONFIRMED"); expect(first.text).not.toContain("Deleted.");
    expect((await talk(referenceIn(first.text), who.email)).result).toBe("deleted"); expect(await traces(who.subject)).toEqual([]);
  });

  it("won't carry on with a reference when the address typed isn't the one it was made for", async () => {
    const who = await member(); const reference = referenceIn((await run(who.email, [], ...sure, who.email)).text); const before = await everything();
    const wrong = await talk(reference, `x${who.email}`);
    expect(wrong.result).toBe("stopped"); expect(wrong.text).toContain("don't belong together"); expect(wrong.text).not.toContain("Deleted");
    expect(await everything()).toEqual(before);
    expect((await talk(reference, ` ${who.email.toUpperCase()} `)).result).toBe("deleted");
  });

  // J01-1. A reply from the inbox shows only who reads it.
  it("has no way to approve a deletion through the inbox, and looks nothing up before the outside check", async () => {
    const who = await person(); const before = await everything(); const look = vi.spyOn(db, "rpc");
    for (const old of ["code", "approval", "new"]) expect((await talk(old, "CASE-1", who.email, "yes", "no", "all")).text).toContain("Type hold, prepare, delete, withdraw");
    for (const answers of [["no"], ["not sure"], ["yes", "no"]]) { const { result, text } = await talk("prepare", ...answers); expect(result).toBe("stopped"); expect(text).not.toContain("Code"); }
    expect((await talk("delete", "no")).result).toBe("stopped");
    expect(look).not.toHaveBeenCalled(); look.mockRestore(); expect(await everything()).toEqual(before);
  });

  it("says never to write to the inbox before anything else and at every ending", async () => {
    const live = await member("active"); const who = await person(); const done = await run(who.email, [], ...sure, who.email); expect(done.result).toBe("deleted");
    for (const { text } of [await prepare(live.email), await prepare("nobody@example.test"), done, await talk(referenceIn(done.text), who.email), await talk("withdraw", "CASE-1", "no"), await talk("delete", "yes", "CASE-1", who.email, "AAAAA-AAAAA")]) {
      expect(text.indexOf(CONTACT)).toBeLessThan(text.indexOf("Type one of these")); expect(text.trim().split("\n").at(-1)).toContain(CONTACT); expect(text.split(CONTACT)).toHaveLength(3);
    }
  });

  // J01-2. The scope is what was stored, and Ben's note has to agree with it.
  it("stops when what is typed from Ben's note isn't what was stored, without showing what was", async () => {
    const who = await person(); await enquiry(who.email); await enquiry(who.email); const note = await approved(who.email, ["delete", "delete"]); const before = await everything();
    for (const wrong of [{ remove: "1", keep: "1" }, { remove: "1" }, { keep: "1" }, { began: "none" }, { began: "1 January 2026" }]) {
      const { result, text, unasked } = await remove(who.email, { ...note, ...wrong }, ...sure, who.email);
      expect(result).toBe("stopped"); expect(text).toContain("Ben's note doesn't match"); expect(text).not.toMatch(/This will delete|2 form records/); expect(unasked).toBe(2);
    }
    expect(await everything()).toEqual(before);
  });

  it("accepts a code only for its own case and address, once", async () => {
    const who = await person(); const other = await person(); const note = await approved(other.email); const before = await everything();
    for (const [number, email, typed] of [["CASE-1", who.email, note.code], ["CASE-2", other.email, note.code], ["CASE-1", other.email, "AAAAA-AAAAA"]]) {
      const { result, text } = await talk("delete", "yes", number, email, typed);
      expect(result).toBe("stopped"); expect(text).toContain("No approval matches this case, address and code.");
    }
    expect(await everything()).toEqual(before);
    expect((await remove(other.email, note, ...sure, other.email)).result).toBe("deleted");
    expect((await remove(other.email, note)).text).toContain("This approval has been used.");
    await expect(stack.sql("select kwe_delete_checked($1, $2, $3)", [requestProof("case-1", other.email, note.code.toLowerCase()), other.email, "c".repeat(64)])).rejects.toThrow("request_used");
  });

  // J01-4
  it("never suggests a new code or the inbox when an approval runs out, before or during the deletion", async () => {
    const who = await person(); const old = "update kwe_delete_requests set created_at = now() - interval '15 days', expires_at = now() - interval '1 day', arrived_at = now() - interval '16 days', since = now() - interval '17 days' where used_at is null";
    const note = await approved(who.email);
    const during = await remove(who.email, note, ...sure, async () => { await stack.sql(old); return who.email; });
    for (const { result, text } of [during, await remove(who.email, note)]) {
      expect(result).toBe("stopped"); expect(text).toContain("This approval ran out after 14 days. Tell Ben."); expect(text).not.toMatch(/[Ss]end a new|reply/);
      expect(text.indexOf(CONTACT)).toBeLessThan(text.indexOf("ran out"));
    }
    expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
  });

  it("can withdraw an approval, even at the last question, and a new list retires the old one", async () => {
    const who = await person(); const first = await approved(who.email);
    const during = await remove(who.email, first, ...sure, async () => { expect((await talk("withdraw", "case-1", "no")).text).toContain("Withdrawn."); return who.email; });
    for (const { result, text } of [during, await remove(who.email, first)]) { expect(result).toBe("stopped"); expect(text).toContain("It may have been withdrawn"); }
    expect((await talk("withdraw", "CASE-1", "no")).text).toContain("No approval was waiting for this case. It may already have been used. Check the private record.");
    const second = await approved(who.email); const again = await prepare(who.email); expect(again.text).toContain("It has been withdrawn.");
    expect((await remove(who.email, second)).text).toContain("No approval matches"); await prepare("nobody@example.test");
    expect((await remove(who.email, noteOf(again.text))).text).toContain("No approval matches"); expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
  });

  // J01-5
  it("refuses an account or sign-in made after the request arrived, and never offers a later form record", async () => {
    for (const joined of [true, false]) {
      const email = `newer-${joined}@example.test`; const subject = await signIn(email, "1 hour"); if (joined) await account(email, subject, "1 hour");
      const { result, text } = await prepare(email); expect(result).toBe("stopped"); expect(text).toContain("newer than the request");
    }
    const who = await person(); await enquiry(who.email); const later = await enquiry(who.email, "1 hour");
    const made = await prepare(who.email, ["delete"]); expect(made.text).toContain("It arrived after the request, so it isn't part of it and stays."); expect(noteOf(made.text)).toMatchObject({ remove: "1", keep: "1" });
    const { result, text } = await remove(who.email, noteOf(made.text), ...sure, who.email);
    expect(result).toBe("deleted"); expect(text).toContain("Kept       1 form record"); expect(text).not.toContain("Found since");
    expect((await stack.sql("select id from enquiries where email = $1", [who.email])).rows).toEqual([{ id: later }]);
  });

  it.each(["account", "sign-in", "nobody"])("refuses when someone else has the address by the time of the deletion (approved: %s)", async (kind) => {
    const who = kind === "nobody" ? { email: `replaced-${++count}@example.test`, subject: "", id: "" } : await person({ joined: kind === "account" });
    await enquiry(who.email); const note = await approved(who.email, ["delete"]);
    if (who.id) await stack.sql("delete from users where id = $1", [who.id]);
    if (who.subject) await stack.sql("delete from auth.users where id = $1", [who.subject]);
    await account(who.email, await signIn(who.email)); const before = await everything();
    const { result, text } = await remove(who.email, note, ...sure, who.email);
    expect(result).toBe("stopped"); expect(text).toMatch(/isn't the one Ben approved|sign-in Ben approved has gone|Another account or sign-in/); expect(await everything()).toEqual(before);
  });

  it("refuses when another sign-in takes the address, or they finish joining, while the questions wait", async () => {
    const who = await person(); await stack.sql("delete from auth.users where id = $1", [who.subject]);
    const during = await run(who.email, [], ...sure, async () => { await signIn(who.email); return who.email; });
    expect(during.result).toBe("stopped"); expect(during.text).toContain("Another account or sign-in has this address now."); expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
    expect((await prepare(who.email)).text).toContain("a newer sign-in record");
    const joining = await person({ joined: false });
    const joined = await run(joining.email, [], ...sure, async () => { await account(joining.email, joining.subject); return joining.email; });
    expect(joined.result).toBe("stopped"); expect(joined.text).toContain("finished joining"); expect(await one("select id from auth.users where id = $1", [joining.subject])).toBeTruthy();
  });

  it.each([true, false])("refuses when the sign-in's address changes at the last moment (joined: %s)", async (joined) => {
    const who = await person({ joined });
    const { result, text } = await run(who.email, [], ...sure, async () => { await stack.sql("update auth.users set email = $2 where id = $1", [who.subject, `moved-${who.email}`]); return who.email; });
    expect(result).toBe("stopped"); expect(text).toContain("The address has changed since the approval."); expect(await one("select id from auth.users where id = $1", [who.subject])).toBeTruthy();
  });

  it("refuses when the account has been given another sign-in since the approval", async () => {
    const who = await person(); const note = await approved(who.email); await stack.sql("update users set auth_subject = $2 where id = $1", [who.id, await signIn(`other-${who.email}`)]);
    const before = await everything(); const { result, text } = await remove(who.email, note, ...sure, who.email);
    expect(result).toBe("stopped"); expect(text).toContain("The account isn't the one Ben approved"); expect(await everything()).toEqual(before);
  });

  // Astra roll-44 Q04 J01-1
  it("stops when an older account took the address after the request, or nothing shows whose it was", async () => {
    const who = await person(); proof.account = "no"; const unsure = await prepare(who.email);
    expect(unsure.text).toContain("already belonged to the person asking and had this address when the request arrived? Type yes only if you're sure of both."); // roll-80 Q08 J01-1
    expect(unsure.result).toBe("stopped"); expect(unsure.text).toContain("It may be someone else's."); expect(unsure.text).not.toContain("Code");
    proof.account = "yes"; await stack.sql("alter table auth.users add column if not exists email_change_sent_at timestamptz");
    await stack.sql("update auth.users set email_change_sent_at = now() - interval '1 hour' where id = $1", [who.subject]);
    const changed = await prepare(who.email); expect(changed.result).toBe("stopped"); expect(changed.text).toContain("address was being changed when the request arrived or after it");
    await stack.sql("update auth.users set email_change_sent_at = now() - interval '2 days' where id = $1", [who.subject]);
    expect((await prepare(who.email)).result).toBe("prepared");
  });

  // Astra roll-44 Q04 J01-2
  it("keeps a form record that nothing shows the person sent, says so apart from the others, and never deletes it", async () => {
    const who = await person(); await enquiry(who.email, "50 hours"); const theirs = await enquiry(who.email, "40 hours");
    proof.records = ["yes", "not sure"]; const made = await prepare(who.email, ["delete"]);
    expect(made.text).toContain(`${theirs} (not shown to be theirs)`); expect(noteOf(made.text)).toMatchObject({ remove: "1", keep: "1" });
    const { result, text } = await remove(who.email, noteOf(made.text), ...sure, who.email);
    expect(result).toBe("deleted"); expect(text).toContain("Kept       1 form record"); expect((await stack.sql("select id from enquiries where email = $1", [who.email])).rows).toEqual([{ id: theirs }]);
    await expect(stack.sql(`insert into kwe_delete_requests(proof, case_number, arrived_at, records) values ($1, 'bad-1', now(), '[{"keep": false, "theirs": false}]')`, ["9".repeat(64)])).rejects.toThrow("check constraint");
  });

  // Astra roll-44 Q04 J01-4
  it("asks about a form record from the same minute as the request, and says it may have come after", async () => {
    const who = await person(); const minute = Math.floor((Date.now() - 86_400_000) / 60_000) * 60_000;
    const near = await enquiry(who.email); await stack.sql("update enquiries set created_at = $2 where id = $1", [near, new Date(minute + 30_000)]);
    const at = (seconds: string) => talk("prepare", "yes", "yes", "CASE-1", who.email, `${uk(minute)}${seconds}`, "delete");
    const close = await at(""); expect(close.text).toContain("so close to the request that it may have come after it"); expect(noteOf(close.text)).toMatchObject({ remove: "1" });
    // The last half millisecond of a second is still in it (Astra roll-80 Q08 J01-3).
    const finest = await person(); const last = await enquiry(finest.email); await stack.sql("update enquiries set created_at = $2::timestamptz + interval '43.9995 seconds' where id = $1", [last, new Date(minute)]);
    const listed = await talk("prepare", "yes", "yes", "CASE-1", finest.email, `${uk(minute)}:43`, "delete"); expect(noteOf(listed.text)).toMatchObject({ remove: "1" });
    expect((await remove(finest.email, noteOf(listed.text), ...sure, finest.email)).text).toContain("the sign-in, 1 form record");
    const before = await at(":43"); expect(before.text).not.toContain("so close to the request"); expect(noteOf(before.text)).toMatchObject({ remove: "1" });
    expect((await talk("prepare", "yes", "yes", "CASE-1", who.email, `${uk(minute)}:21`)).text).toContain("It arrived after the request");
  });

  // Astra roll-44 Q04 J01-5
  it("says when a form we kept has been sent again, instead of counting it as the one we kept", async () => {
    const who = await person(); await stack.sql("insert into plus_interest (email, consent_text, sender_from, consented_at) values ($1, 'yes', 'x', now() - interval '40 hours')", [who.email]);
    const { result, text } = await run(who.email, ["keep"], ...sure, async () => { await stack.sql("update plus_interest set consented_at = now() where email = $1", [who.email]); return who.email; });
    expect(result).toBe("unfinished"); expect(text).toContain("Kept       0 form records"); expect(text).toContain("1 form record on the keep list, sent again since");
  });

  it("removes the address from Resend's list by its id once the account has gone, and leaves the clean-up a job if that fails", async () => {
    vi.stubEnv("RESEND_SUPPRESSIONS_KEY", "re_madeup_key"); const real = globalThis.fetch; const asked: string[] = []; let answers: [number, object][] = [];
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation((async (url: RequestInfo | URL, init?: RequestInit) => {
      if (!String(url).startsWith("https://api.resend.com/")) return real(url, init);
      asked.push(`${init?.method} ${String(url).slice(22)}`); const [status, body] = answers.shift()!; return Response.json(body, { status });
    }) as never);
    try {
      const waiting = async () => (await stack.sql("select entry from kwe_suppression_removals")).rows.map((r) => r.entry);
      const entry = "e169aa45-1ecf-4183-9955-b1499d5701d3"; const who = await person(); const note = await approved(who.email);
      answers = [[500, {}]]; const down = await remove(who.email, note, ...sure, who.email);
      expect(down.result).toBe("stopped"); expect(down.text).toContain("Resend couldn't say"); expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
      answers = [[200, { object: "suppression", id: entry, email: who.email }], [503, {}]]; asked.length = 0;
      const done = await remove(who.email, note, ...sure, who.email);
      expect(done.result).toBe("deleted"); expect(done.text).toContain("still on Resend's list"); expect(await waiting()).toEqual([entry]);
      expect(asked).toEqual([`GET /suppressions/${encodeURIComponent(who.email)}`, `DELETE /suppressions/${entry}`]);
      expect(await traces(who.email, who.subject, who.id)).toEqual([]);
      const second = await person({ joined: false }); const other = await approved(second.email);
      answers = [[200, { object: "suppression", id: "second-entry-1", email: second.email }], [200, { object: "suppression", id: "second-entry-1", deleted: true }]];
      const gone = await remove(second.email, other, ...sure, second.email);
      expect(gone.text).toContain("was on Resend's list and has been removed"); expect(await waiting()).toEqual([entry]);
      // Only Ben's note can say it's safe, and form records alone never show whose entry it is (Astra roll-80 Q08 J01-2).
      const unsafe = await person(); const third = await approved(unsafe.email); proof.list = "no"; asked.length = 0;
      answers = [[200, { object: "suppression", id: "third-entry-1", email: unsafe.email }]];
      const stays = await remove(unsafe.email, third, ...sure, unsafe.email);
      expect(stays.result).toBe("deleted"); expect(stays.text).toContain("It stays on that list."); expect(asked).toEqual([`GET /suppressions/${encodeURIComponent(unsafe.email)}`]);
      await enquiry("forms-only@example.test"); const forms = await approved("forms-only@example.test", ["delete"]); asked.length = 0;
      expect((await remove("forms-only@example.test", forms, ...sure, "forms-only@example.test")).result).toBe("deleted"); expect(asked).toEqual([]); expect(await waiting()).toEqual([entry]);
    } finally { spy.mockRestore(); await stack.sql("delete from kwe_suppression_removals"); }
  });

  it("without a Resend key, says to check that list only once the account has gone (Astra roll-80 Q08 J01-2)", async () => {
    const who = await person(); const byHand = "Open Suppressions in Resend and search for this address.";
    const stopped = await run(who.email, [], "no"); expect(stopped.result).toBe("stopped"); expect(stopped.text).not.toContain(byHand);
    const gone = await run(who.email, [], ...sure, who.email); expect(gone.text.indexOf(byHand)).toBeGreaterThan(gone.text.indexOf("Deleted."));
    await enquiry("forms-only-2@example.test"); const forms = await run("forms-only-2@example.test", ["delete"], ...sure, "forms-only-2@example.test");
    expect(forms.result).toBe("deleted"); expect(forms.text).not.toContain(byHand);
  });

  // J01-6 and J01-14
  it.each(["joined", "sign-in only", "forms only"])("deletes exactly the chosen form records with the rest, in all three tables (%s)", async (kind) => {
    const who = kind === "forms only" ? { email: `forms-${++count}@example.test` } : await person({ joined: kind === "joined" });
    const gone = await enquiry(who.email, "60 hours"); const kept = await enquiry(who.email, "50 hours");
    await stack.sql("insert into plus_interest (email, consent_text, sender_from, consented_at) values ($1, 'yes', 'x', now() - interval '40 hours')", [who.email]);
    await stack.sql("insert into quiz_responses (email, created_at) values ($1, now() - interval '30 hours')", [who.email]);
    const other = await enquiry("someone-else@example.test");
    expect((await prepare(who.email, ["delete", "not sure"])).text).toContain("Each form record needs a decision.");
    const made = await prepare(who.email, ["delete", "keep", "delete", "delete"]); for (const id of [gone, kept]) expect(made.text).toContain(id);
    const { result, text } = await remove(who.email, noteOf(made.text), ...sure, who.email);
    expect(result).toBe("deleted"); expect(text).toContain(`Removed    ${kind === "joined" ? "the account, the sign-in, " : kind === "sign-in only" ? "the sign-in, " : ""}3 form records`); expect(text).toContain("Kept       1 form record");
    expect((await stack.sql("select id from enquiries where id = any($1)", [[gone, kept, other]])).rows.map((r) => r.id).sort()).toEqual([kept, other].sort());
    expect((await traces(who.email))).toEqual([`public.enquiries: ${who.email}`]);
  });

  it("deletes nothing at all when an approved form record has gone, has moved to another address or was sent again", async () => {
    for (const change of ["delete from enquiries where email = $1", "update enquiries set email = 'x' || email where email = $1", "update plus_interest set consented_at = now() where email = $1"]) {
      const who = await person(); await enquiry(who.email);
      await stack.sql("insert into plus_interest (email, consent_text, sender_from, consented_at) values ($1, 'yes', 'x', now() - interval '40 hours')", [who.email]);
      const note = await approved(who.email, ["delete", "delete"]); await stack.sql(change, [who.email]); const before = await everything();
      const { result, text } = await remove(who.email, note, ...sure, who.email);
      expect(result).toBe("stopped"); expect(text).toContain("A form record on the approved list"); expect(await everything()).toEqual(before);
    }
  });

  it("leaves a form record that turned up after the list, even with an earlier date, and says it was found since the approval", async () => {
    const who = await person(); await enquiry(who.email); let late = "";
    const { result, text } = await run(who.email, ["delete"], ...sure, async () => { late = await enquiry(who.email, "50 hours"); return who.email; });
    expect(result).toBe("unfinished"); expect(text).toContain("Found since the approval: 1 form record."); expect(text).not.toMatch(/came after|arrived after/); expect(text).toContain("Removed    the account, the sign-in, 1 form record");
    expect((await stack.sql("select id from enquiries where email = $1", [who.email])).rows).toEqual([{ id: late }]);
    await stack.sql("delete from enquiries where email = $1", [who.email]); await signIn(who.email);
    const later = await talk(referenceIn(text), who.email);
    expect(later.result).toBe("unfinished"); expect(later.text).toContain("Found since the approval: an account or a sign-in."); expect(await one("select id from auth.users where email = $1", [who.email])).toBeTruthy();
  });

  it("makes no list, and reports no deletion, when every form record is kept and nobody has the address", async () => {
    const email = "all-kept@example.test"; await enquiry(email); const { result, text } = await prepare(email, ["keep"]);
    expect(result).toBe("stopped"); expect(text).toContain("There is nothing here to delete."); expect(text).not.toContain("Deleted"); expect(await enquiries(email)).toBe(1);
  });

  it("stores no address or code, and nothing about who it was once it has been used", async () => {
    const who = await person(); await enquiry(who.email); const note = await approved(who.email, ["delete"]);
    expect(await traces(who.email)).not.toContain(`public.kwe_delete_requests: ${who.email}`); expect(await traces(note.code, note.code.replace("-", ""))).toEqual([]);
    expect(await traces(who.id)).toContain(`public.kwe_delete_requests: ${who.id}`); await remove(who.email, note, ...sure, who.email);
    expect(await traces(who.id, who.subject)).toEqual([]);
  });

  it("holds a sign-in against joining while it is deleted, whichever comes first", async () => {
    const join = "insert into users (email, auth_subject) values ($1, $2)"; const erase = "select kwe_delete_checked($1, $2, $3)";
    const store = (proof: string, subject: string) => stack.sql(`insert into kwe_delete_requests(proof, case_number, arrived_at, subject, since, records)
      values ($1, $2, now() - interval '1 day', $3, now() - interval '3 days', '[]')`, [proof, `held-${proof[0]}`, subject]);
    const settled = (work: Promise<unknown>) => work.then(() => "done", (error: Error) => error.message);
    const other = await stack.connect(); const mine = await stack.connect();
    try {
      for (const c of [other, mine]) await c.query("set role service_role");
      const joining = await person({ joined: false }); await store("1".repeat(64), joining.subject);
      await other.query("begin"); await other.query(join, [joining.email, joining.subject]);
      const deletion = settled(mine.query(erase, ["1".repeat(64), joining.email, "a".repeat(64)]));
      await new Promise((next) => setTimeout(next, 200)); await other.query("commit");
      expect(await deletion).toBe("account_exists"); expect(await one("select id from auth.users where id = $1", [joining.subject])).toBeTruthy();
      const leaving = await person({ joined: false }); await store("2".repeat(64), leaving.subject);
      await other.query("begin"); await other.query(erase, ["2".repeat(64), leaving.email, "b".repeat(64)]);
      const late = settled(mine.query(join, [leaving.email, leaving.subject]));
      await new Promise((next) => setTimeout(next, 200)); await other.query("commit");
      expect(await late).toBe("sign_in_gone"); expect(await traces(leaving.email, leaving.subject)).toEqual([]);
    } finally { await other.end(); await mine.end(); }
  });

  it.each(["kwe_find_person('a@example.test')", "kwe_hold_sign_in(gen_random_uuid())", "kwe_delete_checked('a', 'b', 'c')",
    "kwe_form_records('a@example.test')", "kwe_withdraw_delete('case-1')",
    "kwe_hold_account('a@example.test', 'case-1', current_date + 3)", "kwe_release_hold('case-1')", "1 from kwe_safety_holds", "kwe_confirmations_told(1)",
    "1 from kwe_delete_requests", "kws_clear_short_records(now())"])("keeps %s from everyone but the server", async (call) => {
    const visitor = await stack.connect();
    try {
      for (const role of ["anon", "authenticated"]) { await visitor.query(`set role ${role}`); await expect(visitor.query(`select ${call}`)).rejects.toThrow("permission denied"); }
    } finally { await visitor.end(); }
  });

  it("clears a used approval, one that ran out and one whose account has gone, and says what is there when a reference is asked about later", async () => {
    await stack.sql("delete from kwe_delete_requests"); const rows = async () => (await stack.sql("select case_number from kwe_delete_requests order by 1")).rows.map((r) => r.case_number);
    const who = await person({ joined: false }); const reference = referenceIn((await run(who.email, [], ...sure, who.email)).text);
    const left = await person(); const old = await person(); const waiting = await person(); const unjoined = await person({ joined: false });
    await prepare(left.email, [], "left-2"); await prepare(old.email, [], "old-3"); await prepare(waiting.email, [], "waiting-4"); await prepare(unjoined.email, [], "unjoined-5");
    await stack.sql("select kws_clear_short_records(now())"); expect(await rows()).toEqual(["case-1", "left-2", "old-3", "unjoined-5", "waiting-4"]);
    await stack.sql("select kwe_erase_account($1, $2)", [left.subject, "d".repeat(64)]); await stack.sql("delete from auth.users where id = $1", [unjoined.subject]);
    await stack.sql("update kwe_erasure_jobs set finished_at = now() - interval '2 days' where subject is null");
    await stack.sql("update kwe_delete_requests set used_at = now() - interval '2 days' where used_at is not null");
    await stack.sql("update kwe_delete_requests set created_at = now() - interval '15 days', expires_at = now() - interval '1 day', arrived_at = now() - interval '16 days', since = now() - interval '17 days' where case_number = 'old-3'");
    await stack.sql("select kws_clear_short_records(now())"); expect(await rows()).toEqual(["waiting-4"]);
    const back = await talk(reference, who.email);
    expect(back.result).toBe("stopped"); expect(back.text).toContain("At this address now: no account or sign-in, and 0 form records."); expect(back.text).not.toMatch(/Deleted\./);
  });

  describe("the clean-up while a support case is open (roll-113 H05 J01-1)", () => {
    const soon = () => uk(Date.now() + 5 * 86_400_000).slice(0, 10);
    /** Their membership is over and they asked for the account to go with it, two hours ago. */
    const scheduled = async () => { const who = await member();
      await stack.sql("insert into kwe_deletion_queue(user_id, subscription_id, due, asked_at) values ($1, $2, now() - interval '2 hours', now() - interval '10 days')", [who.id, who.sub]); return who; };
    const work = async () => (await one("select kws_retention_work(now(), now() - interval '2 days', null) as w")).w;
    const listed = async (id: string) => (await work()).accounts.some((a: { user_id: string }) => a.user_id === id);
    const erase = (subject: string, hash = randomUUID().replace(/-/g, "").repeat(2)) => stack.sql("select kwe_erase_noted($1, $2, now(), '[]', $3)", [subject, hash, `entry-${subject}`]);
    const holds = async () => (await one("select count(*)::int as n from kwe_safety_holds")).n;
    beforeEach(async () => { await stack.sql("delete from kwe_safety_holds"); });

    it("leaves a held account, its email and its place on Resend's list alone until support ends the hold", async () => {
      const who = await scheduled(); const other = await scheduled(); expect(await listed(who.id)).toBe(true);
      const held = await talk("hold", "D-12", who.email.toUpperCase(), soon()); expect(held.result).toBe("held");
      const nobody = await talk("hold", "D-13", "nobody@example.test", soon());
      expect(nobody.text.replace("D-13", "D-12")).toBe(held.text); // It never says whether there is an account.
      expect(await listed(who.id)).toBe(false); expect(await listed(other.id)).toBe(true);
      await expect(erase(who.subject)).rejects.toThrow("support_hold");
      expect(await one("select id from users where id = $1", [who.id])).toBeTruthy(); expect(await one("select 1 from kwe_suppression_removals where entry = $1", [`entry-${who.subject}`])).toBeUndefined();
      expect((await talk("withdraw", "D-12", "no")).text).toContain("Any hold for this case stays."); expect(await listed(who.id)).toBe(false);
      expect((await talk("withdraw", "D-12", "yes")).text).toContain("Any hold for this case has ended."); expect(await listed(who.id)).toBe(true);
      await erase(who.subject); expect(await one("select id from users where id = $1", [who.id])).toBeUndefined();
    });

    it("binds inside the deletion's own locks when it is placed while the clean-up waits", async () => {
      const who = await scheduled(); const support = await stack.connect(); const timer = await stack.connect();
      try {
        for (const c of [support, timer]) await c.query("set role service_role");
        await support.query("begin"); await support.query("select kwe_hold_account($1, 'd-14', current_date + 3)", [who.email]);
        const deletion = timer.query("select kws_erase_lapsed($1, $2, now())", [who.subject, "9".repeat(64)]).then(() => "done", (error: Error) => error.message);
        await new Promise((next) => setTimeout(next, 200)); await support.query("commit"); expect(await deletion).toBe("support_hold");
      } finally { await support.end(); await timer.end(); }
    });

    it("holds a deletion that stopped halfway and an unused sign-in too", async () => {
      const who = await scheduled(); await stack.sql("select kws_erase_lapsed($1, $2, now())", [who.subject, "8".repeat(64)]);
      const job = async () => (await work()).jobs.find((j: { subject: string }) => j.subject === who.subject);
      expect(await job()).toMatchObject({ confirm: true, email: who.email });
      await talk("hold", "D-15", who.email, soon()); expect(await job()).toBeUndefined();
      const unused = await person({ joined: false }); await stack.sql("update auth.users set last_sign_in_at = null, created_at = now() - interval '40 days' where id = $1", [unused.subject]);
      const before = (await work()).signins; await talk("hold", "D-16", unused.email, soon()); expect((await work()).signins).toBe(before - 1);
      await expect(stack.sql("select kws_erase_signin($1, now())", [unused.subject])).rejects.toThrow("not_lapsed");
      await stack.sql("delete from kwe_erasure_jobs where subject = $1", [who.subject]);
    });

    it("needs a day to look again, reminds support from that day, and can be moved without the address", async () => {
      const who = await scheduled();
      for (const day of ["", "tomorrow", uk(Date.now()).slice(0, 10), uk(Date.now() + 40 * 86_400_000).slice(0, 10)])
        expect((await talk("hold", "D-17", who.email, day)).text).toContain("The day has to be after today and no more than 31 days away.");
      expect(await holds()).toBe(0); await talk("hold", "D-17", who.email, soon()); expect((await work()).holds_due).toBe(0);
      await stack.sql("update kwe_safety_holds set review_on = current_date - 1"); expect((await work()).holds_due).toBe(1);
      expect(await listed(who.id)).toBe(false); // Still held: a day that passed never lets the clean-up in.
      await talk("hold", "D-17", "", soon()); expect((await work()).holds_due).toBe(0); expect(await holds()).toBe(1);
      await stack.sql("select kwe_erase_account($1, $2)", [who.subject, "7".repeat(64)]); // Their own deletion still works.
      await stack.sql("select kws_clear_short_records(now())"); expect(await holds()).toBe(1);
      await stack.sql("delete from auth.users where id = $1", [who.subject]); await stack.sql("update kwe_erasure_jobs set subject = null where subject = $1", [who.subject]);
      await stack.sql("select kws_clear_short_records(now())"); expect(await holds()).toBe(0);
    });

    it("is placed by the list Ben approves, and support's own deletion still works and ends it", async () => {
      const who = await scheduled(); const made = await prepare(who.email); expect(made.text).toContain("Until then the clean-up leaves this account alone.");
      expect(await listed(who.id)).toBe(false); expect(await holds()).toBe(1);
      expect((await remove(who.email, noteOf(made.text), ...sure, who.email)).result).toBe("deleted");
      expect(await holds()).toBe(0); expect(await traces(who.email, who.subject)).toEqual([]);
    });
  });

  describe("an email that says the deletion is done and doesn't go (roll-113 Q01 J01-4, Q02 J01-6, H08 J01-1)", () => {
    const due = async () => { const who = await member();
      await stack.sql("insert into kwe_deletion_queue(user_id, subscription_id, due, asked_at) values ($1, $2, now() - interval '2 hours', now() - interval '10 days')", [who.id, who.sub]); return who; };
    const gone = async (subject: string) => { await stack.sql("delete from auth.users where id = $1", [subject]); };
    const send = vi.fn(async () => ({ id: "em" })); const sender = { name: "outbox" as const, send };
    const clean = (more = {}) => eraseLapsedMembers(db, new Date(Date.now() + 60_000), { dryRun: false, sender,
      finish: (d, receipt) => finishErasure(d, receipt, gone, true), removeProvider: async (_, subject) => gone(subject), ...more });
    beforeEach(async () => { words.on = true; send.mockReset().mockResolvedValue({ id: "em" });
      await stack.sql("delete from kwe_safety_holds"); await stack.sql("delete from kwe_deletion_queue"); await stack.sql("delete from kwe_erasure_jobs"); await stack.sql("update kws_settings set untold = 0"); await stack.sql("delete from kwe_suppression_removals"); });
    afterEach(() => { words.on = false; });

    it("leaves nothing behind when it went", async () => {
      const who = await due(); expect(await clean()).toMatchObject({ erased: 1, untold: 0 }); expect(send).toHaveBeenCalledTimes(1);
      expect((await one("select kwe_untold() as n")).n).toBe(0); expect(await traces(who.email)).toEqual([]);
    });

    it.each([["it fails", async () => { send.mockRejectedValue(new Error("down")); return {}; }], ["there is no sender", async () => ({ sender: null })],
      ["the run stops before it", async () => ({ finish: async (d: SupabaseClient, receipt: string) => { await finishErasure(d, receipt, gone, true); throw new Error("crashed"); } })]])(
      "keeps a note without the address when %s, through later runs and the receipt's own time limit, until support is told", async (_, set) => {
        const who = await due(); await clean(await set());
        expect(await clean()).toMatchObject({ untold: 1, faults: 0 }); // The retry sees it too, and it is no fault of that run.
        expect(await traces(who.email, who.subject)).toEqual([]);
        await stack.sql("update kwe_erasure_jobs set finished_at = now() - interval '2 days' where subject is null");
        expect(await clean()).toMatchObject({ untold: 1 }); expect((await one("select count(*)::int as n from kwe_erasure_jobs")).n).toBe(0);
        const told = (n: number) => db.rpc("kwe_confirmations_told", { told: n });
        expect((await told(2)).data).toBe(false); expect((await clean()).untold).toBe(1);
        expect((await told(1)).data).toBe(true); expect((await clean()).untold).toBe(0);
      });

    it("emails when a later run removes the sign-in, and counts one whose address went before that was written down", async () => {
      const down = { finish: async () => { throw new Error("provider_deletion_pending"); } };
      const late = await due(); expect(await clean(down)).toMatchObject({ erased: 0, untold: 0 }); expect(send).not.toHaveBeenCalled();
      expect(await clean()).toMatchObject({ finished: 1, untold: 0 }); expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: late.email }));
      const lost = await due(); await clean(down); await gone(lost.subject);
      expect(await clean()).toMatchObject({ finished: 1, untold: 1 }); expect(send).toHaveBeenCalledTimes(1);
    });

    it("waits, and writes to nobody, when support holds the account after the run has read its list (roll-120 Q03 J01-1)", async () => {
      const down = { finish: async () => { throw new Error("provider_deletion_pending"); } }; const who = await due(); await clean(down);
      /** The hold arrives straight after `fn` was answered. */
      const after = (fn: string) => new Proxy(db, { get: (d, key) => key !== "rpc" ? Reflect.get(d, key) : async (name: string, args: never) => { const answer = await d.rpc(name, args);
        if (name === fn) await stack.sql("select kwe_hold_account($1, 'd-20', current_date + 7)", [who.email]); return answer; } }) as typeof db;
      const run = (on: typeof db, more = {}) => eraseLapsedMembers(on, new Date(Date.now() + 60_000), { dryRun: false, sender, finish: (d, receipt) => finishErasure(d, receipt, gone, true),
        removeProvider: async (_, subject) => gone(subject), ...more });
      expect(await run(after("kws_retention_work"))).toMatchObject({ pending: 0, finished: 0, faults: 0 }); expect(send).not.toHaveBeenCalled();
      expect(await one("select 1 from auth.users where id = $1", [who.subject])).toBeTruthy();
      // Not knowing whether there is a hold is a fault, and nothing is done.
      const blind = new Proxy(db, { get: (d, key) => key !== "rpc" ? Reflect.get(d, key) : async (name: string, args: never) => name === "kwe_held" ? { data: null, error: { message: "down" } } : d.rpc(name, args) }) as typeof db;
      await stack.sql("select kwe_release_hold('d-20')"); expect(await run(blind)).toMatchObject({ pending: 1, finished: 0, faults: 1 }); expect(send).not.toHaveBeenCalled();
      // The case ends: it is finished and told as usual. Held between the finishing and the email instead: no email, and support hears.
      await stack.sql("select kwe_release_hold('d-20')"); let asked = 0;
      const last = new Proxy(db, { get: (d, key) => key !== "rpc" ? Reflect.get(d, key) : async (name: string, args: never) => name === "kwe_held" && ++asked === 2 ? { data: true, error: null } : d.rpc(name, args) }) as typeof db;
      expect(await run(last)).toMatchObject({ finished: 1, untold: 1 }); expect(send).not.toHaveBeenCalled();
    });

    it("leaves a held person's address on Resend's list until the case ends (roll-120 Q03 J01-1)", async () => {
      const who = await due(); await stack.sql("select kwe_erase_noted($1, $2, now(), '[]', 'entry-held-1')", [who.subject, "5".repeat(64)]);
      const listed = async () => (await one("select kws_retention_work(now(), now(), 5)->'suppressed' as x")).x; expect(await listed()).toEqual(["entry-held-1"]);
      await stack.sql("select kwe_hold_account($1, 'd-21', current_date + 7)", [who.email]); expect(await listed()).toEqual([]);
      // Held after the run had read its list: asked again straight before (roll-122 J01-2).
      const free = async (entry: string) => (await db.rpc("kwe_entry_held", { entry })).data === false;
      expect(await free("entry-held-1")).toBe(false); expect(await free("entry-nobody")).toBe(true);
      await gone(who.subject); await stack.sql("update kwe_erasure_jobs set subject = null, confirm = false"); await stack.sql("select kws_clear_short_records(now())"); expect(await listed()).toEqual([]);
      await stack.sql("select kwe_release_hold('d-21')"); expect(await listed()).toEqual(["entry-held-1"]);
    });

    it("owes nothing for a deletion a person did, or while the words aren't approved", async () => {
      const own = await member(); await stack.sql("select kwe_erase_account($1, $2)", [own.subject, "6".repeat(64)]);
      expect(await clean()).toMatchObject({ finished: 1, untold: 0 });
      words.on = false; await due(); expect(await clean({ finish: (d: SupabaseClient, receipt: string) => finishErasure(d, receipt, gone) })).toMatchObject({ erased: 1, untold: 0 });
      expect((await one("select kwe_untold() as n")).n).toBe(0); expect(send).not.toHaveBeenCalled();
    });
  });

  describe("cover that began after a deletion was scheduled (roll-113 H05 J01-2)", () => {
    const digest = () => randomUUID().replace(/-/g, "").repeat(2);
    const queue = (who: { id: string; sub: string }, asked = "10 days") => stack.sql("insert into kwe_deletion_queue(user_id, subscription_id, due, asked_at) values ($1, $2, now() - interval '2 hours', now() - $3::interval)", [who.id, who.sub, asked]);
    const year = (id: string, from: string, to = "355 days") => stack.sql("insert into kw_founding_grants(recipient_id, redeemed_at, ends_at) values ($1, now() - $2::interval, now() + $3::interval)", [id, from, to]);
    const erase = (subject: string) => stack.sql("select kws_erase_lapsed($1, $2, now())", [subject, digest()]);

    it("refuses a gift or invitation code until the deletion is cancelled, and says so whether or not the code is good", async () => {
      const who = await member(); await queue(who); const code = digest();
      await stack.sql("insert into kw_founding_grants(code_hash) values ($1)", [code]);
      for (const one of [code, digest()]) expect((await db.rpc("kw_redeem_founding", { adult: who.id, digest: one })).error?.message).toBe("deletion_scheduled");
      expect((await db.rpc("kws_redeem_gift", { adult: who.id, mode: "test", digest: digest(), wording: "any" })).error?.message).toBe("deletion_scheduled");
      await stack.sql("select kwe_cancel_deletion($1)", [who.id]);
      expect((await db.rpc("kw_redeem_founding", { adult: who.id, digest: code })).error).toBeNull();
    });

    it("never deletes over a year that began since, and does once that year has ended", async () => {
      const who = await member(); await queue(who); await year(who.id, "5 days"); await expect(erase(who.subject)).rejects.toThrow("not_lapsed");
      await stack.sql("update kw_founding_grants set ends_at = now() - interval '1 hour' where recipient_id = $1", [who.id]);
      const listed = (await one("select kws_retention_work(now(), now() - interval '2 days', null) as w")).w.accounts.find((a: { user_id: string }) => a.user_id === who.id);
      expect(Date.now() - Date.parse(listed.due)).toBeLessThan(2 * 3_600_000); // Due from the end of the year, so it isn't late.
      await erase(who.subject); expect(await one("select id from users where id = $1", [who.id])).toBeUndefined();
    });

    it("still deletes on the day when the year was already running at the request", async () => {
      const who = await member(); await year(who.id, "20 days"); await queue(who); await erase(who.subject);
      expect(await one("select id from users where id = $1", [who.id])).toBeUndefined();
    });
  });

  it("refuses to add deletion by email to a database built from the older file 32", async () => {
    const file = await readFile(path.join(process.cwd(), "supabase/migrations/kwe_delete_by_email.sql"), "utf8"); const old = await stack.connect();
    try {
      for (const older of ["drop table kws_refund_holds cascade",
        "create or replace function kwe_deletion_state(adult uuid) returns jsonb language sql as $$ select '{}'::jsonb $$",
        "create or replace function kwe_erase_account_core(subject uuid, receipt_hash text, terminal_proofs jsonb default '[]') returns void language plpgsql as $$ begin end $$"]) {
        await old.query("begin"); await old.query(older);
        await expect(old.query(file)).rejects.toThrow("older kwe_deletion_queue.sql (file 32)"); await old.query("rollback");
      }
      await expect(old.query(file)).rejects.toThrow("already exists"); await old.query("rollback"); // the current file 32 gets past the check
    } finally { await old.end(); }
  });
});
