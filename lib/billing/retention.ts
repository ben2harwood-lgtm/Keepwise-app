/**
 * Process explicit period-end requests (kwe_deletion_queue.sql) alongside inactive accounts.
 * KW-S2 retention: erase accounts 24 months after an auto-renewing membership ended, as the privacy notice says,
 * and accounts with no membership of their own 24 months after they were last used (kws_inactive_retention.sql).
 * The rule and its re-check live in SQL (kws_retention.sql). Payment records are kept, as for self-service
 * deletion. Sends no email.
 */
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteProviderUser, finishErasure, receiptHash, terminalProofs, type TerminalProof } from "../account-erasure";
import { membershipAccessDays } from "../membership";

const PAGE = 100;
const EXPECTED_HOLD = /^(?:not_lapsed|cancellation_pending|payment_in_progress|subscription_live)$/;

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
  signIns: { found: number; erased: number; held: number };
  /** Something that should have gone could not be removed, for no reason we expect. The run answers with a fault. */
  faults: number;
  /** Finished deletion receipts, unused invitation codes and old unlinked grants removed (kws_short_retention.sql). */
  cleared: { receipts: number; codes: number; grants: number } | null };

type Row = { user_id: string; auth_subject: string; due: string };
type Steps = {
  finish?: (db: SupabaseClient, receipt: string) => Promise<void>;
  receipt?: (subject: string) => string;
  /** Deletes the sign-in account for a pending job found by its stored receipt hash. */
  removeProvider?: (db: SupabaseClient, subject: string) => Promise<void>;
  /** Read-only provider proofs that the adult's unpaid checkouts have ended (an abandoned checkout must not hold an account for ever). */
  proofs?: (db: SupabaseClient, userId: string) => Promise<TerminalProof[]>;
  /** MEMBERSHIP_ACCESS_DAYS as the app reads it, mirrored to the database so legacy one-off cover ends there too. */
  accessDays?: number | null;
};

/** Finish one stored erasure job by its own id (the receipt hash), so a rotated signing key cannot strand it. */
async function finishStoredJob(db: SupabaseClient, job: { receipt_hash: string; subject: string },
  removeProvider: (db: SupabaseClient, subject: string) => Promise<void>): Promise<void> {
  await removeProvider(db, job.subject);
  const done = await db.from("kwe_erasure_jobs").update({ subject: null }).eq("receipt_hash", job.receipt_hash);
  if (done.error) throw new Error("erasure_unavailable");
}

/**
 * One run. First finishes erasures whose provider deletion did not complete last time (their account rows are
 * gone, so the listing cannot find them again). Then pages through every lapsed member, `maxAccounts` at most,
 * so accounts that are held (for example a checkout still open) never stop later ones.
 */
export async function eraseLapsedMembers(db: SupabaseClient, now: Date,
  options: { dryRun: boolean; maxAccounts?: number } & Steps): Promise<RetentionResult> {
  // Scheduled jobs never issue a browser receipt. Retries use the stored hash, so each job can use a fresh key.
  const { dryRun, maxAccounts = 1000, finish = (d, r) => finishErasure(d, r), receipt = () => randomBytes(32).toString("hex"),
    removeProvider = deleteProviderUser, proofs = (d, u) => terminalProofs(d, u), accessDays = membershipAccessDays() } = options;
  // The database applies the app's own access period to legacy one-off cover (kws_retention_followup.sql), so it is
  // written before anything is listed: a household member is never deleted on a different rule. A dry run changes
  // nothing, so it counts with the setting the last real run wrote.
  if (!dryRun) {
    const setting = await db.rpc("kws_set_access_days", { days: accessDays });
    if (setting.error) throw new Error("retention_unavailable");
  }
  const jobs = await db.from("kwe_erasure_jobs").select("receipt_hash,subject").not("subject", "is", null).limit(maxAccounts);
  if (jobs.error || !Array.isArray(jobs.data)) throw new Error("retention_unavailable");
  const pending = jobs.data as { receipt_hash: string; subject: string }[];
  let finished = 0;
  if (!dryRun) for (const job of pending) {
    try { await finishStoredJob(db, job, removeProvider); finished += 1; } catch { /* stays pending for the next run */ }
  }

  const at = retentionRunTime(now).toISOString();
  const result: RetentionResult = { at, pending: pending.length, finished, found: 0, erased: 0, held: [], dryRun,
    signIns: { found: 0, erased: 0, held: 0 }, faults: dryRun ? 0 : pending.length - finished, cleared: null };
  let after: { due: string; id: string } | null = null;
  while (result.found < maxAccounts) {
    const listed = await db.rpc("kws_lapsed_members", { at, max_rows: Math.min(PAGE, maxAccounts - result.found),
      ...(after ? { after_due: after.due, after_id: after.id } : {}) });
    if (listed.error || !Array.isArray(listed.data)) throw new Error("retention_unavailable");
    const rows = listed.data as Row[];
    result.found += rows.length;
    if (!dryRun) for (const row of rows) {
      try {
        const key = receipt(row.auth_subject);
        const terminal_proofs = await proofs(db, row.user_id);
        const erased = await db.rpc("kws_erase_lapsed", { subject: row.auth_subject, receipt_hash: receiptHash(key), at, terminal_proofs });
        if (erased.error) throw new Error(/not_lapsed|cancellation_pending|payment_in_progress|subscription_live|cutoff_not_allowed/.exec(erased.error.message)?.[0] ?? "erasure_unavailable");
        await finish(db, key);
        result.erased += 1;
      } catch (error) {
        const reason = error instanceof Error ? error.message : "erasure_unavailable";
        result.held.push({ user: row.user_id, reason });
        // An open checkout or subscription holds an account on purpose, and a rule that changed since the listing is fine.
        if (!EXPECTED_HOLD.test(reason)) result.faults += 1;
      }
    }
    if (rows.length < PAGE) break;
    const last = rows[rows.length - 1];
    after = { due: last.due, id: last.user_id };
  }

  // Abandoned sign-ups: a sign-in account with no account row holds only an email. Deleted in the database under
  // its own lock (kws_erase_signin), which checks again that nobody finished signing in meanwhile.
  let signAfter: { due: string; id: string } | null = null;
  while (result.signIns.found < maxAccounts) {
    const listed = await db.rpc("kws_lapsed_signins", { at, max_rows: Math.min(PAGE, maxAccounts - result.signIns.found),
      ...(signAfter ? { after_due: signAfter.due, after_id: signAfter.id } : {}) });
    if (listed.error || !Array.isArray(listed.data)) throw new Error("retention_unavailable");
    const rows = listed.data as { auth_subject: string; due: string }[];
    result.signIns.found += rows.length;
    if (!dryRun) for (const row of rows) {
      const erased = await db.rpc("kws_erase_signin", { subject: row.auth_subject, at });
      if (!erased.error) { result.signIns.erased += 1; continue; }
      result.signIns.held += 1;
      if (!/not_lapsed/.test(erased.error.message)) result.faults += 1;
    }
    if (rows.length < PAGE) break;
    const last = rows[rows.length - 1];
    signAfter = { due: last.due, id: last.auth_subject };
  }
  if (!dryRun) {
    const cleared = await db.rpc("kws_clear_short_records", { at });
    if (cleared.error) throw new Error("retention_unavailable");
    result.cleared = cleared.data as RetentionResult["cleared"];
  }
  return result;
}
