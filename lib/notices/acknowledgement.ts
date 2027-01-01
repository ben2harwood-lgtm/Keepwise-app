import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { stripeConfig, type StripeConfig } from "../billing/fulfilment";
import { canEndNow, endingRefunds, endNow, paymentRefund, refundAndEnd, renewalOwed, setRenewal, type MemberSubscription } from "../billing/membership-account";
import { refundPaymentsSince } from "../billing/subscription-events";
import { sendAcknowledgement } from "./quick-send";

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
  // Too late for a reminder the next payment needs, so the cancellation stays (kws_r113_buying.sql).
  if (error?.message === "reminder_missed") throw new Error("reminder_missed");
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
  attempt: "initial" | "recovery" = "initial", fetcher: typeof fetch = fetch) {
  const config = stripeConfig();
  if (!config) throw new Error("billing_unavailable");
  const apply = () => applyCancellation(db, sub, request, attempt, config, fetcher);
  return request.action === "cancel" ? withRenewalClaim(db, sub.id, { request_key: request.key }, apply) : apply();
}

async function applyCancellation(db: SupabaseClient, sub: MemberSubscription, request: Cancellation,
  attempt: "initial" | "recovery", config: StripeConfig, fetcher: typeof fetch) {
  const original = new Date(request.notified_at);
  let renewal;
  if (request.action === "cancel") {
    renewal = await setRenewal(config, sub, true, fetcher, attempt);
    // A webhook can advance the local period after notification, even before the first billing read.
    if (!await refundPaymentsSince(sub.providerSubscription, original, config, db, fetcher, "new-renewals")) return false;
  } else if (request.action === "end-now") {
    await endNow(db, config, sub, original, fetcher, attempt);
    await endingRefunds(db, sub, request.key, original);
  } else {
    const payment = sub.payments.find(p => p.invoice === request.invoice_id);
    if (!payment) throw new Error("payment_unknown");
    // A pending refund stays on the work list until success or a verified refund webhook.
    if (!payment.refunded && !await refundAndEnd(db, config, sub, payment, original, fetcher)) return false;
    if (!await refundPaymentsSince(sub.providerSubscription, original, config, db, fetcher)) return false;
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
  // A renewal still being paid for can be ended as an unpaid one can. The database checks the same rule.
  if (action === "end-now" && !canEndNow(sub.status) && !renewalOwed(sub, notifiedAt) && sub.status !== "canceled") throw new Error("membership_not_past_due");
  const { data, error } = await db.rpc("kwn_request_cancellation", {
    adult, sub: sub.id, kind: action, channel: "account", sent_at: notifiedAt.toISOString(), invoice, evidence: null,
    allow_new: !payment || !!paymentRefund(payment, notifiedAt).right,
  });
  const row = Array.isArray(data) && data.length === 1 ? data[0] : null;
  if (error || typeof row?.key !== "string" || !row.key.trim() ||
      typeof row.notified_at !== "string" || !Number.isFinite(Date.parse(row.notified_at))) throw new Error("cancellation_unavailable");

  // Register the quick send before Stripe. Even a crash here leaves the scheduled job both tasks.
  sendAcknowledgement(db, row.key);
  return processCancellation(db, sub, { action, invoice_id: invoice, key: row.key, notified_at: row.notified_at });
}
