import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { appOrigin } from "../auth/policy";
import { runNotices } from "./job";
import { senderFromEnv } from "./provider";

type Action =
  | { action: "cancel"; endsAt: string; pastDue: boolean; cancelledAt: number | null }
  | { action: "end-now"; endsAt: string }
  | { action: "refund"; endsAt: string; invoice: string };

/** Record before redirecting, even with email off. Only the send runs after the response. */
export async function acknowledge(db: SupabaseClient, adult: string, sub: string, result: Action) {
  try {
    const { data, error } = await db.rpc("kwn_record_ack", {
      adult, sub, action: result.action, ends_at: result.endsAt,
      invoice: result.action === "refund" ? result.invoice : null,
      past_due: result.action === "cancel" && result.pastDue,
      cancelled_at: result.action === "cancel" ? result.cancelledAt : null,
    });
    if (error) throw error;
    const key = data?.[0]?.key;
    if (!key) return; // Already recorded, including a concurrent request.
    const sender = senderFromEnv(); const origin = appOrigin();
    if (!sender || !origin) return;
    after(async () => {
      try { await runNotices(db, sender, { origin, now: new Date(), dryRun: false, only: { acknowledgement: key } }); }
      catch { /* The scheduled job picks up the recorded action. */ }
    });
  } catch {
    // Stripe has already accepted the action. Never turn success into a billing failure.
    console.error("notices_acknowledgement_unavailable");
  }
}
