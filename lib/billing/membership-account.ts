/**
 * KW-S2 step 4: the member's own auto-renewing membership on the account page: cancel and undo,
 * end a failed renewal now, or refund a payment still inside a refund right (design:
 * docs/launch/SUBSCRIPTIONS.md; rules: ./subscription.ts).
 *
 * Ownership comes only from our own records, found by the signed-in adult's id. The cancellation notice precedes
 * Stripe. Billing state still follows through the verified webhooks, never from here.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { isPlan } from "../pricing";
import type { AccessUser } from "../access";
import { recordPaidInvoice, type StripeConfig, stripeRequest, modeObject, list, object, providerId } from "./fulfilment";
import { endNowCutoff, payableRenewal, refundPayment, settleEndNow, unrefundedSince, type Plan, openInvoices, voidOpenInvoices } from "./subscription-events";
import { commercialRefundEnds, refundWindow } from "./subscription";

export interface MemberPayment {
  invoice: string; paymentId: string; amountPence: number; renewal: boolean; paidAt: string; periodEnd: string; refunded: boolean;
  contractMade?: string;
  renewedAt?: string | null;
  plan?: Plan;
  /** The Family Plus upgrade's own payment. */
  upgrade?: boolean;
  dispatchedAt?: string | null;
  infoDutyMet?: boolean | null;
  infoCorrectedAt?: string | null;
  /** Actual delivery or saved copy, independent of dispatch. */
  cancelInfoAt: string | null;
}
export interface MemberSubscription {
  id: string; intentId: string; providerSubscription: string; plan: Plan; status: string; cancelAtPeriodEnd: boolean;
  userId?: string; checkoutPlan?: Plan; upgradeInvoice?: string | null; upgradeRequest?: number | null;
  accessStarts: string; currentPeriodEnd: string; endedAt: string | null; payments: MemberPayment[];
}

const LIVE = ["active", "trialing", "past_due"];

type SubscriptionDetails = Omit<MemberSubscription, "payments">;

/** The adult's latest subscription. */
async function subscriptionDetails(db: SupabaseClient, adult: Pick<AccessUser, "id">, which?: string | { intent: string }): Promise<SubscriptionDetails | null> {
  const subs = await db.from("billing_subscriptions")
    .select("id,user_id,intent_id,provider_subscription,plan,checkout_plan,upgrade_invoice,upgrade_request_id,status,cancel_at_period_end,access_starts,current_period_end,ended_at,created_at")
    .eq("user_id", adult.id);
  if (subs.error || !Array.isArray(subs.data)) throw new Error("membership_unavailable");
  const rows = subs.data.filter((row) => row.user_id === adult.id && (!which || (typeof which === "string" ? row.id === which : row.intent_id === which.intent)))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const row = rows[0];
  if (!row) return null;
  if (!isPlan(row.plan)) throw new Error("membership_unavailable");
  return {
    id: row.id, userId: row.user_id, intentId: row.intent_id, providerSubscription: row.provider_subscription, plan: row.plan, status: row.status,
    checkoutPlan: row.checkout_plan ?? row.plan, upgradeInvoice: row.upgrade_invoice ?? null,
    upgradeRequest: row.upgrade_request_id ?? null,
    cancelAtPeriodEnd: row.cancel_at_period_end === true, accessStarts: row.access_starts, currentPeriodEnd: row.current_period_end,
    endedAt: row.ended_at ?? null,
  };
}

/** A binding exists only once checkout has verified the payment, even before the first invoice fills in paid_at. */
export async function hasSubscription(db: SupabaseClient, adult: Pick<AccessUser, "id">): Promise<boolean> {
  return await subscriptionDetails(db, adult) !== null;
}

