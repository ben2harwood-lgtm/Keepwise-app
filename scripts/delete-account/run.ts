/** The steps behind scripts/delete-account.mjs. The deletion itself is the website's own (lib/account-erasure.ts). */
import { createHmac, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deletionState, eraseAccount, finishErasure, receiptHash, refusal } from "../../lib/account-erasure";
import { getDb } from "../../lib/db";

/** `ask` fails when the person closes the terminal. `secret` never shows what is typed. */
export interface Talk { say(line: string): void; ask(question: string): Promise<string>; secret(question: string): Promise<string> }
export type Outcome = "deleted" | "stopped" | "unfinished";

type Found = {
  accounts: { id: string; auth_subject: string | null; created_at: string }[];
  sign_ins: { id: string; created_at: string; last_sign_in_at: string | null; same_address: boolean; joined: boolean; erasing: boolean }[];
  forms: { enquiries: number; plus_interest: number; quiz_responses: number };
};
/** `step` decides what may be said if this stops: nothing changed, unknown, or the deletion was read back as finished. */
type Run = { db: SupabaseClient; talk: Talk; email: string; safe: boolean; check: string; reference: string; step: "before" | "started" | "finished" };

const day = (at: string | null | undefined) => at && Number.isFinite(Date.parse(at))
  ? new Date(at).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "Europe/London" }) : "never";
const read = <T,>(result: { data: T | null; error: unknown }): T => {
  if (result.error || result.data === null) throw new Error("unreadable");
  return result.data;
};
const answer = async (talk: Talk, question: string) => (await talk.ask(question)).trim().toLowerCase();
const stop = (talk: Talk, why: string): Outcome => { talk.say(`\nStopped. Nothing was deleted. ${why}`); return "stopped"; };
/** The database compares the address exactly, ignoring only capitals and outer spaces, and it never goes in a web address. */
const find = async (db: SupabaseClient, address: string) => read(await db.rpc("kwe_find_person", { address })) as Found;
const total = (forms: Found["forms"]) => forms.enquiries + forms.plus_interest + forms.quiz_responses;

/** The project's host, or null for anything a key mustn't be sent to. Plain http is only for a test project on this computer. */
export function projectHost(address: string | undefined): string | null {
  try {
    const url = new URL(address ?? "");
    const local = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if ((url.protocol !== "https:" && !local) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url.host;
  } catch { return null; }
}

/** Every setting is asked for, so a key left in the shell is never used by mistake. The project is agreed before the key is typed. */
export async function readSettings(talk: Talk): Promise<boolean> {
  for (const name of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "BILLING_MODE", "APP_URL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRICE_SYSTEM"])
    delete process.env[name];
  const set = async (name: string, ask: (question: string) => Promise<string>, note = "") => {
    const value = (await ask(`${name}${note}: `)).trim();
    if (value) process.env[name] = value;
  };
  const plain = (question: string) => talk.ask(question); const hidden = (question: string) => talk.secret(question);
  try {
    talk.say("Don't record or share this screen. Use the website's own settings.");
    await set("SUPABASE_URL", plain);
    const host = projectHost(process.env.SUPABASE_URL);
    if (!host) { stop(talk, "SUPABASE_URL must be https://, then the project's host and nothing else."); return false; }
    talk.say(`\nProject: ${host}`);
    if (process.env.SUPABASE_URL!.startsWith("http:")) talk.say("This is a test project on this computer. Use made-up people only.");
    if (await answer(talk, "Look up the host in your own notes, not above, and type it: ") !== host) { stop(talk, "That isn't the same project."); return false; }
    await set("SUPABASE_SERVICE_ROLE_KEY", hidden, " (won't show)");
    await set("BILLING_MODE", plain, " (off, test or live)");
    if (["test", "live"].includes(process.env.BILLING_MODE ?? "")) {
      talk.say("The next four are needed only if they left a checkout unfinished. Press Enter to skip one.");
      await set("APP_URL", plain);
      await set("STRIPE_SECRET_KEY", hidden, " (won't show)");
      await set("STRIPE_WEBHOOK_SECRET", hidden, " (won't show)");
      await set("STRIPE_PRICE_SYSTEM", plain);
    }
    return true;
  } catch { stop(talk, "The settings weren't finished."); return false; }
}

