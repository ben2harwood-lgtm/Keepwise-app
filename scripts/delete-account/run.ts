/** The steps behind scripts/delete-account.mjs. The deletion itself is the website's own (lib/account-erasure.ts). */
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deletionState, receiptHash, refusal, terminalProofs, type TerminalProof } from "../../lib/account-erasure";
import { getDb } from "../../lib/db";

/** `ask` fails when the person closes the terminal. `secret` never shows what is typed. */
export interface Talk { say(line: string): void; ask(question: string): Promise<string>; secret(question: string): Promise<string> }
export type Outcome = "deleted" | "stopped" | "unfinished" | "issued";

type Found = {
  seen: string;
  accounts: { id: string; auth_subject: string | null; created_at: string }[];
  sign_ins: { id: string; created_at: string; last_sign_in_at: string | null; same_address: boolean; joined: boolean; erasing: boolean }[];
  forms: { enquiries: number; plus_interest: number; quiz_responses: number };
};
type Forms = "deleted" | "kept" | "none";
/** A reply came from the inbox itself. Anything else, or a request we can't read, counts as an inbox we must never write to. */
type Request = { kind: "reply" | "approval"; scope: "all" | "forms"; expires_at: string; used_at: string | null; forms: Forms | null };
/** `started` decides what may be said if this stops: nothing changed, or unknown until the finished job is read back. */
type Run = { db: SupabaseClient; talk: Talk; email: string; proof: string; safe: boolean; scope: "all" | "forms"; reference: string; started: boolean };

const day = (at: string | null | undefined) => at && Number.isFinite(Date.parse(at))
  ? new Date(at).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "Europe/London" }) : "never";
const read = <T,>(result: { data: T | null; error: unknown }): T => {
  if (result.error || result.data === null) throw new Error("unreadable");
  return result.data;
};
const answer = async (talk: Talk, question: string) => (await talk.ask(question)).trim().toLowerCase();
const yes = async (talk: Talk, question: string) => await answer(talk, question) === "yes";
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
  account_changed: "The account changed while you were answering. Someone else may have just deleted it. Tell Ben.",
  sign_in_gone: "This sign-in went while you were answering. Start again to see what is there.",
  account_exists: "They finished joining while you were answering. Start again.",
  replacement_found: "Another account or sign-in has this address now. It may be someone else's, and so may the form records. Tell Ben.",
  request_unknown: "This code isn't for this case and address. Check all three.",
  request_used: "This code has been used. A new request needs its own code.",
  request_expired: "This code is more than 14 days old. Send a new one, or ask Ben to approve it again.",
  request_scope: "This code is only for what was sent through our forms.",
};
/** Ending a membership or signing in sends an email to the account's address, so an unsafe inbox needs another way. */
const UNSAFE: Record<string, string> = {
  subscription_live: "A membership is still running. Don't end it yet, and don't ask them to sign in. Both send an email to this inbox. Tell Ben, and agree with the account holder what is safe.",
  cancellation_pending: "A cancellation or refund for this account isn't finished yet. Finishing it can send an email to this inbox. Tell Ben, and agree with the account holder what is safe.",
};
const why = (run: Run, code: string): string | undefined => (run.safe ? undefined : UNSAFE[code]) ?? REFUSED[code];
const NEVER = "Never write to this inbox. Use only the way Ben approved.";

const ADDRESS = /^[^\s@]+@[^\s@]+$/;
const CASE = /^(?=.*\d)[a-z0-9-]{3,40}$/;
/** No letters or numbers that look alike. */
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
const newCode = () => Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join("").replace(/^.{5}/, "$&-");
/** One hash of all three, so a code sent for one case and address is unknown for any other. */
export const requestProof = (number: string, email: string, code: string) =>
  createHash("sha256").update(["delete-request", number, email, code.replace(/[^a-z0-9]/g, "")].join("\n")).digest("hex");

async function caseAndAddress(run: Run): Promise<string | null> {
  const number = await answer(run.talk, "The case number in the private record: ");
  if (!CASE.test(number)) { stop(run.talk, "A case number has letters, numbers or dashes, and at least one number."); return null; }
  run.email = await answer(run.talk, "Address on the account: ");
  if (!ADDRESS.test(run.email)) { stop(run.talk, "That isn't an email address."); return null; }
  return number;
}

