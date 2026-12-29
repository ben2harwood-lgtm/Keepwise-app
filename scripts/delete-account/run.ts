/** The steps behind scripts/delete-account.mjs. The deletion itself is the website's own (lib/account-erasure.ts). */
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deletionState, receiptHash, refusal, terminalProofs, type TerminalProof } from "../../lib/account-erasure";
import { appleStanding, appleWaiting } from "../../lib/billing/apple/standing";
import { getDb } from "../../lib/db";
import { forgetSuppressions, suppressionEntry, usesResend } from "../../lib/suppressions";

/** `ask` fails when the person closes the terminal. `secret` never shows what is typed. */
export interface Talk { say(line: string): void; ask(question: string): Promise<string>; secret(question: string): Promise<string> }
export type Outcome = "deleted" | "prepared" | "withdrawn" | "held" | "stopped" | "unfinished";

type SignIn = { id: string; created_at: string; last_sign_in_at: string | null; address_changed_at: string | null; same_address: boolean; joined: boolean; erasing: boolean };
type FormRecord = { source: string; id: string; at: string };
type Found = { accounts: { id: string; auth_subject: string | null; created_at: string }[]; sign_ins: SignIn[]; records: FormRecord[] };
/** Exactly who goes: an account with its sign-in, a sign-in alone, or nobody. `since` is the day that began. */
type Target = { account: string | null; subject: string | null; since: string | null };
/** What Ben approves, stored before he does. `removed` is what the database really deleted. */
type Approval = Target & { records: (FormRecord & { keep: boolean; theirs?: false })[]; expires_at: string; used_at: string | null;
  removed: { account: boolean; sign_in: boolean; enquiries: number; plus_interest: number; quiz_responses: number } | null };
/** `started` decides what may be said if this stops: nothing changed, or unknown until the finished job is read back. */
type Run = { db: SupabaseClient; talk: Talk; email: string; reference: string; started: boolean };

const day = (at: string | null | undefined) => at && Number.isFinite(Date.parse(at))
  ? new Date(at).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "Europe/London" }) : "never";
const read = <T,>(result: { data: T | null; error: unknown }): T => {
  if (result.error || result.data === null) throw new Error("unreadable");
  return result.data;
};
const answer = async (talk: Talk, question: string) => (await talk.ask(question)).trim().toLowerCase();
const yes = async (talk: Talk, question: string) => await answer(talk, question) === "yes";
const stop = (talk: Talk, why: string): Outcome => { talk.say(`\nStopped. Nothing was deleted. ${why}`); return "stopped"; };
const ukTime = (at: string | number) => new Date(at).toLocaleString("sv-SE", { timeZone: "Europe/London" }).slice(0, 16);
/**
 * The first moment the typed time can mean, and the first one after it (never .999: the database counts finer than that), or undefined. UK time, unless an offset follows. Seconds left out, or an
 * hour that comes twice, make it wider, so nothing in between is decided by a guess (Astra roll-44 Q04 J01-4).
 */
