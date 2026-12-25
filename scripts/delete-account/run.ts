/** The steps behind scripts/delete-account.mjs. The deletion itself is the website's own (lib/account-erasure.ts). */
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { deleteProviderUser, deletionState, eraseAccount, erasureReceipt, finishErasure, receiptHash } from "../../lib/account-erasure";
import { getDb } from "../../lib/db";

export interface Talk { say(line: string): void; ask(question: string): Promise<string> }
export type Outcome = "deleted" | "stopped" | "unfinished";

const PAGE = 1000;
const MAX_PAGES = 200;
const day = (at: string | null | undefined) => at && Number.isFinite(Date.parse(at))
  ? new Date(at).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "Europe/London" }) : "never";
const read = <T,>(result: { data: T | null; error: unknown }): T => {
  if (result.error || result.data === null) throw new Error("unreadable");
  return result.data;
};

async function signInById(db: SupabaseClient, subject: string): Promise<User | null> {
  const { data, error } = await db.auth.admin.getUserById(subject);
  if (error?.code === "user_not_found") return null;
  if (error || !data.user || data.user.id !== subject) throw new Error("unreadable");
  return data.user;
}

/** The service can't look a sign-in record up by address, so every page is read. */
async function signInsByEmail(db: SupabaseClient, email: string): Promise<User[]> {
  const found = new Map<string, User>();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: PAGE });
    if (error) throw new Error("unreadable");
    if (!data.users.length) return [...found.values()];
    for (const user of data.users) if (user.email?.toLowerCase() === email) found.set(user.id, user);
  }
  throw new Error("unreadable");
}

const accountByEmail = async (db: SupabaseClient, email: string) => {
  const rows = read(await db.from("users").select("id,email,auth_subject,created_at").eq("email", email)) as
    { id: string; email: string; auth_subject: string | null; created_at: string }[];
  if (rows.length > 1) throw new Error("unreadable");
  return rows[0] ?? null;
};
const noAccountFor = async (db: SupabaseClient, subject: string) =>
  read(await db.from("users").select("id").eq("auth_subject", subject)).length === 0;

/** The last two questions. Anything but the exact answers stops, with nothing deleted. */
async function confirmed(talk: Talk, email: string): Promise<boolean> {
  talk.say("\nHow do we know the owner is asking?");
  talk.say("  1  They answered the new email we wrote to the account's address.");
  talk.say("  2  Ben accepted another check for this request.");
  const check = (await talk.ask("Type 1 or 2. Anything else stops: ")).trim();
  if (check !== "1" && check !== "2") return false;
  talk.say("\nThis can't be undone.");
  return (await talk.ask("To delete it for good, type the address again: ")).trim().toLowerCase() === email;
}

const REFUSED: Record<string, string> = {
  payment_in_progress: "A checkout they started may still take a payment, or Stripe couldn't be asked. Check that this shell has the website's billing settings, wait a day for the checkout to close, and try again.",
  cancellation_pending: "A cancellation or refund for this account isn't finished yet. Wait for it to finish, then try again.",
  subscription_live: "A membership is still running. End it first (docs/notices/NOTICES.md, Cancellations), then try again.",
};

async function deleteAccount(db: SupabaseClient, talk: Talk, email: string, account: NonNullable<Awaited<ReturnType<typeof accountByEmail>>>): Promise<Outcome> {
  const stop = (why: string): Outcome => { talk.say(`\nStopped. Nothing was deleted. ${why}`); return "stopped"; };
  const subject = account.auth_subject;
  if (!subject) return stop("This account has no sign-in record attached, so this script can't delete it safely. Tell Ben.");
  const signIn = await signInById(db, subject);
  const memberships = read(await db.from("billing_subscriptions").select("status,ended_at").eq("user_id", account.id)) as { status: string; ended_at: string | null }[];
  const orders = read(await db.from("billing_intents").select("tier,paid_at,refunded,retired_at,session_id").eq("user_id", account.id)) as
    { tier: string; paid_at: string | null; refunded: boolean; retired_at: string | null; session_id: string | null }[];
  const grants = read(await db.from("kw_founding_grants").select("ends_at,revoked_at").eq("recipient_id", account.id)) as { ends_at: string | null; revoked_at: string | null }[];
  const { due, pending } = await deletionState(db, account.id);
  const running = memberships.filter((m) => !m.ended_at && !["canceled", "incomplete_expired"].includes(m.status));
  const paid = orders.filter((o) => o.paid_at && !o.refunded);
  const free = grants.find((g) => !g.revoked_at && g.ends_at && Date.parse(g.ends_at) > Date.now());

  talk.say("\nThis is the account:");
  talk.say(`  Address         ${account.email}`);
  talk.say(`  Joined          ${day(account.created_at)}`);
  talk.say(`  Last signed in  ${signIn ? day(signIn.last_sign_in_at) : "the sign-in record is already gone"}`);
  talk.say(`  Membership      ${running.length ? `running (${running.map((m) => m.status).join(", ")})` : memberships.length ? "ended" : "none"}`);
  talk.say(`  Paid orders     ${paid.length}${paid.some((o) => o.tier === "gift") ? ", including a gift. A code they never used or passed on may be lost" : ""}`);
  if (free) talk.say(`  Free year       until ${day(free.ends_at)}. They lose the rest of it`);
  if (due) talk.say(`  Deletion        they already asked for it on ${day(due)}`);

  if (signIn && signIn.email?.toLowerCase() !== email) return stop("The sign-in record has a different address from the account. Tell Ben.");
  if (running.length) return stop(REFUSED.subscription_live);
  if (pending) return stop(REFUSED.cancellation_pending);
  // With billing off, unfinished checkouts are set aside without asking Stripe. That is right only if none ever reached it.
  if (process.env.BILLING_MODE === "off" && orders.some((o) => !o.paid_at && !o.refunded && !o.retired_at && o.session_id))
    return stop("They have an unfinished checkout, and BILLING_MODE is off in this shell, so Stripe wouldn't be asked about it. Use the website's billing settings.");

  talk.say("\nThis will delete their address, sign-in, email choices and household sharing details.");
  talk.say("It keeps payment records, without their address.");
  if (!await confirmed(talk, email)) return stop("The answers didn't match.");

  const receipt = erasureReceipt(subject);
  // Time has passed while the questions waited.
  const now = await accountByEmail(db, email);
  if (now?.id !== account.id || now.auth_subject !== subject) return stop("The account changed while you were answering. Start again.");
  try { await eraseAccount(db, account.id, subject, receipt); }
  catch (error) {
    const why = REFUSED[error instanceof Error ? error.message : ""];
    if (why) return stop(why);
    // The answer can be lost after the work was done, so look rather than guess.
    if (!await noAccountFor(db, subject)) return stop("The database refused. Try again, and tell Ben if it happens twice.");
  }
  return finish(db, talk, subject, receipt);
}