/** The adult's latest subscription, or the one named (by its id or the purchase that began it), with its payments, newest first. Null when there is none. Read errors throw. */
export async function memberSubscription(db: SupabaseClient, adult: Pick<AccessUser, "id">, which?: string | { intent: string }): Promise<MemberSubscription | null> {
  const sub = await subscriptionDetails(db, adult, which);
  if (!sub) return null;
  const pays = await db.from("kwn_payment_dates")
    .select("subscription_id,invoice_id,payment_id,amount_pence,renewal,paid_at,period_end,refunded,cancel_info_at,payment_plan,contract_made,renewed_at,dispatched_at,info_duty_met,info_corrected_at").eq("subscription_id", sub.id);
  if (pays.error || !Array.isArray(pays.data)) throw new Error("membership_unavailable");
  return {
    ...sub,
    payments: pays.data.filter((p) => p.subscription_id === sub.id).map((p) => ({
      invoice: p.invoice_id, paymentId: p.payment_id, amountPence: p.amount_pence, renewal: p.renewal === true,
      contractMade: p.contract_made, plan: p.payment_plan ?? sub.plan, upgrade: p.invoice_id === sub.upgradeInvoice, renewedAt: p.renewed_at,
      dispatchedAt: p.dispatched_at, infoDutyMet: p.info_duty_met, infoCorrectedAt: p.info_corrected_at ?? null,
      paidAt: p.paid_at, periodEnd: p.period_end, refunded: p.refunded === true, cancelInfoAt: p.cancel_info_at ?? null,
    })).sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt)),
  };
}

/** Memberships this adult had before their latest one, with their payments, newest first. Read errors throw. */
export async function pastMemberships(db: SupabaseClient, adult: Pick<AccessUser, "id">, latest: string): Promise<MemberSubscription[]> {
  const rows = await db.from("billing_subscriptions").select("id,user_id,created_at").eq("user_id", adult.id);
  if (rows.error || !Array.isArray(rows.data)) throw new Error("membership_unavailable");
  const older = rows.data.filter(row => row.user_id === adult.id && row.id !== latest)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return (await Promise.all(older.map(row => memberSubscription(db, adult, row.id)))).filter(sub => sub !== null);
}

export { endDateWords as ukDay } from "../membership";

export function paymentPeriod(payment: MemberPayment) {
  return { paidAt: new Date(payment.paidAt), renewal: payment.renewal, refunded: payment.refunded,
    contractMade: payment.contractMade ? new Date(payment.contractMade) : undefined, plan: payment.plan, upgrade: payment.upgrade,
    renewedAt: payment.renewedAt ? new Date(payment.renewedAt) : undefined, infoDutyMet: payment.infoDutyMet,
    correctedAt: payment.infoCorrectedAt == null ? payment.infoCorrectedAt : new Date(payment.infoCorrectedAt),
    dispatchedAt: payment.dispatchedAt == null ? payment.dispatchedAt : new Date(payment.dispatchedAt),
    cancelInfoAt: payment.cancelInfoAt ? new Date(payment.cancelInfoAt) : null };
}

/** Which right, if any, lets this payment be refunded now, and until when. */
export function paymentRefund(payment: MemberPayment, now = new Date()) {
  return refundWindow(paymentPeriod(payment), now);
}

async function liveSubscription(config: StripeConfig, sub: MemberSubscription, fetcher: typeof fetch) {
  const provider = modeObject(await stripeRequest(config, `/v1/subscriptions/${sub.providerSubscription}`, undefined, undefined, fetcher),
    "subscription", config);
  if (provider.id !== sub.providerSubscription) throw new Error("stripe_subscription");
  return provider;
}

function endedFor(provider: Record<string, unknown>, marker: string): boolean {
  return provider.status === "canceled" && object(provider.cancellation_details ?? {}).comment === marker;
}

async function cancelImmediately(config: StripeConfig, id: string, marker: string, fetcher: typeof fetch) {
  const query = new URLSearchParams({ "cancellation_details[comment]": marker });
  const ended = modeObject(await stripeRequest(config, `/v1/subscriptions/${id}?${query}`, undefined, undefined, fetcher, "DELETE"),
    "subscription", config);
  if (ended.id !== id || ended.status !== "canceled") throw new Error("stripe_subscription");
  return ended;
}