export function arrivedAt(typed: string): { from: number; to: number } | undefined {
  const [, day, minute, second, offset] = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)(?::(\d\d))?(?: ?(z|[+-]\d\d:?\d\d))?$/i.exec(typed) ?? [];
  const at = Date.parse(`${day}T${minute}:${second ?? "00"}Z`);
  // Date.parse turns 30 February into March.
  if (!Number.isFinite(at) || !new Date(at).toISOString().startsWith(`${day}T${minute}`)) return undefined;
  const [, sign, hours, minutes] = /^([+-])(\d\d):?(\d\d)$/.exec(offset ?? "") ?? [];
  if (Number(hours ?? 0) > 14 || Number(minutes ?? 0) > 59) return undefined;
  const can = offset ? [at - (sign === "-" ? -1 : 1) * (Number(hours ?? 0) * 60 + Number(minutes ?? 0)) * 60_000]
    : [at - 3_600_000, at].filter((one) => ukTime(one) === `${day} ${minute}`);
  return can.length ? { from: can[0], to: can.at(-1)! + (second ? 1_000 : 60_000) } : undefined;
}
const counted = (n: number) => `${n} form record${n === 1 ? "" : "s"}`;
const line = (r: FormRecord) => `${r.source}, ${ukTime(r.at)}, ${r.id}`;
const began = (since: string | null) => since ? day(since) : "none";
/** The database compares the address exactly, ignoring only capitals and outer spaces, and it never goes in a web address. */
const find = async (db: SupabaseClient, address: string) => read(await db.rpc("kwe_find_person", { address })) as Found;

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
  for (const name of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "BILLING_MODE", "APP_URL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRICE_SYSTEM", "RESEND_API_KEY", "RESEND_SUPPRESSIONS_KEY", "NOTICES_SENDER"])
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
    talk.say("The next one finds this address on Resend's list of addresses it won't send to. Without it you check that list by hand after the deletion.");
    await set("RESEND_SUPPRESSIONS_KEY", hidden, " (won't show)");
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
  subscription_live: "A membership is still running. Don't end it, and don't ask them to sign in. Both send an email to the account's inbox. Tell Ben, and agree with the account holder what is safe.",
  cancellation_pending: "A cancellation or refund for this account isn't finished yet. Finishing it can send an email to the account's inbox. Tell Ben, and agree with the account holder what is safe.",
  address_changed: "The address has changed since the approval. Tell Ben.",
  account_changed: "The account isn't the one Ben approved, or it has gone. Tell Ben.",
  sign_in_gone: "The sign-in Ben approved has gone. Tell Ben.",
  account_exists: "They have finished joining since the approval. Tell Ben.",
  replacement_found: "Another account or sign-in has this address now. It may be someone else's, and so may the form records. Tell Ben.",
  record_changed: "A form record on the approved list has gone, has another address or was sent again. Tell Ben.",
  request_unknown: "No approval matches this case, address and code. It may have been withdrawn, replaced or cleared. Check all three.",
  request_used: "This approval has been used. To check that deletion, run this again with its reference.",
  request_expired: "This approval ran out after 14 days. Tell Ben. Prepare the case again if he still approves it.",
};
/** Shown first and last, whatever happens between. Every inbox counts as one that someone else may read. */
const CONTACT = "Never write to the account's inbox, and tell nobody whether there is an account. Use only the safe way that Ben wrote down.";

const ADDRESS = /^[^\s@]+@[^\s@]+$/;
/** How long prepare holds the account: as long as Ben's approval can be used. */
const APPROVAL_DAYS = 14;
const ukDate = (at: number) => ukTime(at).slice(0, 10);
const CASE = /^(?=.*\d)[a-z0-9-]{3,40}$/;
/** No letters or numbers that look alike. */
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
const newCode = () => Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join("").replace(/^.{5}/, "$&-");
/** One hash of all three, so a code for one case and address is unknown for any other. */
export const requestProof = (number: string, email: string, code: string) =>
  createHash("sha256").update(["delete-request", number, email, code.replace(/[^a-z0-9]/g, "")].join("\n")).digest("hex");

async function caseNumber(talk: Talk): Promise<string | null> {
  const number = await answer(talk, "The case number in the private record: ");
  if (CASE.test(number)) return number;
  stop(talk, "A case number has letters, numbers or dashes, and at least one number."); return null;
}
async function caseAndAddress(run: Run): Promise<string | null> {
  const number = await caseNumber(run.talk);
  if (!number) return null;
  run.email = await answer(run.talk, "Address on the account: ");
  if (!ADDRESS.test(run.email)) { stop(run.talk, "That isn't an email address."); return null; }
  return number;
}

/** Who this is, or why it can't be decided here. */
function identify({ accounts, sign_ins }: Found, arrived: { from: number }): Target | string {
  if (accounts.length > 1 || (!accounts.length && sign_ins.length > 1)) return "More than one record has this address. Tell Ben.";
  const [account] = accounts; const subject = account ? account.auth_subject : sign_ins[0]?.id ?? null;
  if (account && !subject) return "This account has no sign-in record attached, so this script can't delete it safely. Tell Ben.";
  if (account && sign_ins.some((s) => s.id === subject && !s.same_address)) return "The sign-in record has a different address from the account. Tell Ben.";
  if (sign_ins.some((s) => s.id !== subject)) return "This address has a newer sign-in record that doesn't belong to the account. Tell Ben.";
  if (!account && sign_ins[0]?.joined) return "This sign-in belongs to an account with a different address. Tell Ben.";
  if ([...accounts, ...sign_ins].some((one) => Date.parse(one.created_at) > arrived.from)) return "The account or sign-in is newer than the request, so it may be someone else's. Tell Ben.";
  // An older account can take this address after the request. Then it was never the one they asked about (Astra roll-44 Q04 J01-1).
  if (sign_ins.some((s) => s.address_changed_at && Date.parse(s.address_changed_at) >= arrived.from)) return "The sign-in's address was being changed when the request arrived or after it, so the account may be someone else's. Tell Ben.";
  return { account: account?.id ?? null, subject, since: (account ?? sign_ins[0])?.created_at ?? null };
}

