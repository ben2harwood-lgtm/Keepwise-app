/**
 * KW-RECHECK (server): the adult's yearly re-check email choice, default off. Stored as one time,
 * notice_choices.recheck_since (supabase/migrations/kwn_yearly_recheck.sql), cleared by the email's one-click
 * unsubscribe like the quarterly check-in. No household content and no email address is stored here.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export async function readRecheckEmail(db: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await db.from("notice_choices").select("recheck_since").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("recheck_choice");
  return Boolean((data as { recheck_since?: string | null } | null)?.recheck_since);
}

export async function saveRecheckEmail(db: SupabaseClient, userId: string, on: boolean, now = new Date()): Promise<void> {
  const { error } = await db.rpc("kwn_set_recheck", { adult: userId, wanted: on, at: now.toISOString() });
  if (error) throw new Error("recheck_choice");
}
