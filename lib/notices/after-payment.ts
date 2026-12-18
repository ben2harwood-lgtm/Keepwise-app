/**
 * Team 12: send purchase confirmations straight after Stripe tells us about a payment (CCR 2013 reg 16).
 * Runs after the webhook has answered, so it never slows or fails the webhook. It sends only first-payment
 * confirmations that are due; anything it misses is sent by the daily notices run (14-day backstop).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { appOrigin } from "../auth/policy";
import { senderFromEnv } from "./provider";
import { runNotices } from "./job";

/** True when confirmations can be sent: a sender and the site address are set up. */
export function confirmationsOn(): boolean {
  return senderFromEnv() !== null && appOrigin() !== null;
}

export async function sendPurchaseConfirmations(db: SupabaseClient, now = new Date()): Promise<void> {
  const sender = senderFromEnv(); const origin = appOrigin();
  if (!sender || !origin) return;
  try { await runNotices(db, sender, { origin, now, dryRun: false, only: "confirmations" }); } catch { /* the daily run retries */ }
}