type Order = { tier: string; paid_at: string | null; refunded: boolean; retired_at: string | null; session_id: string | null };
const ordersOf = async (db: SupabaseClient, account: string) =>
  read(await db.from("billing_intents").select("tier,paid_at,refunded,retired_at,session_id").eq("user_id", account)) as Order[];
/** With billing off, unfinished checkouts are set aside without asking Stripe. That is right only if none ever reached it. */
const uncheckable = (orders: Order[]) => process.env.BILLING_MODE === "off" &&
  orders.some((o) => !o.paid_at && !o.refunded && !o.retired_at && o.session_id);
const UNCHECKABLE = "They have an unfinished checkout, and BILLING_MODE is off here, so Stripe wouldn't be asked about it. Start again with the website's billing settings.";

/** What the database can refuse. It then undoes the whole step, so nothing was deleted. */
const REFUSED: Record<string, string> = {
  payment_in_progress: "A checkout they started may still take a payment, or Stripe couldn't be asked. Check that you gave the website's billing settings, wait a day for the checkout to close, and try again. If it still refuses, tell Ben.",
  cancellation_pending: "A cancellation or refund for this account isn't finished yet. Wait for it to finish, then try again.",
  subscription_live: "A membership is still running. Ask them to end it on their account page. If they can't sign in, tell Ben. Then try again.",
  address_changed: "The address changed while you were answering. Start again.",
  sign_in_gone: "This sign-in went while you were answering. Start again to see what is there.",
  account_exists: "They finished joining while you were answering. Start again.",
  erasure_pending: "Another deletion of this sign-in has begun. Finish that one with its own reference.",
};

/** How we know the right person is asking. Each way needs its own word and its own proof. Anything else stops. */
async function verified(run: Run): Promise<boolean> {
  const { talk, safe } = run;
  talk.say("\nHow do we know the account holder wants this?");
  if (safe) talk.say("  confirmed  They said yes to this deletion, in reply to a new message we wrote to this address, with our code.");
  talk.say("  approved   Ben approved another check for this request, and it is written down with a reference.");
  const how = await answer(talk, `Type ${safe ? "confirmed or approved" : "approved"}. Anything else stops: `);
  if (how === "confirmed" && safe) {
    const sent = await answer(talk, "The code in our message: ");
    if (!/^[a-z0-9]{6,20}$/.test(sent) || await answer(talk, "The code in their reply: ") !== sent) return false;
    run.check = "confirmed by the account holder with our code";
    return true;
  }
  if (how !== "approved") return false;
  const written = (await talk.ask("The reference of the written approval: ")).trim();
  if (!/^(?=.*\d)[A-Za-z0-9-]{3,40}$/.test(written)) return false;
  run.check = `approved another way, ${written}`;
  return true;
}

/** Twenty random characters, then five that check the address. They catch a mistyped address and can't be turned back into one. */
export function makeReference(email: string, random = randomBytes(10).toString("hex")): string {
  return (random + createHmac("sha256", random).update(email).digest("hex").slice(0, 5)).match(/.{5}/g)!.join("-");
}
/** The last two steps before anything changes: the reference is written down, then the address is typed again. */
async function certain(run: Run): Promise<boolean> {
  run.reference = makeReference(run.email);
  run.talk.say(`\nWrite this reference in the private record now: ${run.reference}`);
  run.talk.say("If this stops halfway, only the reference can finish it.");
  run.talk.say("Deleting can't be undone.");
  return await answer(run.talk, "To delete it for good, type the address again: ") === run.email;
}

