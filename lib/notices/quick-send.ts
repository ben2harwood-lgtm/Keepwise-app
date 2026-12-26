import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { appOrigin } from "../auth/policy";
import { runNotices } from "./job";
import { senderFromEnv } from "./provider";

/** Send one cancellation record straight after the answer. The scheduled job sends any that this misses. */
export function sendAcknowledgement(db: SupabaseClient, key: string) {
  const sender = senderFromEnv(); const origin = appOrigin();
  if (!sender || !origin) return;
  after(async () => {
    try { await runNotices(db, sender, { origin, now: new Date(), dryRun: false, only: { acknowledgement: key } }); }
    catch { console.error("cancellation_send_unavailable"); }
  });
}
