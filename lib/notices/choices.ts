/** A member's two opt-in email choices. Renewal reminders and cooling-off notices are not choices. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { OptInKind } from "./tokens";

/**
 * Quarterly reminders go only to adults with a paid membership of their own (kwn_due_optin, kwn_member_open), so a free
 * account or an invited family can't choose them yet. Set this only once the database sends to them too.
 */
export const CHECKINS_FOR_FREE_ACCOUNTS: boolean = false;

export interface NoticeChoices { checkin: boolean; radar: boolean }

export async function readChoices(db: SupabaseClient, userId: string): Promise<NoticeChoices> {
  const { data, error } = await db.from("notice_choices").select("checkin_since,radar_since").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("notices_choices");
  return { checkin: Boolean(data?.checkin_since), radar: Boolean(data?.radar_since) };
}

export async function saveCheckin(db: SupabaseClient, userId: string, checkin: boolean, now = new Date()): Promise<void> {
  if (!checkin) return unsubscribe(db, userId, "checkin", now);
  const current = await readChoices(db, userId);
  if (current.checkin) return;
  const at = now.toISOString();
  // The two-choice RPC would either clear radar or risk undoing a concurrent unsubscribe.
  // For an existing radar subscriber, set only the missing check-in timestamp.
  const { error } = current.radar
    ? await db.from("notice_choices").update({ checkin_since: at, updated_at: at }).eq("user_id", userId).is("checkin_since", null)
    : await db.rpc("kwn_set_choices", { adult: userId, checkin: true, radar: false, at });
  if (error) throw new Error("notices_choices");
}

export async function unsubscribe(db: SupabaseClient, userId: string, kind: OptInKind, now = new Date()): Promise<void> {
  const { error } = await db.rpc("kwn_unsubscribe", { adult: userId, what: kind, at: now.toISOString() });
  if (error) throw new Error("notices_unsubscribe");
}