/** Issues a code for our email, or records Ben's approval of another check. It never looks the address up. */
async function issue(run: Run, kind: Request["kind"]): Promise<Outcome> {
  const { db, talk } = run;
  const number = await caseAndAddress(run);
  if (!number) return "stopped";
  if (kind === "reply") {
    const other = "This inbox can't confirm it. " + NEVER + " Follow \"Another check\" in the support drill.";
    if (!await yes(talk, "Did the request come from this same address? Type yes or no: ")) return stop(talk, other);
    if (await answer(talk, "Does anything suggest that someone else reads or controls this inbox? Type yes if you aren't sure: ") !== "no") return stop(talk, other);
  } else {
    if (!await yes(talk, "Has Ben approved this case in writing, with proof that didn't come through this inbox? Type yes or no: ")) return stop(talk, "Tell Ben. Never guess.");
    if (!await yes(talk, "Has the account holder agreed a safe way to hear from us, and when it's safe to delete? Type yes or no: ")) return stop(talk, "Agree both first. A deletion can be noticed.");
  }
  const scope = await answer(talk, "What did they ask us to delete? Type all, or forms for only what was sent through our forms: ");
  if (scope !== "all" && scope !== "forms") return stop(talk, "Type all or forms.");
  const code = newCode();
  if ((await db.from("kwe_delete_requests").insert({ proof: requestProof(number, run.email, code), kind, scope })).error)
    return stop(talk, "The code couldn't be saved, so don't use one. Try again.");
  talk.say(`\nCode: ${code.toUpperCase()}`);
  talk.say(`It works once, for this case and address only, until ${day(new Date(Date.now() + 14 * 86_400_000).toISOString())}.`);
  talk.say(kind === "reply" ? "Put it in the new email to this address. Don't write it anywhere else." : `Write it beside Ben's approval, with the date it runs out. ${NEVER}`);
  return "issued";
}

/** Twenty random characters, then five that check the address. They catch a mistyped address and can't be turned back into one. */
export function makeReference(email: string, random = randomBytes(10).toString("hex")): string {
  return (random + createHmac("sha256", random).update(email).digest("hex").slice(0, 5)).match(/.{5}/g)!.join("-");
}

/** The operator looks at the form records and decides before anything is deleted. */
async function decideForms(run: Run, found: Found): Promise<Forms | null> {
  const { talk } = run; const { enquiries, plus_interest, quiz_responses } = found.forms;
  if (!total(found.forms)) { talk.say("\nThere are no records from the website's forms under this address."); return "none"; }
  talk.say(`\nFrom the website's forms: enquiries ${enquiries}, plus_interest ${plus_interest}, quiz_responses ${quiz_responses}.`);
  talk.say("Look at them in Supabase now. Keep one only if there's a reason, such as a complaint or a legal claim, and write the reason down.");
  talk.say("To keep only some, delete the others in Supabase first.");
  const said = await answer(talk, "Type delete to delete them all, or keep to keep what is there. Anything else stops: ");
  return said === "delete" ? "deleted" : said === "keep" ? "kept" : null;
}

type Target = { account: string | null; subject: string | null };
/** The last answers, then the one step that deletes. The database checks the request, the address and the identity again as it does it. */
async function remove(run: Run, target: Target, found: Found, proofs: () => Promise<TerminalProof[]>): Promise<Outcome> {
  const { db, talk } = run;
  const forms = await decideForms(run, found);
  if (!forms) return stop(talk, "The form records need a decision first.");
  if (!await yes(talk, "Is now a time the account holder agreed is safe to delete it? Type yes or no: ")) return stop(talk, "Agree a time first. A deletion can be noticed.");
  run.reference = makeReference(run.email);
  talk.say(`\nWrite this reference in the private record now: ${run.reference}`);
  talk.say("If the answer is lost, only the reference can show whether it finished.");
  talk.say("Deleting can't be undone.");
  if (await answer(talk, "To delete it for good, type the address again: ") !== run.email) return stop(talk, "The answers didn't match.");
  let terminal_proofs: TerminalProof[];
  try { terminal_proofs = await proofs(); } catch (error) { return stop(talk, error instanceof Error && error.message === UNCHECKABLE ? UNCHECKABLE : REFUSED.payment_in_progress); }
  run.started = true;
  const { error } = await db.rpc("kwe_delete_checked", { proof: run.proof, address: run.email, ...target,
    receipt_hash: receiptHash(run.reference), forms, seen: found.seen, terminal_proofs });
  const refused = error && why(run, refusal(error));
  return refused ? stop(talk, refused) : finish(run);
}

