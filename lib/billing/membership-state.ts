/** Display only. Library access still requires the verified window in lib/access.ts. */
import { claimSignedOff } from "../trust/claims";
import { ownEndsAt, type AccessUser } from "../access";
import { accessOpen, endDateWords, renewalOpen } from "../membership";
import { expectedPence, gbpPence, plans } from "../pricing";
import type { AccountPurchase } from "./account";
import { paymentPeriod, ukDay, type MemberPayment, type MemberSubscription } from "./membership-account";
import { cancelEnds, commercialRefundEnds, RENEWAL_GRACE_DAYS } from "./subscription";

const cancel = { value: "cancel", label: "Cancel renewal" } as const;
const resume = { value: "resume", label: "Keep my membership" } as const;
type Control = typeof cancel | typeof resume;

export type MembershipState = { message: string } & (
  | { kind: "unpaid"; source: "none"; control: null }
  | { kind: "waiting"; source: "automatic"; control: Control | null }
  | { kind: "waiting"; source: "manual" | "covered"; control: null }
  | { kind: "active"; source: "automatic"; control: typeof cancel; amount: string | null; date: string }
  | { kind: "active" | "expired"; source: "manual"; control: null; canRenew: boolean }
  | { kind: "active" | "expired"; source: "covered"; control: null }
  /** Paid through Apple, which alone can renew, cancel or refund it (lib/billing/apple/standing.ts). */
  | { kind: "active"; source: "apple"; control: null }
  | { kind: "ended"; source: "apple"; control: null; endedAt: string | null }
  | { kind: "cancelling"; source: "automatic"; control: typeof resume }
  | { kind: "past_due"; source: "automatic"; control: Control | null; paused?: true }
  | { kind: "ended"; source: "automatic"; control: null; endedAt: string | null }
  | { kind: "expired"; source: "automatic"; control: Control | null }
  | { kind: "refunded"; source: "automatic" | "manual"; control: null }
);

type Purchase = Pick<AccountPurchase, "id" | "paid_at" | "refunded">;
interface Facts {
  purchase?: Purchase;
  /** Billing and receipts always concern the adult's own purchase, even when another adult covers access. */
  own?: boolean;
  endedNow?: boolean;
  now?: number;
}

export const membershipMessages = {
  waiting: "Payment received. Your membership is waiting for confirmation.",
  ended: "Your membership has ended.",
  past_due: "Your renewal payment failed.",
  paused: "Your membership is paused because a payment is outstanding. You can still end your subscription.",
  stopped: "Your membership is paused. You can still end your subscription.",
  collecting: "We’re waiting for confirmation of your renewal payment.",
  collectingOpen: (until: string) => `Your membership stays open until ${until} while we wait.`,
  unconfirmed: "We have not been able to confirm your renewal payment, so this membership is paused. It opens again when the payment goes through.",
};
const { waiting, ended } = membershipMessages;

export function unpaidMessage() {
  return `As of ${ukDay(new Date())}, no payment is recorded and there is no refund deadline.`;
}

export function refundDeadline(until: Date): string {
  return `the end of ${ukDay(new Date(until.getTime() - 1))} (UK time)`;
}

/** Keep the last UK day visible after the refund button closes. One-off payments have
 * no subscription notice and follow the same commercial window as refundEligible. */
export function refundMessage(payment: MemberPayment | string) {
  if (typeof payment !== "string" && payment.refunded) return null;
  const until = typeof payment === "string" ? commercialRefundEnds(new Date(payment)) : cancelEnds(paymentPeriod(payment));
  const pending = typeof payment !== "string" && !payment.cancelInfoAt;
  return `Refund deadline: ${refundDeadline(until)}.${pending ? " We have no record yet that you have your cancellation details. Once you have them, check your account again, as this date can change." : ""}`;
}

function renewalAmount(sub: MemberSubscription): string | null {
  const first = sub.payments.find(p => !p.renewal);
  if (!first || !Number.isSafeInteger(first.amountPence) || first.amountPence <= 0) return null;
  if (!sub.upgradeInvoice) {
    return sub.payments.every(p => p.amountPence === first.amountPence && (!p.plan || p.plan === sub.plan))
      ? gbpPence(first.amountPence) : null;
  }

  // The webhook verifies the full Plus price before applying the Family credit.
  // Only the named upgrade invoice records the net amount.
  const upgrade = sub.payments.find(p => p.invoice === sub.upgradeInvoice);
  const full = expectedPence("plus-year");
  if (sub.plan !== "plus-year" || !first.plan || first.plan === "plus-year" ||
      (sub.checkoutPlan && sub.checkoutPlan !== first.plan) ||
      !upgrade?.renewal || upgrade.plan !== sub.plan || !Number.isSafeInteger(upgrade.amountPence) ||
      upgrade.amountPence <= 0 || upgrade.amountPence > full || full - upgrade.amountPence > first.amountPence) return null;

  const consistent = sub.payments.every(p => {
    if (p.invoice === sub.upgradeInvoice) return p.renewal === upgrade.renewal && p.plan === upgrade.plan && p.amountPence === upgrade.amountPence;
    if (p.plan === first.plan) return p.amountPence === first.amountPence;
    return p.plan === sub.plan && p.renewal && p.amountPence === full;
  });
  return consistent ? gbpPence(full) : null;
}

