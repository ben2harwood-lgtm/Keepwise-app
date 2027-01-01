/**
 * Process explicit period-end requests (kwe_deletion_queue.sql) alongside inactive accounts.
 * KW-S2 retention: erase accounts 24 months after an auto-renewing membership ended, as the privacy notice says,
 * and accounts with no membership of their own 24 months after they were last used (kws_inactive_retention.sql).
 * The rule and its re-check live in SQL (kws_retention.sql). Payment records are kept, as for self-service
 * deletion. An adult whose account goes here is told once by email, because nobody was on the page to see it.
 */
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteProviderUser, finishErasure, receiptHash, terminalProofs, type TerminalProof } from "../account-erasure";
import { forgetSuppressions, suppressionEntry, suppressionsReachable, usesResend } from "../suppressions";
import { membershipAccessDays } from "../membership";
import { accountDeleted } from "../notices/templates";
import type { EmailSender } from "../notices/provider";
import { deletionEmailApproved } from "./deletion-email";

const PAGE = 500;
/** A real run deletes at most this many pages of unused sign-ins. Far more than we expect in a day. */
const SIGN_IN_PAGES = 3;
export const ACCOUNTS_PER_RUN = 5;
/**
 * The site's host allows 50 outgoing requests a run on its free plan. The most a run can make: 8 of its own (the access
 * period, the short records, three pages of sign-ins, the list, its place in the list, the note that it ran), 3 for each
 * deletion left to finish, and for each account 6, plus 3 for every checkout still open. Where Resend sends our email there
 * are 4 more for each account and deletion left to finish, to look for a hold, tell them it is done and note that (tell), 1 for each account, and 2 for
 * each entry left on its list (is it on hold, then remove it) and 1 to note those that went (lib/suppressions.ts). A run takes as many accounts as fit, up to 5. One with too many open checkouts to fit has some of them settled each time it comes round,
 * at 4 each, until it does (Astra roll-44 Q05 J01-16). The timer runs four times a day, and any account more than two days late
 * counts as a fault. In an outage the database library may repeat a read, which can go over.
 */
export const REQUESTS_PER_RUN = 50;
const OWN_REQUESTS = 8, JOB_REQUESTS = 3, ACCOUNT_REQUESTS = 6, CHECKOUT_REQUESTS = 3, SETTLE_REQUESTS = 4, TELL_REQUESTS = 4;
const OVERDUE_MS = 2 * 86_400_000;
const EXPECTED_HOLD = /^(?:not_lapsed|cancellation_pending|payment_in_progress|subscription_live|checkouts_left|support_hold)$/;

/**
 * The run time passed to the database: a minute behind this server's clock, so a small clock difference can never
 * make it later than the database's own time (which the database refuses). Each membership is due at its own end
 * plus 24 calendar months, inclusive; the database does that comparison (kws_retention.sql).
 */
export function retentionRunTime(now: Date): Date {
  return new Date(now.getTime() - 60_000);
}

export type RetentionResult = { at: string; pending: number; finished: number; found: number; erased: number;
  held: { user: string; reason: string }[]; dryRun: boolean;
  /** Sign-in accounts whose adult never finished signing in (no account row), and how many were deleted. */
  signIns: { found: number; erased: number; held: number;
    /** Still due after this run. For a dry run, those a real run would not reach. */
    left: number };
  /** Accounts already more than two days late when the run began, whether or not it then deleted them. */
  overdue: number;
  /** Something that should have gone could not be removed, for no reason we expect. The run answers with a fault. */
  faults: number;
  /** Finished deletions nobody could be told about, in this run or before, until support has heard (kwe_confirmations_told). */
  untold: number;
  /** Support cases whose hold on the clean-up is due to be looked at again (kwe_safety_holds). */
  holdsDue: number;
  /** Entries on Resend's list whose accounts have gone and that are still there (lib/suppressions.ts). */
  suppressed: number;
  /** Finished deletion receipts, unused invitation codes and old unlinked grants removed (kws_short_retention.sql). */
  cleared: { receipts: number; codes: number; grants: number; faults: number } | null };