const TRIES = 3;
/** Says it's deleted only when the finished job is read back. The answer can be lost after the work is done, so it looks again. */
async function finish(run: Run): Promise<Outcome> {
  const { db, talk, reference } = run;
  run.started = true;
  for (let attempt = 1; ; attempt++) {
    const jobs = await jobsOf(db, reference).catch(() => []);
    if (jobs.length && jobs[0].subject === null) break;
    if (attempt === TRIES) return unknown(run);
    await new Promise((next) => setTimeout(next, 500 * attempt));
  }
  const request = await requestBy(db, "reference", receiptHash(reference));
  run.safe = request?.kind === "reply";
  talk.say(`\nDeleted. The deletion with reference ${reference} is finished.`);
  const now = await find(db, run.email);
  const newer = request?.scope !== "forms" && now.accounts.length + now.sign_ins.length > 0;
  const left = total(now.forms);
  if (newer || (left && request?.forms !== "kept")) {
    talk.say(`\nThere is ${newer ? "an account or a sign-in" : `something from our forms (${left})`} at this address now. It came after that deletion, so it may be someone else's.`);
    talk.say("It hasn't been touched. Don't tell them that everything is gone. Tell Ben, and treat it as a new request.");
    if (!run.safe) talk.say(NEVER);
    return "unfinished";
  }
  talk.say("\nDon't tell them yet. First work through \"Before you tell them\" in the support drill: the inbox, other companies and backups.");
  talk.say(run.safe ? "Then write only to this address, unless you've since learned that someone else reads it." : NEVER);
  talk.say("\nFor the private record:");
  talk.say(`  Reference  ${reference}`);
  talk.say(`  Check      ${run.safe ? "our code came back from the address" : "Ben's written approval"}`);
  talk.say(`  Deleted    ${request?.scope === "forms" ? "form records only" : "any account and sign-in"}`);
  talk.say(`  Forms      ${request?.forms === "kept" ? "kept, with the reason written down" : request?.forms === "deleted" ? "deleted" : request?.forms === "none" ? "none found" : "no longer known"}`);
  talk.say(`  Date       ${day(new Date().toISOString())}`);
  return "deleted";
}
const jobsOf = async (db: SupabaseClient, reference: string) =>
  read(await db.from("kwe_erasure_jobs").select("subject").eq("reference", receiptHash(reference))) as { subject: string | null }[];
const requestBy = async (db: SupabaseClient, column: "proof" | "reference", hash: string) =>
  (read(await db.from("kwe_delete_requests").select("kind,scope,expires_at,used_at,forms").eq(column, hash)) as Request[])[0] ?? null;
function unknown({ talk, reference }: Run): Outcome {
  talk.say("\nNOT CONFIRMED. We couldn't tell whether anything was deleted. Don't tell them it's done.");
  talk.say(`Wait a minute, run this again and type the reference: ${reference}. If it happens twice, tell Ben.`);
  return "unfinished";
}

async function deleteAccount(run: Run, found: Found): Promise<Outcome> {
  const { db, talk } = run; const [account] = found.accounts;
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

  if (running.length) return stop(talk, why(run, "subscription_live")!);
  if (pending) return stop(talk, why(run, "cancellation_pending")!);
  if (uncheckable(orders)) return stop(talk, UNCHECKABLE);

  talk.say("\nThis will delete their address, sign-in, email choices and household sharing details.");
  talk.say("It keeps payment records, without their address. Stripe's references in them can still lead back to the person.");
  return remove(run, { account: account.id, subject }, found, async () => {
    if (uncheckable(await ordersOf(db, account.id))) throw new Error(UNCHECKABLE); // time has passed since it was first checked
    return terminalProofs(db, account.id);
  });
}

/** An address that asked for a code and never finished joining, or a deletion the member began that stopped halfway. */
async function deleteSignIn(run: Run, found: Found): Promise<Outcome> {
  const { talk } = run; const [signIn] = found.sign_ins;
  if (signIn.joined) return stop(talk, "This sign-in belongs to an account with a different address. Tell Ben.");
  talk.say("\nThere is no account, only a sign-in record:");
  talk.say(`  First asked     ${day(signIn.created_at)}`);
  talk.say(`  Last signed in  ${day(signIn.last_sign_in_at)}`);
  if (signIn.erasing) talk.say("  They deleted their account, but it stopped before the sign-in was removed. This finishes it.");
  return remove(run, { account: null, subject: signIn.id }, found, async () => []);
}