const TRIES = 3;
/** Finishes the one job this reference belongs to, and nothing else. Safe to repeat, so a lost answer is tried again here. */
async function finish(run: Run): Promise<Outcome> {
  const { db, talk } = run;
  run.step = "started";
  for (let attempt = 1; run.step === "started"; attempt++) {
    try {
      // Returns only when the job has been read back as finished.
      await finishErasure(db, run.reference, undefined, "reference");
      run.step = "finished";
    } catch {
      if (attempt === TRIES) return await unknown(run);
      await new Promise((next) => setTimeout(next, 500 * attempt));
    }
  }
  talk.say(`\nDeleted. The deletion with reference ${run.reference} is finished.`);
  const now = await find(db, run.email);
  if (now.accounts.length || now.sign_ins.length) {
    talk.say("\nThere is an account or a sign-in at this address now. It was made after that deletion.");
    talk.say("It hasn't been touched. Don't tell them that everything is gone. Tell Ben, and treat it as a new request.");
    return "unfinished";
  }
  return forms(run);
}
const jobsOf = async (db: SupabaseClient, reference: string) =>
  read(await db.from("kwe_erasure_jobs").select("subject").eq("reference", receiptHash(reference))) as { subject: string | null }[];
async function unknown({ db, talk, reference }: Run): Promise<Outcome> {
  const begun = await jobsOf(db, reference).catch(() => []);
  talk.say(begun.length ? "\nNOT FINISHED. The deletion has begun, but we couldn't confirm that the sign-in is gone. Don't tell them it's done."
    : "\nNOT CONFIRMED. We couldn't tell whether anything was deleted. Don't tell them it's done.");
  talk.say(`Wait a minute, run this again and type the reference: ${reference}. If it happens twice, tell Ben.`);
  return "unfinished";
}

/** What people sent through the website's forms isn't part of an account, so it has its own answer in the record. */
async function forms(run: Run): Promise<Outcome> {
  const { db, talk } = run; const account = run.step === "finished";
  talk.say("\nThe forms are a separate step.");
  const before = (await find(db, run.email)).forms;
  talk.say(`Records under this address now: enquiries ${before.enquiries}, plus_interest ${before.plus_interest}, quiz_responses ${before.quiz_responses}.`);
  talk.say(total(before) ? "Look at those tables in Supabase. Delete each record, or write down why we keep it."
    : "If they told us they used another address on a form, look for that in the same tables in Supabase.");
  const said = await answer(talk, "Then type cleared, kept or later: ");
  const left = total((await find(db, run.email)).forms);
  const done = said === "kept" || (said === "cleared" && !left);
  if (said === "cleared" && left) talk.say(`\nRecords still there: ${left}.`);
  if (!done) talk.say(`\nThe forms are still to do. Don't tell them that everything is gone.${account ? "" : " Nothing else was found to delete."}`);
  else if (said === "kept") talk.say(`\nYou can tell them that ${account ? "their account or sign-in is deleted" : "we checked our form records"}. Say what we kept from the forms, and why.`);
  else talk.say(`\nYou can tell them that ${account ? "their account or sign-in and " : ""}their form records are deleted.`);
  if (done) talk.say("Write only to an address they agreed is safe. Their emails to us are still in the inbox, and plans saved on their own devices stay there until they clear them.");
  talk.say("\nFor the private record:");
  talk.say(`  Reference  ${account ? run.reference : "none, there was no account or sign-in"}`);
  talk.say(`  Check      ${run.check}`);
  talk.say(`  Forms      ${!done ? "still to do" : said === "kept" ? "some kept, with the reason written down" : "none left"}`);
  talk.say(`  Date       ${day(new Date().toISOString())}`);
  if (!done) talk.say(`When the forms are done, run this again${account ? " with the reference" : ""}.`);
  return done ? "deleted" : "unfinished";
}

