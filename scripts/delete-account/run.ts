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

type Order = { tier: string; paid_at: string | null; refunded: boolean; retired_at: string | null; session_id: string | null };
const ordersOf = async (db: SupabaseClient, account: string) =>
  read(await db.from("billing_intents").select("tier,paid_at,refunded,retired_at,session_id").eq("user_id", account)) as Order[];
/** With billing off, unfinished checkouts are set aside without asking Stripe. That is right only if none ever reached it. */
const uncheckable = (orders: Order[]) => process.env.BILLING_MODE === "off" &&
  orders.some((o) => !o.paid_at && !o.refunded && !o.retired_at && o.session_id);
const UNCHECKABLE = "They have an unfinished checkout, and BILLING_MODE is off here, so Stripe wouldn't be asked about it. Start again with the website's billing settings.";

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
  payment_in_progress: "A checkout they started may still take a payment, or Stripe couldn't be asked. Check that you gave the website's billing settings, wait a day for the checkout to close, and try again. If it still refuses, tell Ben.",
  cancellation_pending: "A cancellation or refund for this account isn't finished yet. Wait for it to finish, then try again.",
  subscription_live: "A membership is still running. Ask them to end it on their account page. If they can't sign in, tell Ben. Then try again.",
};

async function deleteAccount(db: SupabaseClient, talk: Talk, email: string, account: NonNullable<Awaited<ReturnType<typeof accountByEmail>>>): Promise<Outcome> {
  const stop = (why: string): Outcome => { talk.say(`\nStopped. Nothing was deleted. ${why}`); return "stopped"; };
  const subject = account.auth_subject;
  if (!subject) return stop("This account has no sign-in record attached, so this script can't delete it safely. Tell Ben.");
  const signIn = await signInById(db, subject);
  if (!signIn && (await signInsByEmail(db, email)).length) return stop("This address has a newer sign-in record that doesn't belong to the account. Tell Ben.");
  const memberships = read(await db.from("billing_subscriptions").select("status,ended_at").eq("user_id", account.id)) as { status: string; ended_at: string | null }[];
  const orders = await ordersOf(db, account.id);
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
  if (uncheckable(orders)) return stop(UNCHECKABLE);

  talk.say("\nThis will delete their address, sign-in, email choices and household sharing details.");
  talk.say("It keeps payment records, without their address.");
  if (!await confirmed(talk, email)) return stop("The answers didn't match.");

  const receipt = erasureReceipt(subject);
  // Time has passed while the questions waited.
  const now = await accountByEmail(db, email);
  if (now?.id !== account.id || now.auth_subject !== subject) {
    talk.say("\nStopped. This run deleted nothing, but the account changed while you were answering. Someone else may have just deleted it. Run this again to see what is there.");
    return "stopped";
  }
  if (uncheckable(await ordersOf(db, account.id))) return stop(UNCHECKABLE);
  try { await eraseAccount(db, account.id, subject, receipt); }
  catch (error) {
    const why = REFUSED[error instanceof Error ? error.message : ""];
    if (why) return stop(why);
    // The answer can be lost while the work goes on, so look, and never promise that nothing happened.
    if (!await noAccountFor(db, subject)) {
      talk.say("\nNOT CONFIRMED. We couldn't tell whether the account was deleted. Wait a minute, then run this again with the same address. If it happens twice, tell Ben.");
      return "unfinished";
    }
  }
  return finish(db, talk, email, subject, () => finishErasure(db, receipt));
}

const TRIES = 3;
/** Step two: the sign-in record. Safe to repeat, so a lost answer is tried again here before a person has to. */
async function finish(db: SupabaseClient, talk: Talk, email: string, subject: string, remove: () => Promise<void>): Promise<Outcome> {
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    try {
      await remove();
      // Looked up by address too: asking for a code again meanwhile makes a new record.
      if (!await noAccountFor(db, subject) || await signInById(db, subject) || (await signInsByEmail(db, email)).length || await accountByEmail(db, email)) throw new Error("still_there");
      talk.say("\nDeleted. No account or sign-in record is left for this address.");
      talk.say(`Reference for your private note: ${receiptHash(erasureReceipt(subject)).slice(0, 12)}`);
      talk.say("Still to do: tell them it's done. Their emails to us are in the inbox, and plans saved in their own browser stay there until they clear them.");
      return "deleted";
    } catch { if (attempt < TRIES) await new Promise((next) => setTimeout(next, 500 * attempt)); }
  }
  talk.say("\nNOT FINISHED. The account is deleted, but we couldn't confirm that every sign-in record for this address is. Run this again now with the same address.");
  return "unfinished";
}

/** An address that asked for a code and never finished joining, or a deletion that stopped after the first step. */
async function deleteSignIn(db: SupabaseClient, talk: Talk, email: string, signIn: User): Promise<Outcome> {
  const stop = (why: string): Outcome => { talk.say(`\nStopped. Nothing was deleted. ${why}`); return "stopped"; };
  if (!await noAccountFor(db, signIn.id)) return stop("This sign-in belongs to an account with a different address. Tell Ben.");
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
    return finish(db, talk, email, signIn.id, () => finishErasure(db, receipt));
  }
  talk.say("\nThis doesn't clear anything they sent through the website's forms. In Supabase, look for the address in the enquiries, plus_interest and quiz_responses tables too.");
  return finish(db, talk, email, signIn.id, () => deleteProviderUser(db, signIn.id));
}

export async function runDeletion(talk: Talk, client?: SupabaseClient): Promise<Outcome> {
  const stop = (why: string): Outcome => { talk.say(`\nStopped. Nothing was deleted. ${why}`); return "stopped"; };
  let db: SupabaseClient | null;
  try { db = client ?? getDb(); } catch { return stop("SUPABASE_URL isn't a web address."); }
  if (!db || !process.env.SUPABASE_URL) return stop("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  try { erasureReceipt("settings-check"); } catch { return stop("Set ERASURE_RECEIPT_SECRET first, the same as the website's."); }
  if (!["off", "test", "live"].includes(process.env.BILLING_MODE ?? "")) return stop("Set BILLING_MODE first, the same as the website's.");
  try {
    talk.say(`Database: ${new URL(process.env.SUPABASE_URL).host}. Billing: ${process.env.BILLING_MODE}.`);
    talk.say("Follow \"Someone asks by email to delete an account\" in docs/launch/SUPPORT_DRILL.md first.");
    const email = (await talk.ask("\nAddress on the account: ")).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) return stop("That isn't an email address.");
    const account = await accountByEmail(db, email);
    if (account) return await deleteAccount(db, talk, email, account);
    const signIns = await signInsByEmail(db, email);
    if (!signIns.length) {
      talk.say("\nNothing was deleted this time. There is no account or sign-in record for this address.");
      talk.say("If an earlier run said NOT FINISHED or NOT CONFIRMED, the deletion is now complete: tell them it's done.");
      talk.say("Otherwise send the standard answer, and don't say that there is no account.");
      return "stopped";
    }
    if (signIns.length > 1) return stop("More than one sign-in record has this address. Tell Ben.");
    return await deleteSignIn(db, talk, email, signIns[0]);
  } catch {
    talk.say("\nStopped partway. We couldn't reach the database or read its answer. Run it again with the same address: it shows what is still there.");
    return "unfinished";
  }
}