/** The code decides whose request this is, before anything about the address is shown. */
async function start(run: Run): Promise<Outcome> {
  const { db, talk } = run;
  const number = await caseAndAddress(run);
  if (!number) return "stopped";
  run.proof = requestProof(number, run.email, await answer(talk, "The code from their reply, or beside Ben's approval: "));
  const request = await requestBy(db, "proof", run.proof);
  if (!request) return stop(talk, REFUSED.request_unknown);
  if (request.used_at) return stop(talk, REFUSED.request_used);
  if (Date.parse(request.expires_at) <= Date.now()) return stop(talk, REFUSED.request_expired);
  run.safe = request.kind === "reply"; run.scope = request.scope;
  if (!run.safe) talk.say(NEVER);
  else if (!await yes(talk, "Did they clearly say yes, with nothing to suggest that someone else wrote it or reads the inbox? Type yes or no: "))
    return stop(talk, "Don't write to this inbox again. Tell Ben, and follow \"Another check\" in the support drill.");
  const found = await find(db, run.email);
  if (run.scope === "all") {
    if (found.accounts.length > 1 || (!found.accounts.length && found.sign_ins.length > 1)) return stop(talk, "More than one record has this address. Tell Ben.");
    if (found.accounts.length) return deleteAccount(run, found);
    if (found.sign_ins.length) return deleteSignIn(run, found);
  } else talk.say("\nThis request is only about the website's forms. An account isn't touched.");
  if (total(found.forms)) {
    if (run.scope === "all") talk.say("\nThere is no account or sign-in at this address, only records from the website's forms.");
    return remove(run, { account: null, subject: null }, found, async () => []);
  }
  talk.say("\nNothing was found with this address in this project. That doesn't show that an earlier deletion finished.");
  talk.say("To check an earlier deletion, run this again with its reference. Otherwise follow \"If nothing is found\" in the support drill.");
  if (!run.safe) talk.say(NEVER);
  return "stopped";
}

async function resume(run: Run, typed: string): Promise<Outcome> {
  const { db, talk } = run;
  if (!/^[a-f0-9]{5}(-[a-f0-9]{5}){4}$/.test(typed)) return stop(talk, "Type code, approval, new, or a reference such as 1a2b3-4c5d6-7e8f9-0a1b2-c3d4e.");
  run.email = await answer(talk, "Type the address it was for: ");
  if (makeReference(run.email, typed.replace(/-/g, "").slice(0, 20)) !== typed) {
    talk.say("\nStopped. This run changed nothing. The address and the reference don't belong together. Check both and try again.");
    return "stopped";
  }
  if (!(await jobsOf(db, typed)).length) {
    const now = await find(db, run.email);
    talk.say("\nStopped. Nothing was found with this reference in this project. That doesn't show that anything was deleted.");
    // kws_clear_short_records removes a finished deletion, and its reference with it, after 24 hours.
    talk.say(`At this address now: ${now.accounts.length + now.sign_ins.length ? "an account or a sign-in" : "no account or sign-in"}, and ${total(now.forms)} from the website's forms.`);
    talk.say("If you wrote the reference down a day or more ago and nothing is there, it may have finished and been cleared. Tell Ben, who decides what to tell them.");
    talk.say("Before you write to anyone, check in the private record whether this inbox is safe.");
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
  const run: Run = { db, talk, email: "", proof: "", safe: false, scope: "all", reference: "", started: false };
  try {
    talk.say(`\nProject: ${host}. Billing: ${process.env.BILLING_MODE}.`);
    talk.say("Follow \"Someone asks by email to delete an account\" in docs/launch/SUPPORT_DRILL.md first.");
    talk.say("\n  code      get a code for our email to the address on the account");
    talk.say("  approval  record that Ben approved another check, and get its code");
    talk.say("  new       delete, once a code has come back or Ben has approved it");
    const what = await answer(talk, "Type one of these, or the reference of a deletion that didn't finish: ");
    return await (what === "code" ? issue(run, "reply") : what === "approval" ? issue(run, "approval") : what === "new" ? start(run) : resume(run, what));
  } catch {
    if (run.started) return unknown(run);
    talk.say("\nStopped. This run deleted nothing. You closed it, or we couldn't reach the database or read its answer.");
    return "stopped";
  }
}