async function deleteAccount(run: Run, found: Found): Promise<Outcome> {
  const { db, talk, email } = run; const [account] = found.accounts;
  const subject = account.auth_subject;
  if (!subject) return stop(talk, "This account has no sign-in record attached, so this script can't delete it safely. Tell Ben.");
  const signIn = found.sign_ins.find((s) => s.id === subject);
  if (signIn && !signIn.same_address) return stop(talk, "The sign-in record has a different address from the account. Tell Ben.");
  if (found.sign_ins.some((s) => s.id !== subject)) return stop(talk, "This address has a newer sign-in record that doesn't belong to the account. Tell Ben.");
  const memberships = read(await db.from("billing_subscriptions").select("status,ended_at").eq("user_id", account.id)) as { status: string; ended_at: string | null }[];
  const orders = await ordersOf(db, account.id);
  const grants = read(await db.from("kw_founding_grants").select("ends_at,revoked_at").eq("recipient_id", account.id)) as { ends_at: string | null; revoked_at: string | null }[];
  const { due, pending } = await deletionState(db, account.id);
  const running = memberships.filter((m) => !m.ended_at && !["canceled", "incomplete_expired"].includes(m.status));
  const paid = orders.filter((o) => o.paid_at && !o.refunded);
  const free = grants.find((g) => !g.revoked_at && g.ends_at && Date.parse(g.ends_at) > Date.now());

  talk.say("\nThis address has an account:");
  talk.say(`  Joined          ${day(account.created_at)}`);
  talk.say(`  Last signed in  ${signIn ? day(signIn.last_sign_in_at) : "the sign-in record is already gone"}`);
  talk.say(`  Membership      ${running.length ? `running (${running.map((m) => m.status).join(", ")})` : memberships.length ? "ended" : "none"}`);
  talk.say(`  Paid orders     ${paid.length}${paid.some((o) => o.tier === "gift") ? ", including a gift. A code they never used or passed on may be lost" : ""}`);
  if (free) talk.say(`  Free year       until ${day(free.ends_at)}. They lose the rest of it`);
  if (due) talk.say(`  Deletion        already set for ${day(due)}. That isn't the day they asked. Count the month from the day they asked`);

  if (running.length) return stop(talk, REFUSED.subscription_live);
  if (pending) return stop(talk, REFUSED.cancellation_pending);
  if (uncheckable(orders)) return stop(talk, UNCHECKABLE);

  talk.say("\nThis will delete their address, sign-in, email choices and household sharing details.");
  talk.say("It keeps payment records, without their address.");
  if (!await verified(run) || !await certain(run)) return stop(talk, "The answers didn't match.");

  // Time has passed while the questions waited. The database checks all of this again as it deletes.
  const now = await find(db, email);
  if (now.accounts.length !== 1 || now.accounts[0].id !== account.id || now.accounts[0].auth_subject !== subject) {
    talk.say("\nStopped. This run deleted nothing, but the account changed while you were answering. Someone else may have just deleted it. Run this again to see what is there.");
    return "stopped";
  }
  if (uncheckable(await ordersOf(db, account.id))) return stop(talk, UNCHECKABLE);
  run.step = "started";
  try { await eraseAccount(db, account.id, subject, run.reference, undefined, email); }
  catch (error) {
    const why = REFUSED[error instanceof Error ? error.message : ""];
    if (why) return stop(talk, why);
    // The answer can be lost after the work is done, so the job itself is looked up next.
  }
  return finish(run);
}

/** An address that asked for a code and never finished joining. */
async function deleteSignIn(run: Run, found: Found): Promise<Outcome> {
  const { db, talk, email } = run; const [signIn] = found.sign_ins;
  if (signIn.joined) return stop(talk, "This sign-in belongs to an account with a different address. Tell Ben.");
  if (signIn.erasing) return stop(talk, "An earlier deletion of this account stopped halfway. Run this again with its reference. If there isn't one, ask them to sign in again, which finishes it, or tell Ben.");
  talk.say("\nThere is no account, only a sign-in record:");
  talk.say(`  First asked     ${day(signIn.created_at)}`);
  talk.say(`  Last signed in  ${day(signIn.last_sign_in_at)}`);
  if (!await verified(run) || !await certain(run)) return stop(talk, "The answers didn't match.");
  run.step = "started";
  const { error } = await db.rpc("kwe_erase_unjoined", { subject: signIn.id, address: email, receipt_hash: receiptHash(run.reference) });
  const why = error && REFUSED[refusal(error)];
  return why ? stop(talk, why) : finish(run);
}