// Keep the original end date on a retry, even when our webhook hasn't arrived yet.
function providerTime(seconds: unknown, fallback: string): string {
  const date = new Date(typeof seconds === "number" ? seconds * 1000 : NaN);
  return Number.isFinite(date.getTime()) ? date.toISOString() : fallback;
}

const END_NOW = "kws-end-now";

/**
 * Stripe's own page for the failed renewal, where the adult can pay with another card. Asked for afresh each time,
 * because these addresses expire. The card used becomes the one for later renewals: the old one is still on the
 * subscription, and without this the next renewal would fail too.
 */
export async function failedRenewalPage(db: SupabaseClient, config: StripeConfig, sub: MemberSubscription, fetcher: typeof fetch = fetch): Promise<string> {
  const provider = await liveSubscription(config, sub, fetcher);
  if (sub.endedAt || provider.status !== "past_due" || provider.ended_at !== null) throw new Error("membership_not_past_due");
  const id = providerId(provider.latest_invoice, "in");
  // Only ever one bill at a time. With an older one also open, the new card could be charged for a month already gone.
  const open = await openInvoices(config, sub.providerSubscription, fetcher);
  if (open.length !== 1 || open[0] !== id) throw new Error("stripe_invoice");
  const invoice = await payableRenewal(id, config, db, fetcher);
  if (typeof invoice.hosted_invoice_url !== "string") throw new Error("stripe_invoice");
  const url = new URL(invoice.hosted_invoice_url);
  if (url.origin !== "https://invoice.stripe.com" || url.username || url.password || !url.pathname.startsWith("/i/")) throw new Error("stripe_url");
  const saved = modeObject(await stripeRequest(config, `/v1/subscriptions/${sub.providerSubscription}`,
    new URLSearchParams({ "payment_settings[save_default_payment_method]": "on_subscription" }), undefined, fetcher), "subscription", config);
  if (saved.id !== sub.providerSubscription || object(saved.payment_settings ?? {}).save_default_payment_method !== "on_subscription") throw new Error("stripe_subscription");
  return url.href;
}

export function canEndNow(status: string) {
  return ["past_due", "paused", "unpaid", "incomplete"].includes(status);
}

/**
 * True when a live membership's paid period was over at this moment and Stripe has started the next one, so its payment is
 * due or being taken. The same rule as kws_renewal_owed (supabase/migrations/kws_buying_fixes.sql).
 */
export function renewalOwed(sub: MemberSubscription, at = new Date()): boolean {
  const until = Math.max(...sub.payments.filter((p) => Date.parse(p.paidAt) <= +at).map((p) => Date.parse(p.periodEnd)));
  return !sub.endedAt && LIVE.includes(sub.status) && Number.isFinite(until) && until <= +at &&
    (!sub.cancelAtPeriodEnd || Date.parse(sub.currentPeriodEnd) > until);
}

/** When the renewal being ended began, while its own 14 days run. Its payment may have been taken before we heard of it. */
function renewalStart(sub: MemberSubscription, at: Date): Date | null {
  const start = Math.max(...sub.payments.map((p) => Date.parse(p.periodEnd)).filter((end) => end <= +at));
  return Number.isFinite(start) && at < commercialRefundEnds(new Date(start)) ? new Date(start) : null;
}

