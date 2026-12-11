/** A member's two opt-in email choices. Renewal reminders and cooling-off notices are not choices. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { OptInKind } from "./tokens";

export interface NoticeChoices { checkin: boolean; radar: boolean }

export async function readChoices(db: SupabaseClient, userId: string): Promise<NoticeChoices> {
  const { data, error } = await db.from("notice_choices").select("checkin_since,radar_since").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("notices_choices");
  return { checkin: Boolean(data?.checkin_since), radar: Boolean(data?.radar_since) };
}

export async function saveChoices(db: SupabaseClient, userId: string, choices: NoticeChoices, now = new Date()): Promise<void> {
  const { error } = await db.rpc("kwn_set_choices", { adult: userId, checkin: choices.checkin, radar: choices.radar, at: now.toISOString() });
  if (error) throw new Error("notices_choices");
}

export async function unsubscribe(db: SupabaseClient, userId: string, kind: OptInKind, now = new Date()): Promise<void> {
  const { error } = await db.rpc("kwn_unsubscribe", { adult: userId, what: kind, at: now.toISOString() });
  if (error) throw new Error("notices_unsubscribe");
}
