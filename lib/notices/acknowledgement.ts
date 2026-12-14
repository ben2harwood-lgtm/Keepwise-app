import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { appOrigin } from "../auth/policy";
import { stripeConfig, type StripeConfig } from "../billing/fulfilment";
import { endNow, paymentRefund, refundAndEnd, setRenewal, type MemberSubscription } from "../billing/membership-account";
import { refundPaymentsSince } from "../billing/subscription-events";
import { runNotices } from "./job";
import { senderFromEnv } from "./provider";

export interface Cancellation {
  key: string;
  action: "cancel" | "end-now" | "refund";
  invoice_id: string | null;
  notified_at: string;
}

/** Only the holder may change renewal. A stale work item needs neither billing nor a retry. */
export async function withRenewalClaim<T>(db: SupabaseClient, sub: string, change: { adult: string } | { request_key: string },
  run: () => Promise<T>) {
  const claim = { sub, claim_id: randomUUID() };
  const resume = "adult" in change;
  const { data, error } = await db.rpc(resume ? "kwn_resume" : "kwn_claim_renewal", { ...claim, ...change });
  if (!error && !resume && data === false) return null;
  if (error || data !== true) throw new Error("renewal_claim_unavailable");
  try {
    return await run();
  } finally {
    const released = await db.rpc("kwn_release_renewal", claim);
    if (released.error || released.data !== true) throw new Error("renewal_release_unavailable");
  }
}

/** The same provider operations for the initial attempt and scheduled recovery. */
export async function processCancellation(db: SupabaseClient, sub: MemberSubscription, request: Cancellation,
  attempt: "initial" | "recovery" = "initial") {
  const config = stripeConfig();
  if (!config) throw new Error("billing_unavailable");
  const apply = () => applyCancellation(db, sub, request, attempt, config);
  return request.action === "cancel" ? withRenewalClaim(db, sub.id, { request_key: request.key }, apply) : apply();
}

async function applyCancellation(db: SupabaseClient, sub: MemberSubscription, request: Cancellation,
  attempt: "initial" | "recovery", config: StripeConfig) {
  const original = new Date(request.notified_at);
  let renewal;
  if (request.action === "cancel") {
    renewal = await setRenewal(config, sub, true);
    // A retry can already see the renewed period locally. Check Stripe even if both dates agree.
    if (attempt === "recovery" || Date.parse(renewal.endsAt) > Date.parse(sub.currentPeriodEnd)) {
      if (!await refundPaymentsSince(sub.providerSubscription, original, config, fetch, "new-renewals")) return false;
    }
  } else if (request.action === "end-now") {
    await endNow(config, sub, original, fetch, attempt);
  } else {
    const payment = sub.payments.find(p => p.invoice === request.invoice_id);
    if (!payment) throw new Error("payment_unknown");
    // A pending refund stays on the work list until success or a verified refund webhook.
    if (!payment.refunded && !await refundAndEnd(config, sub, payment, original)) return false;
    if (!await refundPaymentsSince(sub.providerSubscription, original, config, fetch)) return false;
  }
  const { error, data } = await db.rpc("kwn_complete_cancellation", {
    request_key: request.key, live_end: renewal?.endsAt ?? null, unpaid: renewal?.pastDue ?? false,
  });
  if (error || data !== true) throw new Error("cancellation_completion_unavailable");
  return true;
}

/** The account never supplies an owner, channel or timestamp. The insert IS the queue. */
export async function requestCancellation(db: SupabaseClient, adult: string, sub: MemberSubscription,
  action: Cancellation["action"], invoice: string | null, notifiedAt: Date) {
  const payment = sub.payments.find(p => p.invoice === invoice);
  if (action === "refund" && !payment) throw new Error("payment_unknown");
  if (action === "end-now" && !["past_due", "canceled"].includes(sub.status)) throw new Error("membership_not_past_due");
  const { data, error } = await db.rpc("kwn_request_cancellation", {
    adult, sub: sub.id, kind: action, channel: "account", sent_at: notifiedAt.toISOString(), invoice, evidence: null,
    allow_new: !payment || !!paymentRefund(payment, notifiedAt).right,
  });
  const row = data?.[0];
  if (error || !row?.key || !Number.isFinite(Date.parse(row.notified_at))) throw new Error("cancellation_unavailable");

  // Register the quick send before Stripe. Even a crash here leaves the scheduled job both tasks.
  const sender = senderFromEnv(); const origin = appOrigin();
  if (sender && origin) {
    after(async () => {
      try { await runNotices(db, sender, { origin, now: new Date(), dryRun: false, only: { acknowledgement: row.key } }); }
      catch { console.error("cancellation_send_unavailable"); }
    });
  }
  // An account resubmission can recover a queued renewal stop before the scheduler runs.
  const retry = action === "cancel" && Date.parse(row.notified_at) < notifiedAt.getTime();
  await processCancellation(db, sub, { action, invoice_id: invoice, key: row.key, notified_at: row.notified_at },
    retry ? "recovery" : "initial");
}
