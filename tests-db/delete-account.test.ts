/** Deleting an account asked for by email (`npm run test:db`): scripts/delete-account on real PostgreSQL. Made-up people only. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { runDeletion } from "../scripts/delete-account/run";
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
  vi.stubEnv("BILLING_MODE", "off"); vi.stubEnv("ERASURE_RECEIPT_SECRET", "made-up-erasure-secret-0123456789abcdef");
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
/** Answers in order. A function runs first, so something can change while the question waits. */
async function run(...answers: (string | (() => Promise<string>))[]) {
  const said: string[] = []; const left = [...answers];
  const result = await runDeletion({ say: (line) => { said.push(line); }, ask: async (question) => {
    said.push(question); const next = left.shift();
    if (next === undefined) throw new Error(`no answer left for: ${question}`);
    return typeof next === "string" ? next : next();
  } }, db);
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
    await stack.sql("insert into enquiries (kind, contact_name, email) values ('concierge', 'Made-up Person', $1)", [who.email]);
    const { result, text } = await run(`  ${who.email.toUpperCase()} `, "1", who.email);
    expect(result).toBe("deleted");
    expect(text).toMatch(new RegExp(`Address {9}${who.email}`)); expect(text).toMatch(/Membership {6}ended/); expect(text).toMatch(/Paid orders {5}1/);
    expect(text.indexOf(who.email)).toBeLessThan(text.indexOf("This can't be undone."));
    expect(await traces(who.email, who.subject, who.id)).toEqual([]);
    expect((await one("select count(*)::int as n from billing_payments where invoice_id = $1", [who.invoice])).n).toBe(1);
    expect(await one("select user_id, auth_subject from billing_subscriptions where id = $1", [who.sub])).toEqual({ user_id: null, auth_subject: null });
    expect((await traces(other.email)).length).toBeGreaterThan(1);
  });

  it.each([
    ["no check of who asked", ["", ""]], ["another answer about the check", ["3", ""]], ["a different address", ["1", "someone-else@example.test"]],
    ["just yes", ["2", "yes"]], ["nothing typed", ["1", ""]],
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
    const { result, text } = await run(who.email, "1", async () => {
      await stack.sql("update billing_subscriptions set status = 'active', ended_at = null where id = $1", [who.sub]); return who.email;
    });
    expect(result).toBe("stopped"); expect(text).toContain("A membership is still running.");
    expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
  });

  it("sets aside a checkout that never reached Stripe, and refuses one that did unless Stripe can be asked", async () => {
    const early = await person(); await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [early.subject]);
    expect((await run(early.email, "1", early.email)).result).toBe("deleted");
    const late = await person(); const intent = await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [late.subject]);
    await stack.sql("update billing_intents set session_id = 'cs_test_madeup1' where id = $1", [intent.id]);
    const off = await run(late.email);
    expect(off.result).toBe("stopped"); expect(off.text).toContain("BILLING_MODE is off");
    vi.stubEnv("BILLING_MODE", "test");
    const unasked = await run(late.email, "1", late.email);
    expect(unasked.result).toBe("stopped"); expect(unasked.text).toContain("Stripe couldn't be asked");
    expect(await one("select id from users where id = $1", [late.id])).toBeTruthy();
  });

  it("finishes on a second run when the sign-in record could not be removed, even after the server secret changed", async () => {
    const who = await member();
    const down = vi.spyOn(db.auth.admin, "deleteUser").mockResolvedValue({ data: null, error: { code: "unexpected_failure" } } as never);
    const first = await run(who.email, "1", who.email); down.mockRestore();
    expect(first.result).toBe("unfinished"); expect(first.text).toContain("NOT FINISHED"); expect(first.text).not.toContain("Deleted.");
    expect(await one("select id from users where id = $1", [who.id])).toBeUndefined();
    vi.stubEnv("ERASURE_RECEIPT_SECRET", "another-made-up-secret-0123456789abcdef");
    const second = await run(who.email, "1", who.email);
    expect(second.text).toContain("An earlier deletion of this account stopped halfway."); expect(second.result).toBe("deleted");
    expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("carries on by itself when the sign-in record goes but the answer is lost", async () => {
    const who = await member(); const real = db.auth.admin.deleteUser.bind(db.auth.admin);
    const lost = vi.spyOn(db.auth.admin, "deleteUser").mockImplementationOnce(async (id) => { await real(id); throw new Error("timed out"); });
    const { result } = await run(who.email, "1", who.email); lost.mockRestore();
    expect(result).toBe("deleted"); expect(await traces(who.email, who.subject)).toEqual([]);
    const again = await run(who.email); // As someone would after losing the first screen.
    expect(again.text).toContain("Nothing was deleted this time."); expect(again.text).toContain("the deletion is now complete: tell them it's done");
  });

  it("never says nothing was deleted when the first step may still be running", async () => {
    const who = await member(); const real = db.rpc.bind(db);
    const slow = vi.spyOn(db, "rpc").mockImplementation(((name: string, args: never) => name === "kwe_erase_account"
      ? Promise.resolve({ data: null, error: { message: "timed out" } }) : real(name, args)) as never);
    const { result, text } = await run(who.email, "1", who.email); slow.mockRestore();
    expect(result).toBe("unfinished"); expect(text).toContain("NOT CONFIRMED"); expect(text).not.toContain("Nothing was deleted");
  });

  it("says so when someone else deletes the account first", async () => {
    const who = await member();
    const { result, text } = await run(who.email, "1", async () => { await run(who.email, "1", who.email); return who.email; });
    expect(result).toBe("stopped"); expect(text).toContain("Someone else may have just deleted it"); expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("never says deleted while a newer sign-in record has the same address", async () => {
    const who = await member(); await stack.sql("delete from auth.users where id = $1", [who.subject]);
    const again = async () => stack.sql("insert into auth.users (email) values ($1)", [who.email]); await again();
    const refused = await run(who.email); expect(refused.result).toBe("stopped"); expect(refused.text).toContain("a newer sign-in record");
    await stack.sql("delete from auth.users where email = $1", [who.email]);
    const during = await run(who.email, "1", async () => { await again(); return who.email; });
    expect(during.result).toBe("unfinished"); expect((await run(who.email, "1", who.email)).result).toBe("deleted"); expect(await traces(who.email)).toEqual([]);
  });

  it("checks for an open checkout again after the questions", async () => {
    const who = await person(); const intent = await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [who.subject]);
    const { result, text } = await run(who.email, "1", async () => { await stack.sql("update billing_intents set session_id = 'cs_test_madeup2' where id = $1", [intent.id]); return who.email; });
    expect(result).toBe("stopped"); expect(text).toContain("BILLING_MODE is off"); expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
  });

  it("carries on when the answer to the first step is lost", async () => {
    const who = await member(); const real = db.rpc.bind(db);
    const lost = vi.spyOn(db, "rpc").mockImplementation(((name: string, args: never) => name === "kwe_erase_account"
      ? real(name, args).then(() => ({ data: null, error: { message: "fetch failed" } })) : real(name, args)) as never);
    const { result } = await run(who.email, "1", who.email); lost.mockRestore();
    expect(result).toBe("deleted"); expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("removes the sign-in record of someone who asked for a code and never joined", async () => {
    const who = await person({ joined: false }); const wrong = await run(who.email, "1", "no");
    expect(wrong.result).toBe("stopped"); expect(await traces(who.email)).toEqual([`auth.users: ${who.email}`]);
    const { result, text } = await run(who.email, "1", who.email);
    expect(result).toBe("deleted"); expect(text).toContain("There is no account, only a sign-in record"); expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("refuses when they finish joining while the questions wait", async () => {
    const who = await person({ joined: false });
    const { result } = await run(who.email, "1", async () => { await stack.sql("insert into users (email, auth_subject) values ($1, $2)", [who.email, who.subject]); return who.email; });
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
    expect((await run("nobody@example.test")).text).toContain("no account or sign-in record"); expect((await run("not an address")).result).toBe("stopped");
    vi.stubEnv("BILLING_MODE", ""); expect((await run()).text).toContain("Set BILLING_MODE");
    vi.stubEnv("BILLING_MODE", "off"); vi.stubEnv("ERASURE_RECEIPT_SECRET", "short"); expect((await run()).text).toContain("Set ERASURE_RECEIPT_SECRET");
    expect(await everything()).toEqual(before);
  });

  it("says it stopped when the records can't be read", async () => {
    const who = await member(); const down = vi.spyOn(db.auth.admin, "getUserById").mockResolvedValue({ data: { user: null }, error: { code: "unexpected_failure" } } as never);
    const { result, text } = await run(who.email); down.mockRestore();
    expect(result).toBe("unfinished"); expect(text).toContain("couldn't reach the database"); expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
  });
});