/** Only the scheduler can retry a queued end-now after the failed renewal has been collected. */
export async function endNow(db: SupabaseClient, config: StripeConfig, sub: MemberSubscription, notifiedAt: Date,
  fetcher: typeof fetch = fetch, attempt: "initial" | "recovery" = "initial"): Promise<string> {
  const owed = renewalOwed(sub, notifiedAt);
  const eligible = (canEndNow(sub.status) || owed) && !sub.endedAt;
  if (attempt !== "recovery" && !eligible && sub.status !== "canceled") throw new Error("membership_not_past_due");
  // Ending a renewal gives back its payment too, even one taken moments before the request.
  const startedAt = new Date(renewalStart(sub, notifiedAt) ?? notifiedAt);
  startedAt.setUTCMilliseconds(0); // Stripe dates captures to the second. Include the starting second.
  let provider = await liveSubscription(config, sub, fetcher);
  const id = sub.providerSubscription;
  if (attempt !== "recovery") {
    const accepted = endNowCutoff(provider);
    if (accepted) startedAt.setTime(accepted.getTime());
    else if (!eligible || !(provider.status === sub.status || (owed && LIVE.includes(String(provider.status)))) || provider.ended_at !== null) throw new Error("membership_not_past_due");
  }
  if (provider.status !== "canceled" && provider.status !== "incomplete_expired") {
    provider = await cancelImmediately(config, id, `${END_NOW}:${Math.floor(startedAt.getTime() / 1000)}`, fetcher);
  }
  await voidOpenInvoices(config, id, fetcher);
  // Anything recorded here is there for endingRefunds to see.
  if (!await settleEndNow(id, startedAt, new Set(sub.payments.map((p) => p.paymentId)), (invoice) => recordPaidInvoice(invoice, config, db, fetcher),
    config, db, fetcher)) throw new Error("stripe_refund_pending");
  return providerTime(provider.ended_at, sub.endedAt ?? startedAt.toISOString());
}

/** Check for an unfinished void even after the webhook. A redirect can also beat that webhook. */
export function needsEndNowCheck(sub: MemberSubscription, result?: string): boolean {
  return sub.status === "canceled" || ((canEndNow(sub.status) || renewalOwed(sub)) && (result === "ended" || result === "held"));
}

/** A redirect alone cannot confirm that the unpaid renewal was cleared. */
export async function endNowProgress(db: SupabaseClient, config: StripeConfig, sub: MemberSubscription, fetcher: typeof fetch = fetch) {
  const cutoff = endNowCutoff(await liveSubscription(config, sub, fetcher));
  if (!cutoff) return null;
  if ((await openInvoices(config, sub.providerSubscription, fetcher)).length) return "pending";
  return (await unrefundedSince(sub.providerSubscription, cutoff, config, db, fetcher)) ? "pending" : "complete";
}

/**
 * One-step cancel (cancel = true) or undo (cancel = false): the membership runs to the end of the
 * paid period and then stops, or carries on renewing. Setting the same value twice is harmless.
 */
export async function setRenewal(config: StripeConfig, sub: MemberSubscription, cancel: boolean,
  fetcher: typeof fetch = fetch, attempt: "initial" | "recovery" = "initial") {
  const provider = await liveSubscription(config, sub, fetcher);
  // A queued stop can outlive the subscription. Recovery still has to reconcile later charges.
  if (cancel && attempt === "recovery" && provider.status === "canceled") return null;
  // past_due is still running (Stripe is retrying a failed renewal), so it can be cancelled or resumed too.
  if (!LIVE.includes(String(provider.status)) || provider.ended_at !== null) throw new Error("membership_not_live");
  const updated = provider.cancel_at_period_end === cancel ? provider : modeObject(await stripeRequest(config, `/v1/subscriptions/${sub.providerSubscription}`,
    new URLSearchParams({ cancel_at_period_end: String(cancel) }), undefined, fetcher), "subscription", config);
  if (updated.id !== sub.providerSubscription || updated.cancel_at_period_end !== cancel) throw new Error("stripe_subscription");
  return { endsAt: providerTime(updated.cancel_at, sub.currentPeriodEnd), pastDue: updated.status === "past_due",
    cancelledAt: typeof updated.canceled_at === "number" ? updated.canceled_at : null };
}

/**
 * What Stripe already holds for the request the adult has just made. Our own record follows by webhook, usually a
 * few seconds behind the redirect, and an adult who has just cancelled must not be told nothing happened. The
 * redirect only says what to check: nothing changes unless Stripe's record agrees. For display only.
 * A refund is checked for the one payment the redirect names, never for whichever was refunded.
 */