type Row = { user_id: string; auth_subject: string; due: string; checkouts: number; urgent: boolean; email: string };
/** confirm: an earlier run began this deletion, not a person (kwe_r113_fixes.sql). email: for those, while the sign-in still has it. */
type Job = { receipt_hash: string; subject: string; created_at: string; confirm?: boolean; email?: string | null };
/** What kws_retention_work answers: every count is of the whole list. The rows start with any about to pass its limit, then after the last one tried. */
type Work = { pending: number; jobs: Job[]; found: number; overdue: number; accounts: Row[]; signins: number; suppressed?: string[];
  untold?: number; holds_due?: number };
type Steps = {
  finish?: (db: SupabaseClient, receipt: string) => Promise<void>;
  receipt?: (subject: string) => string;
  /** Deletes the sign-in account for a pending job found by its stored receipt hash. */
  removeProvider?: (db: SupabaseClient, subject: string) => Promise<void>;
  /** Read-only provider proofs that the adult's unpaid checkouts have ended (an abandoned checkout must not hold an account for ever). */
  proofs?: (db: SupabaseClient, userId: string, most?: number) => Promise<TerminalProof[]>;
  /** MEMBERSHIP_ACCESS_DAYS as the app reads it, mirrored to the database so legacy one-off cover ends there too. */
  accessDays?: number | null;
  /** Tells an adult that their deletion is complete. Without one, or until its words are approved, nobody is told. */
  sender?: EmailSender | null;
};

/**
 * Apple asks that a deletion which takes time is confirmed once it is complete (Guideline 5.1.1, roll-106 Q07 J01-4). The
 * address is only in this run's memory by now, so the email is tried twice here and never again. False when it did not go.
 */
async function tellDeleted(sender: EmailSender, to: string, key: string): Promise<boolean> {
  for (let tries = 0; tries < 2; tries += 1) {
    try { await sender.send({ to, ...accountDeleted(), idempotencyKey: `deleted:${key}` }); return true; } catch { /* Once more, under the same key. */ }
  }
  return false;
}

/** Finish one stored erasure job by its own id (the receipt hash), so a rotated signing key cannot strand it. `owed`: as in finishErasure. */
async function finishStoredJob(db: SupabaseClient, job: Job, owed: boolean,
  removeProvider: (db: SupabaseClient, subject: string) => Promise<void>): Promise<void> {
  await removeProvider(db, job.subject);
  const done = await db.from("kwe_erasure_jobs").update(owed ? { subject: null } : { subject: null, confirm: false }).eq("receipt_hash", job.receipt_hash);
  if (done.error) throw new Error("erasure_unavailable");
}

/**
 * One run. The short time limits go first. Then it finishes erasures whose provider deletion did not complete last
 * time (their account rows are gone, so the listing cannot find them again), and then deletes lapsed members, up to
 * `perRun` of each. The database keeps the last one tried, and each run carries on after it, so an account that is held
 * (for example a checkout still open) is not tried again until every other one has had its turn.
 */