async function resume(run: Run, typed: string): Promise<Outcome> {
  const { db, talk } = run;
  if (!/^[a-f0-9]{5}(-[a-f0-9]{5}){4}$/.test(typed)) return stop(talk, "Type new, or a reference such as 1a2b3-4c5d6-7e8f9-0a1b2-c3d4e.");
  run.email = await answer(talk, "Type the address it was for: ");
  if (makeReference(run.email, typed.replace(/-/g, "").slice(0, 20)) !== typed) {
    talk.say("\nStopped. This run changed nothing. The address and the reference don't belong together. Check both and try again.");
    return "stopped";
  }
  if (!(await jobsOf(db, typed)).length) {
    talk.say("\nStopped. Nothing was found with this reference in this project. That doesn't show that anything was deleted.");
    talk.say("Check the project, wait a minute and try again.");
    // kws_clear_short_records removes a finished deletion, and its reference with it, after 24 hours.
    talk.say("If it's a day or more since you wrote the reference down, the deletion may have finished and its record been cleared. Run this again and type new. If it finds no account or sign-in, only the forms are left to check. Otherwise tell Ben.");
    return "stopped";
  }
  run.reference = typed;
  return finish(run);
}

export async function runDeletion(talk: Talk, client?: SupabaseClient): Promise<Outcome> {
  const host = projectHost(process.env.SUPABASE_URL);
  if (!host) return stop(talk, "SUPABASE_URL must be https://, then the project's host and nothing else.");
  const db = client ?? getDb();
  if (!db) return stop(talk, "SUPABASE_SERVICE_ROLE_KEY is missing.");
  if (!["off", "test", "live"].includes(process.env.BILLING_MODE ?? "")) return stop(talk, "BILLING_MODE must be the same as the website's.");
  const run: Run = { db, talk, email: "", safe: false, check: "see the first run", reference: "", step: "before" };
  try {
    talk.say(`\nProject: ${host}. Billing: ${process.env.BILLING_MODE}.`);
    talk.say("Follow \"Someone asks by email to delete an account\" in docs/launch/SUPPORT_DRILL.md first.");
    const start = await answer(talk, "\nType new for a new request, or the reference of one that didn't finish: ");
    if (start !== "new") return await resume(run, start);
    const safe = await answer(talk, "Has it been agreed that writing to the address on the account is safe? Type yes or no: ");
    if (safe !== "yes" && safe !== "no") return stop(talk, "Find out first. Someone else may read that inbox.");
    run.safe = safe === "yes";
    if (!run.safe) talk.say("Then don't write to it. This needs another check that Ben has approved.");
    run.email = await answer(talk, "Address on the account: ");
    if (!/^[^\s@]+@[^\s@]+$/.test(run.email)) return stop(talk, "That isn't an email address.");
    const found = await find(db, run.email);
    if (found.accounts.length > 1 || (!found.accounts.length && found.sign_ins.length > 1)) return stop(talk, "More than one record has this address. Tell Ben.");
    if (found.accounts.length) return await deleteAccount(run, found);
    if (found.sign_ins.length) return await deleteSignIn(run, found);
    if (total(found.forms)) {
      talk.say("\nThere is no account or sign-in at this address, only records from the website's forms.");
      return await verified(run) ? await forms(run) : stop(talk, "The answers didn't match.");
    }
    talk.say("\nNothing was found with this address in this project. That doesn't show that an earlier deletion finished.");
    talk.say("To check an earlier deletion, run this again with its reference. Otherwise follow \"If nothing is found\" in the support drill.");
    return "stopped";
  } catch {
    if (run.step === "started") return await unknown(run);
    if (run.step === "finished") {
      talk.say(`\nThe deletion with reference ${run.reference} is finished, but the forms aren't checked. Run this again with the reference.`);
      return "unfinished";
    }
    talk.say("\nStopped. This run deleted nothing. You closed it, or we couldn't reach the database or read its answer.");
    return "stopped";
  }
}
