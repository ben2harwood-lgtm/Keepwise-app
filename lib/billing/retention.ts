/**
 * KW-S2 retention: erase accounts 24 months after the membership ended, as the privacy notice promises.
 * Uses the same erasure path as self-service deletion (lib/account-erasure.ts), so payment records are
 * kept for six years and only the account goes. Sends no email.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { eraseAccount, erasureReceipt, finishErasure } from "../account-erasure";

export const RETENTION_MONTHS = 24;

/** The cutoff: the same calendar moment 24 months earlier (UTC), clamped to the month's last day. */
export function retentionCutoff(now: Date): Date {
  const y = now.getUTCFullYear(), m = now.getUTCMonth() - RETENTION_MONTHS;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(now.getUTCDate(), last), now.getUTCHours(), now.getUTCMinutes(),
    now.getUTCSeconds(), now.getUTCMilliseconds()));
}

export type RetentionResult = { cutoff: string; found: number; erased: number; held: { user: string; reason: string }[]; dryRun: boolean };

type Steps = {
  erase?: (db: SupabaseClient, userId: string, subject: string, receipt: string) => Promise<void>;
  finish?: (db: SupabaseClient, receipt: string) => Promise<void>;
  receipt?: (subject: string) => string;
};

/** One pass, at most `limit` accounts. A held account (payment in progress, a membership that came back) is skipped. */
export async function eraseLapsedMembers(db: SupabaseClient, now: Date, options: { dryRun: boolean; limit?: number } & Steps): Promise<RetentionResult> {
  const { dryRun, limit = 100, erase = (d, u, s, r) => eraseAccount(d, u, s, r), finish = (d, r) => finishErasure(d, r),
    receipt = erasureReceipt } = options;
  const cutoff = retentionCutoff(now);
  const listed = await db.rpc("kws_lapsed_members", { cutoff: cutoff.toISOString(), max_rows: limit });
  if (listed.error || !Array.isArray(listed.data)) throw new Error("retention_unavailable");
  const rows = listed.data as { user_id: string; auth_subject: string; membership_ended: string }[];
  const result: RetentionResult = { cutoff: cutoff.toISOString(), found: rows.length, erased: 0, held: [], dryRun };
  if (dryRun) return result;
  for (const row of rows) {
    try {
      const key = receipt(row.auth_subject);
      await erase(db, row.user_id, row.auth_subject, key);
      await finish(db, key);
      result.erased += 1;
    } catch (error) {
      result.held.push({ user: row.user_id, reason: error instanceof Error ? error.message : "erasure_unavailable" });
    }
  }
  return result;
}