const paidThroughAppleNow = (adult: AccessUser, now: number) => {
  const end = ownEndsAt(adult);
  return adult.viaApple === true && end !== null && accessOpen(end, now);
};

/** The subscription that says where this adult's own membership stands. A web one that is over says nothing once they pay through
 * Apple: their membership has not ended. The account page still shows the old one, as history. */
export function subscriptionThatCounts(adult: AccessUser, sub: MemberSubscription | null, facts: Facts = {}): MemberSubscription | null {
  return sub && paidThroughAppleNow(adult, facts.now ?? Date.now()) && ["ended", "refunded"].includes(membershipState(adult, sub, { ...facts, own: true }).kind) ? null : sub;
}

/** The session window opens only after confirmation (email or saved copy) and the required start request.
 * A paid invoice without that window must never be treated as either unpaid or already open. */
export function membershipState(adult: AccessUser, sub: MemberSubscription | null, facts: Facts = {}): MembershipState {
  const now = facts.now ?? Date.now();
  if (adult.viaHousehold && !facts.own) {
    const end = adult.accessEndsAt;
    if (!end || !accessOpen(end, now)) return { kind: "expired", source: "covered", control: null,
      message: end && Date.parse(end) > 0 ? `Your household library access ended on ${ukDay(end)}.`
        : "Your library access came from a membership in your household, and it has ended." };
    if (adult.accessStartsAt && Date.parse(adult.accessStartsAt) > now) return {
      kind: "waiting", source: "covered", control: null, message: `Your membership opens on ${ukDay(adult.accessStartsAt)}.` };
    return { kind: "active", source: "covered", control: null,
      message: `Another adult in your household covers your library access until ${endDateWords(end)} unless their membership ends sooner. Leaving the household ends your access.` };
  }

  const purchase = facts.purchase;
  const end = ownEndsAt(adult);
  if (!sub) {
    if (paidThroughAppleNow(adult, now)) return { kind: "active", source: "apple", control: null, message: `Your library access runs until ${endDateWords(end!)}.` };
    if (purchase?.refunded) return { kind: "refunded", source: "manual", control: null, message: ended };
    if (!adult.hasPaidPurchase) return purchase?.paid_at
      ? { kind: "waiting", source: "manual", control: null, message: waiting }
      : { kind: "unpaid", source: "none", control: null, message: "" };
    const open = accessOpen(end, now);
    if (adult.viaApple && end) return { kind: "ended", source: "apple", control: null, endedAt: end, message: `Your membership has ended (${ukDay(end)}).` };
    const message = end == null ? "Your library access has no set end date."
      : !(Date.parse(end) > 0) ? "We could not confirm the end date for your library access."
      : open ? `Your library access runs until ${endDateWords(end)}.` : `Your library access ended on ${endDateWords(end)}.`;
    return { kind: open ? "active" : "expired", source: "manual", control: null, message, canRenew: renewalOpen(end, now) };
  }

  const intent = purchase?.id === sub.intentId ? purchase : null;
  // The Plus refund can leave a paid Family period with no further Stripe renewals. The database puts the plan back to
  // Family either way, so only its recorded cutoff (endedAt) shows whether Family was restored: the Family period end
  // if so, or the refund time if the Family refund right had closed.
  if (!intent?.refunded && !facts.endedNow && sub.upgradeInvoice && sub.status === "canceled" &&
      sub.plan !== "plus-year" && sub.endedAt && accessOpen(sub.endedAt, now) &&
      !sub.payments.some(p => p.invoice !== sub.upgradeInvoice && p.refunded)) {
    // The remaining cover is the paid Family invoice's own period. The recorded cutoff never supplies the date shown.
    const familyEnd = sub.payments.filter(p => p.invoice !== sub.upgradeInvoice && p.plan !== "plus-year" && isPaidInvoice(p))
      .reduce((latest, p) => Math.max(latest, Date.parse(p.periodEnd)), 0);
    if (familyEnd > 0 && accessOpen(new Date(familyEnd).toISOString(), now)) {
      return { kind: "active", source: "manual", control: null, canRenew: false,
        message: `Your Family membership runs until ${ukDay(new Date(familyEnd).toISOString())}. It will not renew.` };
    }
  }
  // Other refunds end the subscription, even before the cancellation webhook arrives.
  if (intent?.refunded || sub.payments.some(p => p.refunded)) return {
    kind: "refunded", source: "automatic", control: null, message: ended };
  // Stripe has stopped asking for the payment but the subscription is still there. It is closed, not over, and can be ended.
  // "paused" can follow a trial with no card on file. It proves no failed payment and no debt, so it never says so.
  if (!facts.endedNow && !sub.endedAt && sub.status === "paused") return {
    kind: "past_due", source: "automatic", control: null, paused: true,
    message: claimSignedOff("CLM-400-192") ? membershipMessages.stopped : "" };
  if (!facts.endedNow && !sub.endedAt && sub.status === "unpaid") return {
    kind: "past_due", source: "automatic", control: null,
    message: claimSignedOff("CLM-400-103") ? membershipMessages.paused : membershipMessages.past_due };
  if (facts.endedNow || sub.endedAt || !["active", "trialing", "past_due", "incomplete"].includes(sub.status)) return {
    kind: "ended", source: "automatic", control: null, endedAt: sub.endedAt,
    message: sub.endedAt ? `Your membership has ended (${ukDay(sub.endedAt)}).` : ended };
  // An earlier membership's window can still be the latest one on record. It ended before this one began, so it says
  // nothing about whether this one has been confirmed.
  const ownEnd = ownEndsAt(adult);
  const confirmed = adult.hasPaidPurchase && (ownEnd === null || !(Date.parse(ownEnd) <= Date.parse(sub.accessStarts)));
  const control = sub.cancelAtPeriodEnd ? resume : cancel;
  // Only verified paid invoices set the renewal window. The adult's own window can come from an
  // earlier purchase or a gift, and the subscription's own window can advance before an invoice is paid.
  const paid = sub.payments.filter(isPaidInvoice);
  const latestEndMs = paid.reduce((latest, p) => Math.max(latest, Date.parse(p.periodEnd)), 0);
  const periodEnd = latestEndMs > 0 ? paid.find(p => Date.parse(p.periodEnd) === latestEndMs)!.periodEnd : null;
  // A failed renewal stays visible until Stripe's own status clears it. Our invoice list cannot tell a
  // stale past_due from a fresh one, so a paid renewal never hides it (this keeps End now available).
  if (sub.status === "past_due") return { kind: "past_due", source: "automatic", control, message: membershipMessages.past_due };
  // Only a verified paid checkout binds a subscription. The first invoice fills in paid_at later.
  if (!periodEnd) return {
    kind: "waiting", source: "automatic", control: sub.status === "incomplete" ? null : control,
    message: intent?.paid_at ? `${waiting} Paid on ${ukDay(intent.paid_at)}. We cannot confirm the refund deadline yet.` : waiting };
  if (!accessOpen(periodEnd, now)) {
    const base = Date.parse(periodEnd) > 0 ? `${ended} Access ended on ${ukDay(periodEnd)}.` : ended;
    // A delayed renewal payment can leave a live subscription with an expired access window: the adult must still
    // be able to stop future charges, so billing controls follow the subscription's status, not the access window.
    const live = sub.status === "active" || sub.status === "trialing";
    const guidance = sub.cancelAtPeriodEnd
      ? "You have stopped future renewals."
      : "“Cancel renewal” stops future renewals at the end of the billing period.";
    // Stripe takes the payment some time after the new period starts. Access stays open meanwhile (kws_renewal_grace.sql).
    // A renewal stopped before it was due has no new period. One stopped afterwards is still being taken.
    if (live && (!sub.cancelAtPeriodEnd || Date.parse(sub.currentPeriodEnd) > Date.parse(periodEnd))) {
      // Never confirmed, so never open: the confirmation comes first.
      if (!confirmed) return { kind: "waiting", source: "automatic", control, message: waiting };
      const collecting = now < Date.parse(periodEnd) + RENEWAL_GRACE_DAYS * 86_400_000;
      // The three days of kws_renewal_grace.sql, so the promise has an end. The last whole day is the one named.
      // A gift can keep the library open for longer, but that is not this membership (roll-107 CLM-400-026).
      const until = Math.min(Date.parse(ownEnd ?? ""), Date.parse(periodEnd) + RENEWAL_GRACE_DAYS * 86_400_000);
      const open = until > now ? ` ${membershipMessages.collectingOpen(ukDay(new Date(until - 1).toISOString()))}` : "";
      return { kind: "expired", source: "automatic", control, message: `Your last paid period ended on ${ukDay(periodEnd)}. ${collecting ? membershipMessages.collecting + open : membershipMessages.unconfirmed} ${guidance} We may still take a payment already due or in progress.` };
    }
    return { kind: "expired", source: "automatic", control: live ? control : null,
      message: live ? `${base} ${guidance} We may still take a payment already due or in progress.` : base };
  }
  const future = Date.parse(sub.accessStarts) > now;
  if (!confirmed || future) return {
    kind: "waiting", source: "automatic", control: sub.status === "incomplete" ? null : control,
    message: future ? `Your membership opens on ${ukDay(sub.accessStarts)}.` : waiting };
  const date = ukDay(periodEnd);
  if (sub.cancelAtPeriodEnd) return { kind: "cancelling", source: "automatic", control: resume,
    message: `Your membership will not renew. It ends on ${date}.` };
  // Same-price renewal follows the paid offer. A missing or conflicting invoice
  // cannot establish the amount, but must never remove the cancellation control.
  const amount = renewalAmount(sub);
  const price = amount ? ` at ${amount} a ${plans[sub.plan].interval}` : "";
  return { kind: "active", source: "automatic", control: cancel, amount, date: periodEnd,
    message: `It renews on ${date}${price} unless you cancel.` };
}