export async function eraseLapsedMembers(db: SupabaseClient, now: Date,
  options: { dryRun: boolean; scheduled?: boolean; perRun?: number; requests?: number } & Steps): Promise<RetentionResult> {
  // One rule with the screen that says whether an email follows (lib/billing/deletion-email.ts).
  const owed = deletionEmailApproved();
  // Scheduled jobs never issue a browser receipt. Retries use the stored hash, so each job can use a fresh key.
  const { dryRun, scheduled = false, perRun = Infinity, requests = Infinity, finish = (d, r) => finishErasure(d, r, undefined, owed), receipt = () => randomBytes(32).toString("hex"),
    removeProvider = deleteProviderUser, proofs = (d, u, most) => terminalProofs(d, u, undefined, most), accessDays = membershipAccessDays() } = options;
  const sender = owed ? options.sender ?? null : null;
  // The database applies the app's own access period to legacy one-off cover (kws_retention_followup.sql), so it is
  // written before anything is listed: a household member is never deleted on a different rule. A dry run changes
  // nothing, so it counts with the setting the last real run wrote.
  if (!dryRun) {
    const setting = await db.rpc("kws_set_access_days", { days: accessDays });
    if (setting.error) throw new Error("retention_unavailable");
  }
  const at = retentionRunTime(now).toISOString();
  const result: RetentionResult = { at, pending: 0, finished: 0, found: 0, erased: 0, held: [], dryRun,
    signIns: { found: 0, erased: 0, held: 0, left: 0 }, overdue: 0, faults: 0, untold: 0, holdsDue: 0, suppressed: 0, cleared: null };

  // The short time limits first, in one request each, so a long list of accounts can never crowd them out.
  // Abandoned sign-ups: a sign-in account with no account row holds only an email. Each is deleted in the database
  // under its own lock (kws_erase_signin), which checks again that nobody finished signing in meanwhile.
  if (!dryRun) {
    const cleared = await db.rpc("kws_clear_short_records", { at });
    if (cleared.error) throw new Error("retention_unavailable");
    result.cleared = cleared.data as RetentionResult["cleared"];
    result.faults += result.cleared?.faults ?? 0;
    for (let round = 1; ; round += 1) {
      const gone = await db.rpc("kws_erase_lapsed_signins", { at, max_rows: PAGE });
      if (gone.error || !gone.data) throw new Error("retention_unavailable");
      const { found, erased, held, faults } = gone.data as { found: number; erased: number; held: number; faults: number };
      result.signIns.found += found; result.signIns.erased += erased; result.signIns.held += held; result.faults += faults;
      if (found < PAGE) break;
      // Each page goes on from the last, so one full of sign-ins that can't be deleted doesn't stop here. The rest go next
      // time, and support hears about it.
      if (round === SIGN_IN_PAGES) { result.faults += 1; break; }
    }
  }

  const most = dryRun ? 0 : Number.isFinite(perRun) ? perRun : null;
  const listed = await db.rpc("kws_retention_work", { at, late_before: new Date(Date.parse(at) - OVERDUE_MS).toISOString(), most });
  const work = listed.data as Work | null;
  if (listed.error || !work || !Array.isArray(work.jobs) || !Array.isArray(work.accounts) ||
      ![work.pending, work.found, work.overdue, work.signins].every(Number.isSafeInteger)) throw new Error("retention_unavailable");
  result.pending = work.pending; result.found = work.found; result.overdue = work.overdue;
  result.untold = work.untold ?? 0; result.holdsDue = work.holds_due ?? 0;
  if (dryRun) {
    result.signIns.found = Math.min(work.signins, SIGN_IN_PAGES * PAGE);
    result.signIns.left = work.signins - result.signIns.found;
    return result;
  }
  result.signIns.left = work.signins;

  const mine: Row[] = [], resend = usesResend(), entries = work.suppressed ?? [];
  let left = requests - OWN_REQUESTS - work.jobs.length * JOB_REQUESTS - (sender ? work.jobs.filter(job => job.email).length * TELL_REQUESTS : 0) - (entries.length && entries.length * 2 + 1);
  let tooMany: Row | undefined, settle = 0;
  for (const row of work.accounts) {
    // With billing off no checkout is asked about (terminalProofs).
    const cost = ACCOUNT_REQUESTS + (resend ? 1 : 0) + (sender ? TELL_REQUESTS : 0) + (process.env.BILLING_MODE === "off" ? 0 : row.checkouts * CHECKOUT_REQUESTS);
    if (cost > left) {
      if (mine.length || tooMany) break;
      // The first is too much for one run. It gets half of this one, and those behind it still go in the rest.
      tooMany = row; settle = work.accounts.length > 1 ? Math.max(Math.floor(left / 2), Math.min(left, SETTLE_REQUESTS + 1)) : left; left -= settle;
      continue;
    }
    left -= cost;
    mine.push(row);
  }
  // Kept before the first try, so one that stops the run half way can't stop the next run at the same place. Written every
  // time, because nothing left to try has to clear the last id.
  const job = work.jobs.at(-1), account = mine.at(-1) ?? tooMany;
  const kept = await db.rpc("kws_keep_retention_place", { job_at: job?.created_at ?? null, job_receipt: job?.receipt_hash ?? null,
    account_due: account?.due ?? null, account_id: account?.user_id ?? null, account_urgent: account?.urgent ?? null });
  if (kept.error) throw new Error("retention_unavailable");

  const hold = (row: Row, reason: string) => {
    result.held.push({ user: row.user_id, reason });
    // An open checkout or subscription holds an account on purpose, and a rule that changed since the listing is fine.
    // One still held days later needs a person, and is already counted below.
    if (!EXPECTED_HOLD.test(reason) && Date.parse(at) - Date.parse(row.due) <= OVERDUE_MS) result.faults += 1;
  };
  /** Whether support is keeping the clean-up away from this account (kwe_safety_holds). Null: it couldn't be read, so nothing is done either. */
  const onHold = async (subject: string) => { const held = await db.rpc("kwe_held", { subject }); return held.error || typeof held.data !== "boolean" ? null : held.data; };
  /**
   * The deletion itself stored that this email is owed. That note goes only once the email has, so one that failed, had no
   * sender or no address, or was cut off by a crash, is still there for support, and holds nothing about the adult.
   */
  const tell = async (to: string | null | undefined, key: string, subject: string) => {
    if (!owed) return;
    // A support case that began since the list was read means this inbox may not be theirs alone (roll-120 Q03 J01-1).
    if (!sender || !to || await onHold(subject) !== false || !await tellDeleted(sender, to, key)) { result.untold += 1; result.faults += 1; return; }
    // If this isn't written, support hears about one that did arrive, which is the safe way round.
    await db.from("kwe_erasure_jobs").update({ confirm: false }).eq("receipt_hash", key);
  };
  for (const one of work.jobs) {
    // Placed since the list was read: it waits, as one that was listed as held would, and that is no fault. Not knowing is one.
    const held = await onHold(one.subject);
    if (held) result.pending -= 1;
    if (held !== false) continue;
    try { await finishStoredJob(db, one, owed && one.confirm === true, removeProvider); result.finished += 1; } catch { continue; /* stays pending for the next run */ }
    if (one.confirm) await tell(one.email, one.receipt_hash, one.subject);
  }
  // Late ones count before any is deleted, so a missed time limit is never hidden by the run that ends it.
  result.faults += result.pending - result.finished + work.overdue;

  // Addresses still on Resend's list after their account went. With nothing to ask Resend this time, check that the key still works.
  result.suppressed = entries.length && await forgetSuppressions(db, entries);
  result.faults += result.suppressed;
  if (resend && !entries.length && !mine.length && !tooMany && !await suppressionsReachable()) result.faults += 1;

  if (tooMany) {
    let reason = "checkouts_left";
    const most = Math.floor((settle - 1) / SETTLE_REQUESTS); // None when nothing is left of this run: it waits for the next.
    try {
      if (most > 0) for (const proof of await proofs(db, tooMany.user_id, most)) {
        if (proof.provider_session && (await db.rpc("kwa8b_retire_intent", { intent: proof.intent, provider_session: proof.provider_session })).error) throw new Error("erasure_unavailable");
      }
    } catch (error) { reason = error instanceof Error ? error.message : "erasure_unavailable"; }
    hold(tooMany, reason);
  }

  for (const row of mine) {
    try {
      // Looked up before our copy goes. If Resend can't say, the account waits, and the run answers with a fault.
      const entry = await suppressionEntry(row.email ?? "");
      const key = receipt(row.auth_subject);
      const terminal_proofs = await proofs(db, row.user_id);
      const one = { subject: row.auth_subject, receipt_hash: receiptHash(key), at, terminal_proofs };
      const erased = entry ? await db.rpc("kwe_erase_noted", { ...one, entry }) : await db.rpc("kws_erase_lapsed", one);
      if (erased.error) throw new Error(/support_hold|not_lapsed|cancellation_pending|payment_in_progress|subscription_live|cutoff_not_allowed/.exec(erased.error.message)?.[0] ?? "erasure_unavailable");
      // The account has gone. If its sign-in can't go with it now, the run that removes it tells them.
      await finish(db, key);
      result.erased += 1;
      // Resend would not send to an address on its list, so support hears about that one instead.
      await tell(entry ? null : row.email, one.receipt_hash, row.auth_subject);
    } catch (error) {
      hold(row, error instanceof Error ? error.message : "erasure_unavailable");
    }
  }

  // The proof that the timer runs deletion (lib/billing/retention-run.ts). A run someone starts by hand says nothing
  // about the timer, and one that left something undone isn't proof either.
  if (scheduled && !result.faults && (await db.rpc("kws_note_retention_run")).error) throw new Error("retention_unavailable");
  return result;
}
