/** Deleting an account asked for by email (`npm run test:db`): scripts/delete-account on real PostgreSQL. Made-up people only. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { makeReference, runDeletion } from "../scripts/delete-account/run";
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
/** The account holder answered our new message with its code. */
const sure = ["confirmed", "K7P2QX", "k7p2qx"];
/** A new request where writing to the address is safe. */
const run = (email: string, ...answers: Answer[]) => talk("new", "yes", email, ...answers);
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
    await stack.sql("insert into enquiries (kind, contact_name, email) values ('concierge', 'Made-up Person', $1)", [who.email]);
    const { result, text } = await run(`  ${who.email.toUpperCase()} `, ...sure, who.email, "cleared");
    expect(result).toBe("deleted");
    expect(text).toMatch(/Joined {10}\d/); expect(text).toMatch(/Membership {6}ended/); expect(text).toMatch(/Paid orders {5}1/);
    expect(text.indexOf("Membership")).toBeLessThan(text.indexOf("Deleting can't be undone."));
    expect(text).not.toContain(who.email); // The operator typed it. The script never adds it to the screen.
    expect(text).toContain("You can tell them that their account or sign-in and their form records are deleted.");
    expect(await traces(who.email, who.subject, who.id)).toEqual([]);
    expect((await one("select count(*)::int as n from billing_payments where invoice_id = $1", [who.invoice])).n).toBe(1);
    expect(await one("select user_id, auth_subject from billing_subscriptions where id = $1", [who.sub])).toEqual({ user_id: null, auth_subject: null });
    expect((await traces(other.email)).length).toBeGreaterThan(1);
  });

  it.each([
    ["no check of who asked", [""]], ["another answer about the check", ["1"]], ["just yes to the check", ["yes"]],
    ["a reply without our code", ["confirmed", "K7P2QX", ""]], ["a reply with another code", ["confirmed", "K7P2QX", "K7P2QY"]], ["no code sent", ["confirmed", "", ""]],
    ["an approval that isn't written down", ["approved", ""]], ["an approval without a real reference", ["approved", "yes"]],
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
    expect((await run(early.email, ...sure, early.email, "cleared")).result).toBe("deleted");
    const late = await person(); const intent = await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [late.subject]);
    await stack.sql("update billing_intents set session_id = 'cs_test_madeup1' where id = $1", [intent.id]);
    const off = await run(late.email);
    expect(off.result).toBe("stopped"); expect(off.text).toContain("BILLING_MODE is off");
    vi.stubEnv("BILLING_MODE", "test");
    const unasked = await run(late.email, ...sure, late.email);
    expect(unasked.result).toBe("stopped"); expect(unasked.text).toContain("Stripe couldn't be asked");
    expect(await one("select id from users where id = $1", [late.id])).toBeTruthy();
  });

  it("finishes with its reference when the sign-in record could not be removed, even after a new sign-in changed the receipt", async () => {
    const who = await member();
    const down = vi.spyOn(db.auth.admin, "deleteUser").mockResolvedValue({ data: null, error: { code: "unexpected_failure" } } as never);
    const first = await run(who.email, ...sure, who.email, "cleared"); down.mockRestore();
    expect(first.result).toBe("unfinished"); expect(first.text).toContain("NOT FINISHED"); expect(first.text).not.toContain("Deleted.");
    expect(await one("select id from users where id = $1", [who.id])).toBeUndefined();
    const without = await run(who.email);
    expect(without.result).toBe("stopped"); expect(without.text).toContain("An earlier deletion of this account stopped halfway.");
    // As lib/auth/complete.ts does when they sign in again meanwhile.
    await stack.sql("update kwe_erasure_jobs set receipt_hash = $2 where subject = $1", [who.subject, "f".repeat(64)]);
    const second = await talk(referenceIn(first.text), who.email, "cleared");
    expect(second.result).toBe("deleted"); expect(second.text).toContain("Deleted.");
    expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("carries on by itself when the sign-in record goes but the answer is lost", async () => {
    const who = await member(); const real = db.auth.admin.deleteUser.bind(db.auth.admin);
    const lost = vi.spyOn(db.auth.admin, "deleteUser").mockImplementationOnce(async (id) => { await real(id); throw new Error("timed out"); });
    const { result, text } = await run(who.email, ...sure, who.email, "cleared"); lost.mockRestore();
    expect(result).toBe("deleted"); expect(await traces(who.email, who.subject)).toEqual([]);
    const again = await run(who.email); // As someone would after losing the first screen.
    expect(again.result).toBe("stopped"); expect(again.text).toContain("That doesn't show that an earlier deletion finished."); expect(again.text).not.toMatch(/tell them (it's|that)/);
    const known = await talk(referenceIn(text), who.email, "cleared");
    expect(known.result).toBe("deleted"); expect(known.text).toContain("is finished.");
  });

  it("never says nothing was deleted when the first step may still be running", async () => {
    const who = await member(); const real = db.rpc.bind(db);
    const slow = vi.spyOn(db, "rpc").mockImplementation(((name: string, args: never) => name === "kwe_erase_account_at"
      ? Promise.resolve({ data: null, error: { message: "timed out" } }) : real(name, args)) as never);
    const { result, text } = await run(who.email, ...sure, who.email, "cleared"); slow.mockRestore();
    expect(result).toBe("unfinished"); expect(text).toContain("NOT CONFIRMED"); expect(text).not.toContain("Nothing was deleted");
  });

  it("says so when someone else deletes the account first", async () => {
    const who = await member();
    const { result, text } = await run(who.email, ...sure, async () => { await run(who.email, ...sure, who.email, "cleared"); return who.email; });
    expect(result).toBe("stopped"); expect(text).toContain("Someone else may have just deleted it"); expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("never touches a newer sign-in at the same address, and never says that everything is gone", async () => {
    const who = await member(); await stack.sql("delete from auth.users where id = $1", [who.subject]);
    const again = async () => stack.sql("insert into auth.users (email) values ($1)", [who.email]); await again();
    const refused = await run(who.email); expect(refused.result).toBe("stopped"); expect(refused.text).toContain("a newer sign-in record");
    await stack.sql("delete from auth.users where email = $1", [who.email]);
    const during = await run(who.email, ...sure, async () => { await again(); return who.email; });
    const newer = await one("select id from auth.users where email = $1", [who.email]);
    for (const seen of [during, await talk(referenceIn(during.text), who.email)]) {
      expect(seen.result).toBe("unfinished"); expect(seen.text).toContain("treat it as a new request"); expect(seen.text).not.toContain("You can tell them");
      expect(await one("select id from auth.users where email = $1", [who.email])).toEqual(newer);
    }
  });

  it("checks for an open checkout again after the questions", async () => {
    const who = await person(); const intent = await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [who.subject]);
    const { result, text } = await run(who.email, ...sure, async () => { await stack.sql("update billing_intents set session_id = 'cs_test_madeup2' where id = $1", [intent.id]); return who.email; });
    expect(result).toBe("stopped"); expect(text).toContain("BILLING_MODE is off"); expect(await one("select id from users where id = $1", [who.id])).toBeTruthy();
  });

  it("carries on when the answer to the first step is lost", async () => {
    const who = await member(); const real = db.rpc.bind(db);
    const lost = vi.spyOn(db, "rpc").mockImplementation(((name: string, args: never) => name === "kwe_erase_account_at"
      ? real(name, args).then(() => ({ data: null, error: { message: "fetch failed" } })) : real(name, args)) as never);
    const { result } = await run(who.email, ...sure, who.email, "cleared"); lost.mockRestore();
    expect(result).toBe("deleted"); expect(await traces(who.email, who.subject)).toEqual([]);
  });

  it("removes the sign-in record of someone who asked for a code and never joined", async () => {
    const who = await person({ joined: false }); const wrong = await run(who.email, ...sure, "no");
    expect(wrong.result).toBe("stopped"); expect(await traces(who.email)).toEqual([`auth.users: ${who.email}`]);
    const { result, text } = await run(who.email, ...sure, who.email, "cleared");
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
  it("asks first whether writing to the address is safe, and then takes only an approved check", async () => {
    const who = await person(); const before = await everything();
    const unsure = await talk("new", "not sure"); expect(unsure.result).toBe("stopped"); expect(unsure.text).not.toContain("Address on the account");
    const refused = await talk("new", "no", who.email, "confirmed"); expect(refused.result).toBe("stopped"); expect(await everything()).toEqual(before);
    const { result, text } = await talk("new", "no", who.email, "approved", "NOTE-14", who.email, "cleared");
    expect(result).toBe("deleted"); expect(text).toContain("Then don't write to it."); expect(text).toContain("approved another way, NOTE-14");
  });

  it("says only that nothing was found for an unknown address or reference", async () => {
    for (const { result, text } of [await run("nobody@example.test"), await talk(makeReference("nobody@example.test"), "nobody@example.test")]) {
      expect(result).toBe("stopped"); expect(text).toMatch(/Nothing was found with this (address|reference) in this project\./); expect(text).not.toMatch(/Deleted|[Yy]ou can tell them/);
    }
  });

  it("says finished only when the job itself reads back as finished", async () => {
    const who = await member(); const real = db.from.bind(db);
    const deaf = vi.spyOn(db, "from").mockImplementation(((table: string) => {
      const rows = real(table);
      if (table === "kwe_erasure_jobs") rows.update = (() => ({ eq: async () => ({ error: null }) })) as never;
      return rows;
    }) as never);
    const first = await run(who.email, ...sure, who.email); deaf.mockRestore();
    expect(first.result).toBe("unfinished"); expect(first.text).toContain("NOT FINISHED"); expect(first.text).not.toContain("Deleted.");
    expect(await one("select subject from kwe_erasure_jobs where subject = $1", [who.subject])).toBeTruthy();
    expect((await talk(referenceIn(first.text), who.email, "cleared")).result).toBe("deleted"); expect(await traces(who.subject)).toEqual([]);
  });

  it("won't carry on with a reference when the address typed isn't the one it was made for", async () => {
    const who = await member(); await stack.sql("insert into enquiries (kind, contact_name, email) values ('concierge', 'Made-up Person', $1)", [who.email]);
    const down = vi.spyOn(db.auth.admin, "deleteUser").mockResolvedValue({ data: null, error: { code: "unexpected_failure" } } as never);
    const reference = referenceIn((await run(who.email, ...sure, who.email)).text); down.mockRestore(); const before = await everything();
    const wrong = await talk(reference, `x${who.email}`, "cleared");
    expect(wrong.result).toBe("stopped"); expect(wrong.unasked).toBe(1); expect(wrong.text).toContain("don't belong together"); expect(wrong.text).not.toMatch(/Deleted|You can tell them/);
    expect(await everything()).toEqual(before);
    expect((await talk(reference, ` ${who.email.toUpperCase()} `, "cleared")).result).toBe("deleted");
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
      if (/^kwe_erase_/.test(name)) await stack.sql("update auth.users set email = $2 where id = $1", [who.subject, `moved-${who.email}`]);
      return real(name, args);
    }) as never);
    const { result, text } = await run(who.email, ...sure, who.email); late.mockRestore();
    expect(result).toBe("stopped"); expect(text).toContain("The address changed while you were answering.");
    expect(await one("select id from auth.users where id = $1", [who.subject])).toBeTruthy();
  });

  it("holds a sign-in against joining while it is deleted, whichever comes first", async () => {
    const join = "insert into users (email, auth_subject) values ($1, $2)"; const erase = "select kwe_erase_unjoined($1, $2, $3)";
    const settled = (work: Promise<unknown>) => work.then(() => "done", (error: Error) => error.message);
    const other = await stack.connect(); const mine = await stack.connect();
    try {
      for (const c of [other, mine]) await c.query("set role service_role");
      const joining = await person({ joined: false });
      await other.query("begin"); await other.query(join, [joining.email, joining.subject]);
      const deletion = settled(mine.query(erase, [joining.subject, joining.email, "a".repeat(64)]));
      await new Promise((next) => setTimeout(next, 200)); await other.query("commit");
      expect(await deletion).toBe("account_exists"); expect(await one("select id from auth.users where id = $1", [joining.subject])).toBeTruthy();
      const leaving = await person({ joined: false });
      await other.query("begin"); await other.query(erase, [leaving.subject, leaving.email, "b".repeat(64)]);
      const late = settled(mine.query(join, [leaving.email, leaving.subject]));
      await new Promise((next) => setTimeout(next, 200)); await other.query("commit");
      expect(await late).toBe("sign_in_gone"); expect(await traces(leaving.email, leaving.subject)).toEqual([]);
    } finally { await other.end(); await mine.end(); }
  });

  it.each(["kwe_find_person('a@example.test')", "kwe_hold_sign_in(gen_random_uuid())", "kwe_erase_account_at(gen_random_uuid(), 'a', 'b')",
    "kwe_erase_unjoined(gen_random_uuid(), 'a', 'b')"])("keeps %s from everyone but the server", async (call) => {
    const visitor = await stack.connect();
    try {
      for (const role of ["anon", "authenticated"]) { await visitor.query(`set role ${role}`); await expect(visitor.query(`select ${call}`)).rejects.toThrow("permission denied"); }
    } finally { await visitor.end(); }
  });

  it("treats the website's forms as their own step, with or without an account", async () => {
    const email = "forms-only@example.test"; await stack.sql("insert into enquiries (kind, contact_name, email) values ('concierge', 'Made-up Person', $1)", [email]);
    const kept = await run(email, ...sure, "kept");
    expect(kept.result).toBe("deleted"); expect(kept.text).toContain("only records from the website's forms"); expect(kept.text).toContain("Say what we kept"); expect(kept.text).not.toContain("Deleted.");
    const wrong = await run(email, ...sure, "cleared"); expect(wrong.result).toBe("unfinished"); expect(wrong.text).toContain("Records still there: 1."); expect(wrong.text).not.toContain("You can tell them");
    const done = await run(email, ...sure, async () => { await stack.sql("delete from enquiries where email = $1", [email]); return "cleared"; });
    expect(done.result).toBe("deleted"); expect(done.text).toContain("You can tell them that their form records are deleted.");
    const who = await person({ joined: false }); const later = await run(who.email, ...sure, who.email, "later");
    expect(later.result).toBe("unfinished"); expect(later.text).toContain("Deleted."); expect(later.text).not.toContain("You can tell them");
  });

  it("still leads to the forms after the finished deletion's record has been cleared", async () => {
    const who = await person({ joined: false }); await stack.sql("insert into enquiries (kind, contact_name, email) values ('concierge', 'Made-up Person', $1)", [who.email]);
    const first = await run(who.email, ...sure, who.email, "later"); const reference = referenceIn(first.text);
    await stack.sql("update kwe_erasure_jobs set finished_at = now() - interval '2 days' where subject is null");
    await stack.sql("select kws_clear_short_records(now())");
    const back = await talk(reference, who.email);
    expect(back.result).toBe("stopped"); expect(back.text).toContain("Run this again and type new."); expect(back.text).not.toMatch(/Deleted\.|You can tell them/);
    const again = await run(who.email, ...sure, async () => { await stack.sql("delete from enquiries where email = $1", [who.email]); return "cleared"; });
    expect(again.result).toBe("deleted"); expect(await traces(who.email)).toEqual([]);
  });
});