export async function settledAtStripe(config: StripeConfig, sub: MemberSubscription, result: string | undefined,
  fetcher: typeof fetch = fetch, invoice?: string): Promise<MemberSubscription> {
  if (sub.endedAt || !LIVE.includes(sub.status)) return sub;
  if (result === "cancelled" || result === "resumed") {
    // Always ask. A cancel and an undo pressed together can leave our record behind Stripe either way.
    const provider = await liveSubscription(config, sub, fetcher);
    return LIVE.includes(String(provider.status)) && provider.ended_at === null && typeof provider.cancel_at_period_end === "boolean"
      ? { ...sub, cancelAtPeriodEnd: provider.cancel_at_period_end } : sub;
  }
  const payment = sub.payments.find((p) => p.invoice === invoice);
  // A Plus refund can leave Family running, so only the verified webhook settles that one.
  if (result !== "refunded" || !payment || payment.refunded || payment.invoice === sub.upgradeInvoice) return sub;
  const provider = await liveSubscription(config, sub, fetcher);
  if (!endedFor(provider, `kws-refund:${payment.paymentId}`)) return sub;
  const query = new URLSearchParams({ payment_intent: payment.paymentId, limit: "100" });
  const returned = list(await stripeRequest(config, `/v1/refunds?${query}`, undefined, undefined, fetcher))
    .filter((r) => r.object === "refund" && r.payment_intent === payment.paymentId && r.status === "succeeded" && r.currency === "gbp")
    .reduce((sum, r) => sum + Number(r.amount), 0);
  if (returned !== payment.amountPence) return sub;
  return { ...sub, status: "canceled", endedAt: providerTime(provider.ended_at, new Date().toISOString()),
    payments: sub.payments.map((p) => p === payment ? { ...p, refunded: true } : p) };
}

/**
 * The other payments that go back with this one. Cancelling inside the legal period cancels the whole contract, or the
 * renewal, so every payment made under it since is owed back as well. A Family Plus upgrade is refunded on its own, because
 * the Family membership may carry on.
 */
export function refundedTogether(sub: MemberSubscription, payment: MemberPayment, now = new Date()): MemberPayment[] {
  const { statutory } = paymentRefund(payment, now);
  if (payment.invoice === sub.upgradeInvoice || !statutory || now >= statutory) return [];
  return sub.payments.filter((p) => p.invoice !== payment.invoice && !p.refunded && Date.parse(p.paidAt) >= Date.parse(payment.paidAt));
}

/**
 * Full refund of one payment, with any refundedTogether, which ends the membership straight away (terms section 6). The
 * subscription is ended first so no renewal can be charged meanwhile, then the payment is refunded
 * in full. Both steps are safe to repeat: an ended subscription is left alone, and refundPayment
 * never asks twice for money that has gone back or is on its way.
 */
export async function refundAndEnd(db: SupabaseClient, config: StripeConfig, sub: MemberSubscription, payment: MemberPayment,
  now = new Date(), fetcher: typeof fetch = fetch): Promise<boolean> {
  if (!sub.payments.some((p) => p.invoice === payment.invoice && p.paymentId === payment.paymentId)) throw new Error("payment_unknown");
  const provider = await liveSubscription(config, sub, fetcher);
  // The accepted request is recorded at Stripe on the ending itself, before any money moves. A retry of
  // an accepted request (ended for this payment's refund) may finish after the window has closed.
  const marker = `kws-refund:${payment.paymentId}`;
  const accepted = endedFor(provider, marker);
  if (!accepted && !paymentRefund(payment, now).right) throw new Error("refund_window_ended");
  if (provider.status !== "canceled") await cancelImmediately(config, sub.providerSubscription, marker, fetcher);
  // The others first: once this one is on record as refunded, a retry has nothing left to look at.
  let complete = true; let held: Error | null = null;
  for (const other of refundedTogether(sub, payment, now)) {
    try { if (!await refundPayment(other.paymentId, other.amountPence, config, db, fetcher)) complete = false; }
    catch (error) {
      // These are already on the support list (kws_refund_holds), so they don't hold up the payment asked for.
      if (!(error instanceof Error) || !["stripe_refund_failed", "stripe_refused", "stripe_partial_refund_held"].includes(error.message)) throw error;
      held = error;
    }
  }
  if (!await refundPayment(payment.paymentId, payment.amountPence, config, db, fetcher)) complete = false;
  if (held) throw held;
  return complete;
}