/** Keep the hosted rehearsal's existing renewal selectors stable. */
export function renewalMarker(state: MembershipState) {
  if (state.kind === "refunded") return "ended";
  if (state.kind === "cancelling") return "ends";
  if (state.kind !== "active") return state.kind;
  return state.source === "automatic" ? "renews" : state.source === "manual" ? "one-off" : state.source;
}

/** A recorded invoice has a positive amount, a payment date and a real period end. */
function isRecordedInvoice(payment: MemberPayment): boolean {
  return Number.isSafeInteger(payment.amountPence) && payment.amountPence > 0 &&
    Date.parse(payment.paidAt) > 0 && Date.parse(payment.periodEnd) > 0;
}

/** A paid invoice is a recorded one that has not been refunded. */
function isPaidInvoice(payment: MemberPayment): boolean {
  return !payment.refunded && isRecordedInvoice(payment);
}

/** The first (non-renewal) invoice is the one with the earliest period, whatever the list order. */
function earliestFirstInvoice(payments: MemberPayment[]): MemberPayment | null {
  return payments.filter(p => !p.renewal && Date.parse(p.periodEnd) > 0).reduce<MemberPayment | null>((earliest, p) =>
    !earliest || Date.parse(p.periodEnd) < Date.parse(earliest.periodEnd) ? p : earliest, null);
}