/** What they pay Apple, which only they can stop. It never holds the deletion: asking for that is their right (roll-113 H05 J01-4). */
async function apple({ db, talk }: Pick<Run, "db" | "talk">, account: string): Promise<void> {
  try {
    const [bought, waiting] = await Promise.all([appleStanding(db, account), appleWaiting(db, account)]);
    const charging = !!bought && ["active", "grace", "retry"].includes(bought.status);
    const until = bought?.until ? `, paid until ${day(bought.until)}` : "";
    talk.say(`  Apple           ${!bought ? "none" : !charging ? `ended${until}` : bought.status === "active" ? `running${until}. ${bought.autoRenew ? "It renews automatically" : "It won't renew"}`
      : `Apple couldn't take the last payment and may try again${until}`}`);
    if (waiting) talk.say(`  Apple purchase  started and not finished, held until ${ukTime(waiting)}. Someone may still have to approve it`);
    if (charging) talk.say("  Deleting the account doesn't stop Apple charging them, and they lose access. Before you delete it, tell them in the safe way to cancel with Apple as well: https://apps.apple.com/account/subscriptions");
    if (waiting) talk.say("  If that purchase goes through after the deletion, Apple charges them and nothing opens. Before you delete it, tell them in the safe way. They can have it declined, or wait until they know.");
  } catch {
    talk.say("  Apple           couldn't be checked. Ask them in the safe way whether they pay Apple, and whether a purchase in the app is still waiting for somebody's approval. Deleting the account doesn't stop either: Apple can still charge them, and nothing opens. They can have it declined, or wait until they know");
  }
}

/** Shows what the account has paid for and what they'd lose. Returns why it can't be deleted yet, if it can't. */
async function membership({ db, talk }: Run, account: string): Promise<string | null> {
  const memberships = read(await db.from("billing_subscriptions").select("status,ended_at").eq("user_id", account)) as { status: string; ended_at: string | null }[];
  const orders = await ordersOf(db, account);
  const grants = read(await db.from("kw_founding_grants").select("ends_at,revoked_at").eq("recipient_id", account)) as { ends_at: string | null; revoked_at: string | null }[];
  const { due, pending } = await deletionState(db, account);
  const running = memberships.filter((m) => !m.ended_at && !["canceled", "incomplete_expired"].includes(m.status));
  const paid = orders.filter((o) => o.paid_at && !o.refunded);
  const free = grants.find((g) => !g.revoked_at && g.ends_at && Date.parse(g.ends_at) > Date.now());
  talk.say(`  Membership      ${running.length ? `running (${running.map((m) => m.status).join(", ")})` : memberships.length ? "ended" : "none"}`);
  talk.say(`  Paid orders     ${paid.length}${paid.some((o) => o.tier === "gift") ? ", including a gift. A code they never used or passed on may be lost" : ""}`);
  await apple({ db, talk }, account);
  if (free) talk.say(`  Free year       until ${day(free.ends_at)}. They lose the rest of it`);
  if (due) talk.say(`  Deletion        already set for ${day(due)}. That isn't the day they asked. Count the month from the day they asked`);
  return running.length ? REFUSED.subscription_live : pending ? REFUSED.cancellation_pending : uncheckable(orders) ? UNCHECKABLE : null;
}

/**
 * Keeps the clean-up away from an account while its case is open (kwe_safety_holds, H05 J01-1). It never says whether there is one,
 * because nobody may have been checked yet.
 */
async function hold({ db, talk }: Run): Promise<Outcome> {
  const number = await caseNumber(talk);
  if (!number) return "stopped";
  const address = await answer(talk, "Address on the account, or press Enter if this case has a hold and only the day changes: ");
  if (address && !ADDRESS.test(address)) return stop(talk, "That isn't an email address.");
  const review_on = await answer(talk, "The day to look at it again, a month away at most, such as 2026-12-31: ");
  const { error } = await db.rpc("kwe_hold_account", { address, case_number: number, review_on: /^\d{4}-\d\d-\d\d$/.test(review_on) ? review_on : null });
  if (error && refusal(error) === "review_day") return stop(talk, "The day has to be after today and no more than 31 days away.");
  if (error) return stop(talk, "The hold couldn't be saved. Try again now, because the clean-up isn't being kept away.");
  talk.say(address ? "\nDone. If this project has an account or a sign-in with exactly this address, the clean-up leaves it alone and sends it no email about a deletion."
    : "\nDone. If this case has a hold, its day has moved.");
  talk.say(`It doesn't end by itself. From ${review_on} the timer reminds support every day, until you move the day or the case is closed. Write that day in the private record.`);
  return "held";
}

/** Looks the address up, takes a decision on each form record, and stores exactly that for Ben to approve. */
async function prepare(run: Run): Promise<Outcome> {
  const { db, talk } = run;
  if (!await yes(talk, "Has Ben written down that the account holder passed a check, with proof from outside the inbox? A reply from the inbox isn't proof. Type yes or no: ")) return stop(talk, "Tell Ben. Never guess.");
  if (!await yes(talk, "Has the account holder agreed a safe way to hear from us, and when it's safe to delete? Type yes or no: ")) return stop(talk, "Agree both first. A deletion can be noticed.");
  const number = await caseAndAddress(run);
  if (!number) return "stopped";
  const arrived = arrivedAt(await answer(talk, "When the request arrived, in UK time, with the seconds if the email shows them, such as 2026-12-05 14:05:43. If it shows another time zone, add it, such as +00:00: "));
  if (!arrived || arrived.from > Date.now()) return stop(talk, "That isn't a date and time in the past.");
  if (read(await db.rpc("kwe_withdraw_delete", { case_number: number })) as number) talk.say("\nAn earlier approval for this case was waiting. It has been withdrawn.");
  const found = await find(db, run.email);
  const target = identify(found, arrived);
  if (typeof target === "string") return stop(talk, target);
  const signIn = found.sign_ins[0];
  if (target.subject) {
    talk.say(target.account ? "\nThis address has an account:" : "\nThis address has a sign-in record and no account:");
    talk.say(`  ${target.account ? "Joined     " : "First asked"}     ${day(target.since)}`);
    talk.say(`  Last signed in  ${signIn ? day(signIn.last_sign_in_at) : "the sign-in record is already gone"}`);
    if (signIn?.erasing) talk.say("  They deleted their account, but it stopped before the sign-in was removed. This finishes it.");
    const held = target.account && await membership(run, target.account);
    if (held) return stop(talk, held);
    // We hold no history of addresses, so nothing here can show whose this account was on that day, or which address it had.
    // Only the proof can (roll-80 Q08 J01-1).
    if (!await yes(talk, `Does the proof Ben wrote down show that this exact ${target.account ? "account" : "sign-in"}, which began on ${day(target.since)}, already belonged to the person asking and had this address when the request arrived? Type yes only if you're sure of both. Type yes or no: `))
      return stop(talk, "It may be someone else's. Tell Ben.");
  } else talk.say("\nNo account or sign-in in this project has exactly this address today.");

  talk.say(`\nThis address has ${counted(found.records.length)} from the website.`);
  const records: Approval["records"] = [];
  for (const record of found.records) {
    talk.say(`\n  ${line(record)}`);
    const at = Date.parse(record.at); const later = at >= arrived.to;
    if (later) talk.say("  It arrived after the request, so it isn't part of it and stays.");
    else {
      if (at >= arrived.from) talk.say("  It arrived so close to the request that it may have come after it. Compare it with the exact time on the email. Keep it if you can't tell.");
      if (!await yes(talk, "Does the proof show that the person asking sent this one? Their address on it isn't proof, because someone else can use or type it. Type yes or no: ")) {
        talk.say("  It stays. Tell Ben, and don't tell the person asking about it.");
        records.push({ ...record, keep: true, theirs: false }); continue;
      }
    }
    const said = later ? "keep" : await answer(talk, "Look at it in Supabase, and change nothing there. Keep it only for a reason, such as a complaint or a legal claim, and write that down. Type delete or keep: ");
    if (said !== "delete" && said !== "keep") return stop(talk, "Each form record needs a decision.");
    records.push({ ...record, keep: said === "keep" });
  }
  if (!target.subject && records.every((r) => r.keep)) return stop(talk, "There is nothing here to delete. This looked only for an account, a sign-in and form records with this exact address. It doesn't show that an earlier deletion finished. Run this again with its reference to check that.");

  // The clean-up must not get there first, or write to them. Nothing is stored for Ben to approve unless this is.
  if (target.subject && (await db.rpc("kwe_hold_account", { address: run.email, case_number: number, review_on: ukDate(Date.now() + APPROVAL_DAYS * 86_400_000) })).error)
    return stop(talk, "The clean-up couldn't be kept away from this account, so there is nothing for Ben to approve. Try again.");
  const code = newCode();
  if ((await db.from("kwe_delete_requests").insert({ proof: requestProof(number, run.email, code), case_number: number, arrived_at: new Date(Math.max(arrived.from, Math.min(arrived.to, Date.now() - 1000))).toISOString(), ...target, records })).error)
    return stop(talk, "The list couldn't be saved, so there is nothing for Ben to approve. Try again.");
  talk.say("\nNothing is approved yet. Ben checks this and writes it in his own approval, with the address:");
  talk.say(`  Code            ${code.toUpperCase()}`);
  talk.say(`  Case            ${number}, which arrived ${ukTime(arrived.from)}`);
  talk.say(`  ${target.account ? "Account" : "Sign-in"} began   ${began(target.since)}`);
  listed(talk, records);
  if (target.account) talk.say("  Payment records stay, without the address. Stripe's references in them can still lead back to the person.");
  talk.say(`It works once, for this case and address, until ${day(new Date(Date.now() + APPROVAL_DAYS * 86_400_000).toISOString())}. To cancel it, run this again and type withdraw.`);
  if (target.subject) talk.say("Until then the clean-up leaves this account alone. After that day the timer reminds support, and it still leaves it alone until you move the day or the case is closed.");
  return "prepared";
}
function listed(talk: Talk, records: Approval["records"]) {
  for (const keep of [false, true]) {
    const some = records.filter((r) => r.keep === keep);
    talk.say(`  ${keep ? "Keep  " : "Delete"}          ${counted(some.length)}`);
    for (const record of some) talk.say(`    ${line(record)}${record.theirs === false ? " (not shown to be theirs)" : ""}`);
  }
}

/** When Ben changes his mind, or the case is closed. */
async function withdraw({ db, talk }: Run): Promise<Outcome> {
  const number = await caseNumber(talk);
  if (!number) return "stopped";
  talk.say(read(await db.rpc("kwe_withdraw_delete", { case_number: number })) ? "\nWithdrawn. The approval for this case can't be used now." : "\nNo approval was waiting for this case. It may already have been used. Check the private record.");
  if (await yes(talk, "Is the case closed? Then the clean-up may delete this account when it's due, and email its address. Type yes only if that's safe. Type yes or no: ")) {
    if ((await db.rpc("kwe_release_hold", { case_number: number })).error) { talk.say("\nThe hold on the clean-up is still there. Run this again to end it."); return "unfinished"; }
    talk.say("\nAny hold for this case has ended.");
  } else talk.say("\nAny hold for this case stays. The timer reminds support on its day.");
  return "withdrawn";
}

/** Twenty random characters, then five that check the address. They catch a mistyped address and can't be turned back into one. */
export function makeReference(email: string, random = randomBytes(10).toString("hex")): string {
  return (random + createHmac("sha256", random).update(email).digest("hex").slice(0, 5)).match(/.{5}/g)!.join("-");
}

/** Deletes what was approved. Everything comes from the stored approval, and Ben's note has to agree with it. */
async function remove(run: Run): Promise<Outcome> {
  const { db, talk } = run;
  if (!await yes(talk, "Has Ben approved this in writing, with the code in his note? Type yes or no: ")) return stop(talk, "Tell Ben. Never guess.");
  const number = await caseAndAddress(run);
  if (!number) return "stopped";
  const proof = requestProof(number, run.email, await answer(talk, "The code in Ben's note: "));
  const approval = await approvalBy(db, "proof", proof);
  if (!approval) return stop(talk, REFUSED.request_unknown);
  if (approval.used_at) return stop(talk, REFUSED.request_used);
  if (Date.parse(approval.expires_at) <= Date.now()) return stop(talk, REFUSED.request_expired);
  const { account, since, records } = approval;
  talk.say("\nType the next three from Ben's note, not from memory.");
  const noted = [await answer(talk, "How many form records to delete: "), await answer(talk, "How many form records to keep: "),
    await answer(talk, "The day the account or sign-in began, such as 5 December 2026, or none: ")];
  const kept = records.filter((r) => r.keep).length;
  if (noted.join() !== [records.length - kept, kept, began(since).toLowerCase()].join()) return stop(talk, "Ben's note doesn't match what was stored with this code. Tell Ben.");
  talk.say(`\nThis will delete ${account ? "the account, its sign-in, email choices and household sharing details" : since ? "the sign-in record. There is no account" : "form records only. No account or sign-in had this address"}.`);
  listed(talk, records);
  const held = account && await membership(run, account);
  if (held) return stop(talk, held);

  // Only looked up here. Taken off before the deletion, our emails could reach an inbox someone else reads while the account is
  // still there. For form records alone it stays, because they don't show that the entry is about this person (roll-80 Q08
  // J01-2). Only Resend's id for the entry is kept (lib/suppressions.ts).
  let entry: string | null = null;
  if (since && usesResend()) {
    try { entry = await suppressionEntry(run.email); }
    catch { return stop(talk, "Resend couldn't say whether this address is on its list. Check that the key has full access, and try again."); }
    if (entry && !await yes(talk, "This address is on Resend's list, so our emails don't reach it. Does Ben's note say it's safe to take it off once the account has gone? Type yes or no: ")) {
      entry = null; talk.say("  It stays on that list. Write that down and tell Ben.");
    }
  }

  if (!await yes(talk, "Is now a time the account holder agreed is safe to delete it? Type yes or no: ")) return stop(talk, "Agree a time first. A deletion can be noticed.");
  run.reference = makeReference(run.email);
  talk.say(`\nWrite this reference in the private record now: ${run.reference}`);
  talk.say("If the answer is lost, only the reference can show whether it finished.");
  talk.say("Deleting can't be undone.");
  if (await answer(talk, "To delete it for good, type the address again: ") !== run.email) return stop(talk, "The answers didn't match.");
  let terminal_proofs: TerminalProof[] = [];
  if (account) {
    if (uncheckable(await ordersOf(db, account))) return stop(talk, UNCHECKABLE); // time has passed since it was first checked
    try { terminal_proofs = await terminalProofs(db, account); } catch { return stop(talk, REFUSED.payment_in_progress); }
  }
  run.started = true;
  const { error } = await db.rpc("kwe_delete_checked", { proof, address: run.email, receipt_hash: receiptHash(run.reference), terminal_proofs, suppression: entry });
  const refused = error && REFUSED[refusal(error)];
  if (refused) return stop(talk, refused);
  // Stored with the deletion, so the clean-up removes it if this doesn't.
  if (entry && !error) talk.say(await forgetSuppressions(db, [entry]).catch(() => 1) ? "\nThe address is still on Resend's list. The clean-up tries again within six hours." : "\nThe address was on Resend's list and has been removed.");
  return finish(run);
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
  const approval = await approvalBy(db, "reference", receiptHash(reference));
  if (!approval?.removed) return unknown(run);
  const { removed } = approval;
  const now = await find(db, run.email);
  // The same form sent again keeps its id and takes a new date, so it isn't the record Ben decided about (Astra roll-44 Q04 J01-5).
  const same = (r: FormRecord, k: FormRecord) => k.source === r.source && k.id === r.id;
  const kept = now.records.filter((r) => approval.records.some((k) => same(r, k) && k.at === r.at)).length;
  const again = now.records.filter((r) => approval.records.some((k) => same(r, k) && k.at !== r.at)).length;
  const more = now.records.length - kept - again; const someone = now.accounts.length + now.sign_ins.length > 0;
  talk.say(`\nDeleted. The deletion with reference ${reference} is finished.`);
  talk.say("\nFor the private record:");
  talk.say(`  Reference  ${reference}`);
  talk.say(`  Removed    ${[removed.account && "the account", removed.sign_in && "the sign-in",
    counted(removed.enquiries + removed.plus_interest + removed.quiz_responses)].filter(Boolean).join(", ")}`);
  talk.say(`  Kept       ${counted(kept)}`);
  talk.say(`  Date       ${day(new Date().toISOString())}`);
  if (more || again || someone) {
    talk.say(`\nFound since the approval: ${[someone && "an account or a sign-in", more && counted(more), again && `${counted(again)} on the keep list, sent again since`].filter(Boolean).join(", ")}. Ben hasn't approved deleting that, and it may be someone else's.`);
    talk.say("It hasn't been touched. Don't tell them that everything is gone. Tell Ben.");
    return "unfinished";
  }
  if ((removed.account || removed.sign_in) && !usesResend()) {
    talk.say("\nNo Resend key was given, so its list is left to you. Open Suppressions in Resend and search for this address. If it's there, remove it only if Ben's note says that's safe.");
  }
  talk.say("\nDon't tell them yet. First work through \"Before you tell them\" in the support drill.");
  return "deleted";
}
const jobsOf = async (db: SupabaseClient, reference: string) =>
  read(await db.from("kwe_erasure_jobs").select("subject").eq("reference", receiptHash(reference))) as { subject: string | null }[];
const approvalBy = async (db: SupabaseClient, column: "proof" | "reference", hash: string) =>
  (read(await db.from("kwe_delete_requests").select("account,subject,since,records,expires_at,used_at,removed").eq(column, hash)) as Approval[])[0] ?? null;
function unknown({ talk, reference }: Run): Outcome {
  talk.say("\nNOT CONFIRMED. We couldn't tell whether anything was deleted. Don't tell them it's done.");
  talk.say(`Wait a minute, run this again and type the reference: ${reference}. If it happens twice, tell Ben.`);
  return "unfinished";
}

async function resume(run: Run, typed: string): Promise<Outcome> {
  const { db, talk } = run;
  if (!/^[a-f0-9]{5}(-[a-f0-9]{5}){4}$/.test(typed)) return stop(talk, "Type hold, prepare, delete, withdraw, or a reference such as 1a2b3-4c5d6-7e8f9-0a1b2-c3d4e.");
  run.email = await answer(talk, "Type the address it was for: ");
  if (makeReference(run.email, typed.replace(/-/g, "").slice(0, 20)) !== typed) {
    talk.say("\nStopped. This run changed nothing. The address and the reference don't belong together. Check both and try again.");
    return "stopped";
  }
  if (!(await jobsOf(db, typed)).length) {
    const now = await find(db, run.email);
    talk.say("\nStopped. Nothing was found with this reference in this project. That doesn't show that anything was deleted.");
    // kws_clear_short_records removes a finished deletion, and its reference with it, after 24 hours.
    talk.say(`At this address now: ${now.accounts.length + now.sign_ins.length ? "an account or a sign-in" : "no account or sign-in"}, and ${counted(now.records.length)}.`);
    talk.say("If you wrote the reference down a day or more ago and nothing is there, it may have finished and been cleared. Tell Ben, who decides what to tell them.");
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
  const run: Run = { db, talk, email: "", reference: "", started: false };
  try {
    talk.say(`\nProject: ${host}. Billing: ${process.env.BILLING_MODE}.`);
    talk.say("Follow \"Someone asks by email to delete an account\" in docs/launch/SUPPORT_DRILL.md first.");
    talk.say(CONTACT);
    talk.say("\n  hold      keep the clean-up away from an account while its case is open, or move the day to look again");
    talk.say("  prepare   look the address up and make the list for Ben to approve");
    talk.say("  delete    delete exactly what Ben approved in writing");
    talk.say("  withdraw  cancel an approval, or close a case");
    const what = await answer(talk, "Type one of these, or the reference of a deletion that didn't finish: ");
    return await (what === "hold" ? hold(run) : what === "prepare" ? prepare(run) : what === "delete" ? remove(run) : what === "withdraw" ? withdraw(run) : resume(run, what));
  } catch {
    if (run.started) return unknown(run);
    talk.say("\nStopped. This run deleted nothing. You closed it, or we couldn't reach the database or read its answer.");
    return "stopped";
  } finally { talk.say(`\n${CONTACT}`); }
}