/**
 * The payments that go back when somebody ends their membership now: every one still inside its time to
 * cancel, because asking for that is a clear cancellation (terms section 6). Oldest first. A Family Plus upgrade as well: its refund gives
 * Family time back only while the Family payment could still be refunded, and then that one is here too.
 */
export function deletionRefunds(sub: MemberSubscription, now: Date): MemberPayment[] {
  return sub.payments.filter((p) => paymentRefund(p, now).right).reverse();
}

/**
 * Stores a refund request for each payment deletionRefunds names, dated by the request to end the membership, before that request is
 * finished (kwe_end_refunds). Read again after Stripe was asked, so a payment we only just heard of counts too. The notices job pays them,
 * and a deletion waits until it has (roll-158 Q02 J01-1, J01-2).
 */
export async function endingRefunds(db: SupabaseClient, sub: MemberSubscription, request_key: string, notifiedAt: Date): Promise<void> {
  const latest = sub.userId ? await memberSubscription(db, { id: sub.userId }, sub.id) : null;
  if (!latest) throw new Error("membership_unavailable");
  const refunds = deletionRefunds(latest, notifiedAt).map((p) => p.invoice);
  if (!refunds.length) return;
  const { data, error } = await db.rpc("kwe_end_refunds", { request_key, refunds });
  if (error || data !== true) throw new Error("cancellation_unavailable");
}

/**
 * This membership's refund requests. `open`: not finished, or finished in the last hour, before our record of the payment shows it.
 * `ending`: a request to end it now isn't finished, so its refunds may not be stored yet, even once Stripe has ended it.
 */
export async function refundsAsked(db: SupabaseClient, adult: string, sub: MemberSubscription, now = new Date()): Promise<{ ending: boolean; refunds: { invoice: string; open: boolean }[] }> {
  const { data, error } = await db.from("notice_acknowledgements").select("subscription_id,action,invoice_id,completed_at,resumed_at").eq("user_id", adult);
  if (error || !Array.isArray(data)) throw new Error("billing_unavailable");
  const own = data.filter((row) => row.subscription_id === sub.id && !row.resumed_at);
  return { ending: own.some((row) => row.action === "end-now" && !row.completed_at),
    refunds: own.filter((row) => row.action === "refund" && sub.payments.some((p) => p.invoice === row.invoice_id && !p.refunded))
      .map((row) => ({ invoice: row.invoice_id, open: !row.completed_at || +now - Date.parse(row.completed_at) < 3_600_000 })) };
}

/** True when our records hold this adult's own refund request for this payment, and Stripe has accepted it. */
export async function refundRequested(db: SupabaseClient, adult: string, invoice: string): Promise<boolean> {
  const { data, error } = await db.from("notice_acknowledgements").select("action,completed_at").eq("user_id", adult).eq("invoice_id", invoice);
  if (error || !data) throw new Error("billing_unavailable");
  return data.some((row) => row.action === "refund" && !!row.completed_at);
}

/** True while this membership's own upgrade was asked for in the last hour and its payment is not recorded yet. */
export async function upgradeRequested(db: SupabaseClient, sub: MemberSubscription, now = new Date()): Promise<boolean> {
  if (!sub.upgradeRequest || sub.upgradeInvoice) return false;
  const { data, error } = await db.from("kws_start_requests").select("requested_at").eq("id", sub.upgradeRequest).maybeSingle();
  if (error) throw new Error("billing_unavailable");
  return !!data && +now - Date.parse(data.requested_at) < 3_600_000;
}