/** A receipt records one payment. Only its own subscription may supply renewal terms, and only
 * the first invoice supplies the verified first period (the intent's calendar year is an estimate). */
export function receiptMembership(adult: AccessUser, purchase: AccountPurchase, sub: MemberSubscription | null | undefined) {
  const mine = sub?.intentId === purchase.id ? sub : null;
  const first = mine ? earliestFirstInvoice(mine.payments.filter(isRecordedInvoice)) ?? undefined : undefined;
  // A refunded manual renewal removes that extension only. The session still owns the base purchase's end.
  const base = purchase.tier === "system" ? purchase : undefined;
  // A prepaid gift is not evidence of the buyer's personal membership.
  const state = purchase.tier === "gift" || sub === undefined || (sub && !mine)
    ? null : membershipState(adult, mine, { purchase: base, own: true });
  const renews = state?.kind === "active" && state.source === "automatic" && !!state.amount && !!mine && !!first &&
    Date.parse(first.periodEnd) === Date.parse(state.date) && Date.parse(mine.currentPeriodEnd) <= Date.parse(first.periodEnd);
  return {
    state,
    plan: mine?.checkoutPlan ?? mine?.plan,
    amountPence: first?.amountPence ?? purchase.amount_pence,
    paidAt: first?.paidAt ?? purchase.paid_at!,
    paidThrough: first?.periodEnd ?? (mine || purchase.plan || sub === undefined || !purchase.paid_at ? null : purchase.period_end),
    refunded: purchase.refunded || first?.refunded === true,
    refund: purchase.refunded ? null : first ? refundMessage(first)
      : sub === null && purchase.paid_at ? refundMessage(purchase.paid_at) : null,
    renews,
    message: mine && !first && state?.kind !== "waiting" && state?.kind !== "expired" ? null : renews ? `Your next payment is ${state.amount}.` : state?.message,
  };
}

/** CLM-400-388. Renewal was switched off when a reminder the next payment needs should have gone (H03 J01-2). */
export const RENEWAL_TOO_LATE = "It’s too late to turn renewal back on before this membership ends, because we could no longer send every reminder we owe you before a payment. Your cancellation still stands, so we won’t take a renewal payment. Your membership stays open until its end date.";