/** Step two, also reached when an earlier run stopped halfway. */
async function finish(db: SupabaseClient, talk: Talk, subject: string, receipt: string): Promise<Outcome> {
  try {
    await finishErasure(db, receipt);
    if (!await noAccountFor(db, subject) || await signInById(db, subject)) throw new Error("still_there");
  } catch {
    talk.say("\nNOT FINISHED. Their account is deleted, but we couldn't confirm that their sign-in record is. Run this again now with the same address.");
    return "unfinished";
  }
  return done(talk, receiptHash(receipt).slice(0, 12));
}

function done(talk: Talk, reference: string): Outcome {
  talk.say("\nDeleted. The account and the sign-in record are both gone.");
  talk.say(`Reference for your private note: ${reference}`);
  talk.say("Still to do: tell them it's done. Their emails to us are in the inbox, and plans saved in their own browser stay there until they clear them.");
  return "deleted";
}

/** An address that asked for a code and never finished joining, or a deletion that stopped after the first step. */
async function deleteSignIn(db: SupabaseClient, talk: Talk, email: string, signIn: User): Promise<Outcome> {
  const stop = (why: string): Outcome => { talk.say(`\nStopped. Nothing was deleted. ${why}`); return "stopped"; };
  const jobs = read(await db.from("kwe_erasure_jobs").select("subject").eq("subject", signIn.id));
  talk.say("\nThere is no account, only a sign-in record:");
  talk.say(`  Address         ${signIn.email}`);
  talk.say(`  First asked     ${day(signIn.created_at)}`);
  talk.say(`  Last signed in  ${day(signIn.last_sign_in_at)}`);
  if (jobs.length) talk.say("  An earlier deletion of this account stopped halfway. This finishes it.");
  if (!await confirmed(talk, email)) return stop("The answers didn't match.");
  if (!await noAccountFor(db, signIn.id)) return stop("They finished joining while you were answering. Start again.");
  const receipt = erasureReceipt(signIn.id);
  if (jobs.length) {
    // As a verified sign-in does (lib/auth/complete.ts): the first try may have used another receipt.
    const rebound = await db.from("kwe_erasure_jobs").update({ receipt_hash: receiptHash(receipt) }).eq("subject", signIn.id);
    if (rebound.error) return stop("The database refused. Try again.");
    return finish(db, talk, signIn.id, receipt);
  }
  try {
    await deleteProviderUser(db, signIn.id);
    if (await signInById(db, signIn.id) || !await noAccountFor(db, signIn.id)) throw new Error("still_there");
  } catch {
    talk.say("\nNOT FINISHED. We couldn't confirm that the sign-in record is gone. Run this again now with the same address.");
    return "unfinished";
  }
  talk.say("\nThis step doesn't clear messages sent through the website's forms. Look for the address in the enquiries table.");
  return done(talk, receiptHash(receipt).slice(0, 12));
}

export async function runDeletion(talk: Talk, db: SupabaseClient | null = getDb()): Promise<Outcome> {
  const stop = (why: string): Outcome => { talk.say(`\nStopped. Nothing was deleted. ${why}`); return "stopped"; };
  if (!db || !process.env.SUPABASE_URL) return stop("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in this shell first.");
  try { erasureReceipt("settings-check"); } catch { return stop("Set ERASURE_RECEIPT_SECRET in this shell first, the same as the website's."); }
  if (!["off", "test", "live"].includes(process.env.BILLING_MODE ?? "")) return stop("Set BILLING_MODE in this shell first, the same as the website's.");
  try {
    talk.say(`Database: ${new URL(process.env.SUPABASE_URL).host}. Billing: ${process.env.BILLING_MODE}.`);
    talk.say("Follow \"Someone asks by email to delete an account\" in docs/launch/SUPPORT_DRILL.md first.");
    const email = (await talk.ask("\nAddress on the account: ")).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) return stop("That isn't an email address.");
    const account = await accountByEmail(db, email);
    if (account) return await deleteAccount(db, talk, email, account);
    const signIns = await signInsByEmail(db, email);
    if (!signIns.length) return stop("There is no account or sign-in record for this address. Don't tell the person which: send the standard answer.");
    if (signIns.length > 1) return stop("More than one sign-in record has this address. Tell Ben.");
    return await deleteSignIn(db, talk, email, signIns[0]);
  } catch {
    talk.say("\nStopped partway. We couldn't reach the database or read its answer. Run it again with the same address: it shows what is still there.");
    return "unfinished";
  }
}
