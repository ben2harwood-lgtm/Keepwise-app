/** Deleting an account asked for by email (`npm run test:db`): scripts/delete-account on real PostgreSQL. Made-up people only. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { makeReference, requestProof, runDeletion } from "../scripts/delete-account/run";
import { getDb } from "../lib/db";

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
async function person({ joined = true } = {}) {
  const email = `person-${++count}@example.test`;
  const subject = (await one("insert into auth.users (email, email_confirmed_at, last_sign_in_at) values ($1, now(), now()) returning id", [email])).id as string;
  const id = joined ? (await one("insert into users (email, auth_subject) values ($1, $2) returning id", [email, subject])).id as string : "";
  return { email, subject, id };
}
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
const codeIn = (text: string) => /Code: ([A-Z0-9-]{11})/.exec(text)?.[1] ?? "AAAAA-AAAAA";
/** Ways to get a code. The first is our email to a safe inbox, the second Ben's approval of another check. */
const codeFor = async (email: string, scope = "all") => codeIn((await talk("code", "CASE-1", email, "yes", "no", scope)).text);
const approvalFor = async (email: string, scope = "all") => codeIn((await talk("approval", "CASE-1", email, "yes", "yes", scope)).text);
/** The account holder agreed when it's safe to delete it. */
const sure = ["yes"];
/** A new request that its owner confirmed with our code. */
const run = async (email: string, ...answers: Answer[]) => talk("new", "case-1", email, await codeFor(email), "yes", ...answers);
const unsafeRun = async (email: string, ...answers: Answer[]) => talk("new", "case-1", email, await approvalFor(email), ...answers);
const enquiry = (email: string) => stack.sql("insert into enquiries (kind, contact_name, email) values ('concierge', 'Made-up Person', $1)", [email]);
const enquiries = async (email: string) => (await one("select count(*)::int as n from enquiries where email = $1", [email])).n;
const SEES_INBOX = "Never write to this inbox.";
const referenceIn = (text: string) => /record now: ([a-f0-9-]{29})/.exec(text)![1];
/** Answers in order. A function runs first, so something can change while the question waits. */
async function talk(...answers: Answer[]) {
  const said: string[] = []; const left = [...answers];
  const result = await runDeletion({ say: (line) => { said.push(line); }, ask: async (question) => {
    said.push(question); const next = left.shift();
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
  for (const name of ["auth.users", "users", "billing_intents", "billing_subscriptions", "billing_payments", "kwe_erasure_jobs"])
    all[name] = (await stack.sql(`select t::text from ${name} t order by 1`)).rows;
  return all;
};

describe("deleting an account asked for by email", () => {
  it("shows who it is, then removes every trace of them and nobody else, keeping the payment", async () => {
    const other = await member(); const who = await member();
    await enquiry(who.email);
    const { result, text } = await run(`  ${who.email.toUpperCase()} `, "delete", ...sure, who.email);
    expect(result).toBe("deleted");
    expect(text).toMatch(/Joined {10}\d/); expect(text).toMatch(/Membership {6}ended/); expect(text).toMatch(/Paid orders {5}1/);
    expect(text.indexOf("Membership")).toBeLessThan(text.indexOf("Deleting can't be undone."));
    expect(text).not.toContain(who.email); // The operator typed it. The script never adds it to the screen.
    expect(text).toContain("Don't tell them yet."); expect(text).toMatch(/Forms {6}deleted/);
    expect(await traces(who.email, who.subject, who.id)).toEqual([]);
    expect((await one("select count(*)::int as n from billing_payments where invoice_id = $1", [who.invoice])).n).toBe(1);
    expect(await one("select user_id, auth_subject from billing_subscriptions where id = $1", [who.sub])).toEqual({ user_id: null, auth_subject: null });
    expect((await traces(other.email)).length).toBeGreaterThan(1);
  });

  it.each([
    ["no agreed time", [""]], ["a time they haven't agreed", ["no"]],
    ["a different address", [...sure, "someone-else@example.test"]], ["just yes", [...sure, "yes"]], ["nothing typed", [...sure, ""]],
  ])("deletes nothing after %s", async (_, answers) => {
    const who = await member(); const before = await everything();
    const { result, text } = await run(who.email, ...answers);
    expect(result).toBe("stopped"); expect(text).toContain("Nothing was deleted."); expect(await everything()).toEqual(before);
  });

  it.each(["active", "trialing", "past_due", "unpaid", "paused", "incomplete"])("refuses while a membership is %s, before asking anything else", async (status) => {
    const who = await member(status); const before = await everything();
    const { result, text } = await run(who.email);
    expect(result).toBe("stopped"); expect(text).toContain("A membership is still running."); expect(await everything()).toEqual(before);
  });

  it("refuses when a membership starts while the questions wait", async () => {
    const who = await member();
    const { result, text } = await run(who.email, ...sure, async () => {
      await stack.sql("update billing_subscriptions set status = 'active', ended_at = null where id = $1", [who.sub]); return who.email;
    });
    expect(result).toBe("stopped"); expect(text).toContain("A membership is still running.");
    expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
  });

  it("sets aside a checkout that never reached Stripe, and refuses one that did unless Stripe can be asked", async () => {
    const early = await person(); await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [early.subject]);
    expect((await run(early.email, ...sure, early.email)).result).toBe("deleted");
    const late = await person(); const intent = await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [late.subject]);
    await stack.sql("update billing_intents set session_id = 'cs_test_madeup1' where id = $1", [intent.id]);
    const off = await run(late.email);
    expect(off.result).toBe("stopped"); expect(off.text).toContain("BILLING_MODE is off");
    vi.stubEnv("BILLING_MODE", "test");
    const unasked = await run(late.email, ...sure, late.email);
    expect(unasked.result).toBe("stopped"); expect(unasked.text).toContain("Stripe couldn't be asked");
    expect(await one("select id from users where id = $1", [late.id])).toBeTruthy();
  });

  it("finishes a deletion the member began when their sign-in could not be removed, without asking them to sign in", async () => {
    const who = await member();
    await stack.sql("select kwe_erase_account($1, $2)", [who.subject, "e".repeat(64)]);
    const { result, text } = await unsafeRun(who.email, ...sure, who.email);
    expect(result).toBe("deleted"); expect(text).toContain("This finishes it."); expect(text).not.toMatch(/sign in again/);
    expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("can be asked again about a finished deletion, by its reference only", async () => {
    const who = await member(); const { text } = await run(who.email, ...sure, who.email);
    const again = await run(who.email); // As someone would after losing the first screen.
    expect(again.result).toBe("stopped"); expect(again.text).toContain("That doesn't show that an earlier deletion finished."); expect(again.text).not.toContain("Deleted");
    const known = await talk(referenceIn(text), who.email);
    expect(known.result).toBe("deleted"); expect(known.text).toContain("is finished."); expect(known.text).toContain("our code came back");
  });

  it("never says nothing was deleted when the first step may still be running", async () => {
    const who = await member(); const real = db.rpc.bind(db);
    const slow = vi.spyOn(db, "rpc").mockImplementation(((name: string, args: never) => name === "kwe_delete_checked"
      ? Promise.resolve({ data: null, error: { message: "timed out" } }) : real(name, args)) as never);
    const { result, text } = await run(who.email, ...sure, who.email); slow.mockRestore();
    expect(result).toBe("unfinished"); expect(text).toContain("NOT CONFIRMED"); expect(text).not.toContain("Nothing was deleted");
  });

  it("says so when someone else deletes the account first", async () => {
    const who = await member();
    const { result, text } = await run(who.email, ...sure, async () => { await run(who.email, ...sure, who.email); return who.email; });
    expect(result).toBe("stopped"); expect(text).toMatch(/Someone else may have just deleted it|This code has been used/); expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("stops before deleting anything when another sign-in has the address", async () => {
    const who = await member(); await stack.sql("delete from auth.users where id = $1", [who.subject]);
    const again = async () => { await stack.sql("insert into auth.users (email) values ($1)", [who.email]); await enquiry(who.email); }; await again();
    const refused = await run(who.email); expect(refused.result).toBe("stopped"); expect(refused.text).toContain("a newer sign-in record");
    await stack.sql("delete from auth.users where email = $1", [who.email]); await stack.sql("delete from enquiries where email = $1", [who.email]);
    const during = await run(who.email, ...sure, async () => { await again(); return who.email; });
    expect(during.result).toBe("stopped"); expect(during.text).toContain("Another account or sign-in has this address now.");
    expect(await one("select id from users where id = $1", [who.id])).toBeTruthy(); expect(await enquiries(who.email)).toBe(1);
    expect(await one("select id from auth.users where email = $1", [who.email])).toBeTruthy();
  });

  it("leaves alone form records sent after the operator looked, and never says that everything is gone", async () => {
    const who = await member(); await enquiry(who.email);
    const { result, text } = await run(who.email, "delete", ...sure, async () => { await enquiry(who.email); return who.email; });
    expect(result).toBe("unfinished"); expect(text).toContain("treat it as a new request"); expect(await enquiries(who.email)).toBe(1);
    await stack.sql("delete from enquiries where email = $1", [who.email]);
    await stack.sql("insert into auth.users (email) values ($1)", [who.email]);
    const later = await talk(referenceIn(text), who.email);
    expect(later.result).toBe("unfinished"); expect(later.text).toContain("an account or a sign-in at this address now");
    expect(await one("select id from auth.users where email = $1", [who.email])).toBeTruthy();
  });

  it.each(["joined", "sign-in only", "forms only"])("keeps form records when that is the decision (%s)", async (kind) => {
    const who = kind === "forms only" ? { email: "forms-kept@example.test" } : await person({ joined: kind === "joined" });
    await enquiry(who.email);
    const undecided = await run(who.email, "not sure"); expect(undecided.result).toBe("stopped"); expect(undecided.text).toContain("Nothing was deleted.");
    const { result, text } = await run(who.email, "keep", ...sure, who.email);
    expect(result).toBe("deleted"); expect(text).toContain("kept, with the reason written down"); expect(await enquiries(who.email)).toBe(1);
    expect(await one("select id from auth.users where email = $1", [who.email])).toBeUndefined();
  });

  it("deletes only form records when that is all they asked", async () => {
    const who = await person(); await enquiry(who.email);
    const { result, text } = await talk("new", "CASE-1", who.email, await codeFor(who.email, "forms"), "yes", "delete", "yes", who.email);
    expect(result).toBe("deleted"); expect(text).toContain("form records only"); expect(await enquiries(who.email)).toBe(0);
    expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
    await expect(stack.sql("select 1 from kwe_delete_requests where scope = 'forms' and used_at is not null")).resolves.toMatchObject({ rowCount: 1 });
  });

  it("checks for an open checkout again after the questions", async () => {
    const who = await person(); const intent = await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [who.subject]);
    const { result, text } = await run(who.email, ...sure, async () => { await stack.sql("update billing_intents set session_id = 'cs_test_madeup2' where id = $1", [intent.id]); return who.email; });
    expect(result).toBe("stopped"); expect(text).toContain("BILLING_MODE is off"); expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
  });

  it("carries on when the answer to the first step is lost", async () => {
    const who = await member(); const real = db.rpc.bind(db);
    const lost = vi.spyOn(db, "rpc").mockImplementation(((name: string, args: never) => name === "kwe_delete_checked"
      ? real(name, args).then(() => ({ data: null, error: { message: "fetch failed" } })) : real(name, args)) as never);
    const { result } = await run(who.email, ...sure, who.email); lost.mockRestore();
    expect(result).toBe("deleted"); expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("removes the sign-in record of someone who asked for a code and never joined", async () => {
    const who = await person({ joined: false }); const wrong = await run(who.email, ...sure, "no");
    expect(wrong.result).toBe("stopped"); expect(await traces(who.email)).toEqual([`auth.users: ${who.email}`]);
    const { result, text } = await run(who.email, ...sure, who.email);
    expect(result).toBe("deleted"); expect(text).toContain("There is no account, only a sign-in record"); expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("refuses when they finish joining while the questions wait", async () => {
    const who = await person({ joined: false });
    const { result } = await run(who.email, ...sure, async () => { await stack.sql("insert into users (email, auth_subject) values ($1, $2)", [who.email, who.subject]); return who.email; });
    expect(result).toBe("stopped"); expect(await one("select id from auth.users where id = $1", [who.subject])).toBeTruthy();
  });

  it("refuses an account whose sign-in record has another address, or none attached", async () => {
    const moved = await person(); await stack.sql("update auth.users set email = $2 where id = $1", [moved.subject, `new-${moved.email}`]);
    expect((await run(moved.email)).text).toContain("a different address from the account");
    expect((await run(`new-${moved.email}`)).text).toContain("belongs to an account with a different address");
    const loose = await person(); await stack.sql("update users set auth_subject = null where id = $1", [loose.id]);
    expect((await run(loose.email)).text).toContain("no sign-in record attached");
  });

  it("changes nothing for an unknown address or missing settings", async () => {
    const before = await everything();
    expect((await run("nobody@example.test")).text).toContain("Nothing was found with this address in this project."); expect((await run("not an address")).result).toBe("stopped");
    vi.stubEnv("BILLING_MODE", ""); expect((await talk()).text).toContain("BILLING_MODE must be");
    vi.stubEnv("BILLING_MODE", "off"); vi.stubEnv("SUPABASE_URL", "http://project.example.test"); expect((await talk()).text).toContain("SUPABASE_URL must be https://");
    expect(await everything()).toEqual(before);
  });

  it("says it stopped when the records can't be read", async () => {
    const who = await member(); const down = vi.spyOn(db, "rpc").mockResolvedValue({ data: null, error: { message: "timed out" } } as never);
    const { result, text } = await run(who.email); down.mockRestore();
    expect(result).toBe("stopped"); expect(text).toContain("couldn't reach the database"); expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
  });

  // The review of 26 December (J01).
  it("gives a code for our email only when the inbox itself asked and nobody else seems to read it, and never looks it up", async () => {
    const who = await person(); const before = await everything(); const look = vi.spyOn(db, "rpc");
    for (const answers of [["no"], ["yes", "yes"], ["yes", "not sure"]]) {
      const { result, text } = await talk("code", "CASE-1", who.email, ...answers);
      expect(result).toBe("stopped"); expect(text).toContain(SEES_INBOX); expect(text).not.toContain("Code:");
    }
    for (const answers of [["no"], ["yes", "no"]]) expect((await talk("approval", "CASE-1", who.email, ...answers)).text).not.toContain("Code:");
    expect((await talk("code", "CASE-1", who.email, "yes", "no", "all")).result).toBe("issued");
    expect(look).not.toHaveBeenCalled(); look.mockRestore(); expect(await everything()).toEqual(before);
    await expect(stack.sql("insert into kwe_delete_requests(proof, kind, scope) values ('x', 'reply', 'all')")).rejects.toThrow();
    expect(await traces(who.email)).not.toContain(`kwe_delete_requests: ${who.email}`);
  });

  it("accepts a code only for its own case and address, once, and before it runs out", async () => {
    const who = await person(); const other = await person(); const code = await codeFor(other.email); const before = await everything();
    for (const [number, email, typed] of [["CASE-1", who.email, code], ["CASE-2", other.email, code], ["CASE-1", other.email, "AAAAA-AAAAA"]]) {
      const { result, text } = await talk("new", number, email, typed);
      expect(result).toBe("stopped"); expect(text).toContain("isn't for this case and address"); expect(text).not.toContain("This address has");
    }
    const doubt = await talk("new", "CASE-1", other.email, code, "no"); expect(doubt.result).toBe("stopped"); expect(doubt.text).toContain("Don't write to this inbox again.");
    await stack.sql("update kwe_delete_requests set created_at = now() - interval '15 days', expires_at = now() - interval '1 day' where proof = $1", [requestProof("case-1", other.email, code.toLowerCase())]);
    expect((await talk("new", "CASE-1", other.email, code)).text).toContain("more than 14 days old"); expect(await everything()).toEqual(before);
    // The database checks again as it deletes.
    const late = await talk("new", "CASE-1", who.email, await codeFor(who.email), "yes", "yes", async () => { await stack.sql("update kwe_delete_requests set created_at = now() - interval '15 days', expires_at = now() - interval '1 day' where used_at is null"); return who.email; });
    expect(late.result).toBe("stopped"); expect(late.text).toContain("more than 14 days old"); expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
    const good = await codeFor(who.email);
    expect((await talk("new", "CASE-1", who.email, good, "yes", "yes", who.email)).result).toBe("deleted");
    expect((await talk("new", "CASE-1", who.email, good)).text).toContain("This code has been used.");
  });

  it("remembers an unsafe inbox in every branch", async () => {
    const live = await member("active"); const running = await unsafeRun(live.email);
    expect(running.text).toContain("Don't end it yet, and don't ask them to sign in."); expect(running.text).not.toContain("on their account page");
    const nothing = await unsafeRun("nobody-unsafe@example.test"); expect(nothing.text.split(SEES_INBOX).length).toBe(3);
    const who = await person(); const { result, text } = await unsafeRun(who.email, ...sure, who.email);
    expect(result).toBe("deleted"); expect(text).toContain("Ben's written approval"); expect(text).not.toContain("write only to this address");
    const back = await talk(referenceIn(text), who.email); expect(back.text).toContain(SEES_INBOX); expect(back.text).not.toContain("write only to this address");
  });

  it("says only that nothing was found for an unknown address or reference", async () => {
    for (const { result, text } of [await run("nobody@example.test"), await talk(makeReference("nobody@example.test"), "nobody@example.test")]) {
      expect(result).toBe("stopped"); expect(text).toMatch(/Nothing was found with this (address|reference) in this project\./); expect(text).not.toMatch(/Deleted|[Yy]ou can tell them/);
    }
  });

  it("says finished only when the job itself reads back as finished", async () => {
    const who = await member(); const real = db.from.bind(db);
    const deaf = vi.spyOn(db, "from").mockImplementation(((table: string) => {
      if (table === "kwe_erasure_jobs") throw new Error("timed out");
      return real(table);
    }) as never);
    const first = await run(who.email, ...sure, who.email); deaf.mockRestore();
    expect(first.result).toBe("unfinished"); expect(first.text).toContain("NOT CONFIRMED"); expect(first.text).not.toContain("Deleted.");
    expect((await talk(referenceIn(first.text), who.email)).result).toBe("deleted"); expect(await traces(who.subject)).toEqual([]);
  });

  it("won't carry on with a reference when the address typed isn't the one it was made for", async () => {
    const who = await member(); const reference = referenceIn((await run(who.email, ...sure, who.email)).text); const before = await everything();
    const wrong = await talk(reference, `x${who.email}`);
    expect(wrong.result).toBe("stopped"); expect(wrong.text).toContain("don't belong together"); expect(wrong.text).not.toContain("Deleted");
    expect(await everything()).toEqual(before);
    expect((await talk(reference, ` ${who.email.toUpperCase()} `)).result).toBe("deleted");
  });

  it("finds an address stored with capitals, and stops when two accounts match", async () => {
    const who = await person(); await stack.sql("update users set email = initcap(email) where id = $1", [who.id]);
    expect((await run(who.email, "")).text).toContain("This address has an account");
    await stack.sql("insert into users (email) values ($1)", [who.email]);
    const two = await run(who.email); expect(two.result).toBe("stopped"); expect(two.text).toContain("More than one record");
  });

  it.each([true, false])("refuses when the sign-in's address changes at the last moment (joined: %s)", async (joined) => {
    const who = await person({ joined }); const real = db.rpc.bind(db);
    const late = vi.spyOn(db, "rpc").mockImplementation((async (name: string, args: never) => {
      if (name === "kwe_delete_checked") await stack.sql("update auth.users set email = $2 where id = $1", [who.subject, `moved-${who.email}`]);
      return real(name, args);
    }) as never);
    const { result, text } = await run(who.email, ...sure, who.email); late.mockRestore();
    expect(result).toBe("stopped"); expect(text).toContain("The address changed while you were answering.");
    expect(await one("select id from auth.users where id = $1", [who.subject])).toBeTruthy();
  });

  it("holds a sign-in against joining while it is deleted, whichever comes first", async () => {
    const join = "insert into users (email, auth_subject) values ($1, $2)"; const proofs: string[] = [];
    const erase = "select kwe_delete_checked($4, $2, null, $1, $3, 'none', now())";
    for (const proof of ["1".repeat(64), "2".repeat(64)]) { proofs.push(proof); await stack.sql("insert into kwe_delete_requests(proof, kind, scope) values ($1, 'approval', 'all')", [proof]); }
    const settled = (work: Promise<unknown>) => work.then(() => "done", (error: Error) => error.message);
    const other = await stack.connect(); const mine = await stack.connect();
    try {
      for (const c of [other, mine]) await c.query("set role service_role");
      const joining = await person({ joined: false });
      await other.query("begin"); await other.query(join, [joining.email, joining.subject]);
      const deletion = settled(mine.query(erase, [joining.subject, joining.email, "a".repeat(64), proofs[0]]));
      await new Promise((next) => setTimeout(next, 200)); await other.query("commit");
      expect(await deletion).toBe("account_exists"); expect(await one("select id from auth.users where id = $1", [joining.subject])).toBeTruthy();
      const leaving = await person({ joined: false });
      await other.query("begin"); await other.query(erase, [leaving.subject, leaving.email, "b".repeat(64), proofs[1]]);
      const late = settled(mine.query(join, [leaving.email, leaving.subject]));
      await new Promise((next) => setTimeout(next, 200)); await other.query("commit");
      expect(await late).toBe("sign_in_gone"); expect(await traces(leaving.email, leaving.subject)).toEqual([]);
    } finally { await other.end(); await mine.end(); }
  });

  it.each(["kwe_find_person('a@example.test')", "kwe_hold_sign_in(gen_random_uuid())", "kwe_delete_checked('a', 'b', null, null, 'c', 'none', now())",
    "1 from kwe_delete_requests", "kws_clear_short_records(now())"])("keeps %s from everyone but the server", async (call) => {
    const visitor = await stack.connect();
    try {
      for (const role of ["anon", "authenticated"]) { await visitor.query(`set role ${role}`); await expect(visitor.query(`select ${call}`)).rejects.toThrow("permission denied"); }
    } finally { await visitor.end(); }
  });

  it("clears a used request and a code that ran out, and says what is there when a reference is asked about later", async () => {
    const who = await person({ joined: false }); const reference = referenceIn((await run(who.email, ...sure, who.email)).text); await codeFor("waiting@example.test");
    const rows = async () => (await one("select count(*)::int as n from kwe_delete_requests")).n;
    await stack.sql("select kws_clear_short_records(now())"); expect(await one("select 1 as kept from kwe_delete_requests where used_at is not null limit 1")).toBeTruthy();
    await stack.sql("update kwe_erasure_jobs set finished_at = now() - interval '2 days' where subject is null");
    await stack.sql("update kwe_delete_requests set used_at = now() - interval '2 days' where used_at is not null");
    await stack.sql("update kwe_delete_requests set created_at = now() - interval '15 days', expires_at = now() - interval '1 day' where used_at is null and proof <> $1",
      [(await one("select proof from kwe_delete_requests where used_at is null order by created_at desc limit 1")).proof]);
    await stack.sql("select kws_clear_short_records(now())"); expect(await rows()).toBe(1);
    const back = await talk(reference, who.email);
    expect(back.result).toBe("stopped"); expect(back.text).toContain("At this address now: no account or sign-in, and 0 from"); expect(back.text).not.toMatch(/Deleted\./);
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
