import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { getAdultSession } from "../../lib/auth/session";
import { getDb } from "../../lib/db";
import { accountPurchases, refundEligible, type AccountPurchase } from "../../lib/billing/account";
import { localBillingRequest, localBillingUrl } from "../../lib/billing/local";
import { legal } from "../../lib/legal";
import { accessOpen, endDateWords } from "../../lib/membership";
import { followingRenewal } from "../../lib/notices/templates";
import { MONTHLY_REMINDERS, YEARLY_REMINDERS } from "../../lib/notices/schedule";
import { gbp, gbpPence, plans } from "../../lib/pricing";
import { upgradeAvailable, upgradeQuote } from "../../lib/billing/upgrade";
import { START_NOW_FIELD, startNowWording } from "../../lib/checkout";
import { stripeConfig } from "../../lib/billing/fulfilment";
import { memberSubscription, renewalState, ukDay, paymentRefund, endNowProgress, type MemberSubscription } from "../../lib/billing/membership-account";
import { BrowserPrivacy } from "./BrowserPrivacy";
import { syncDisclosed } from "../../lib/sync/switch";
import { householdBrowsers } from "../../lib/sync/leave";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your account" };
const date = (value: string) => new Date(value).toISOString().slice(0, 10);
/** The refund deadline as a person reads it: the last UK day for cooling-off, the exact UK time otherwise. */
function refundDeadline(until: Date): string {
  return `the end of ${ukDay(new Date(until.getTime() - 1))} (UK time)`;
}
const RESULTS: Record<string, string> = {
  upgrading: "We are checking your upgrade payment. Reload your account in a moment. You do not need to pay again.",
  "plus-refund": "We have requested your Family Plus refund. Reload your account to check your Family access.",
  cancelled: "Done. Your membership will not renew. It stays open until the end of the period you have paid for, and you can undo this until then.",
  resumed: "Done. Your membership will renew as before.",
  left: "Done. This account has left every shared household and its browsers are no longer listed on our server. The other adults keep their copy of the shared plan. The plan and keys stay on each of your browsers until you stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site's data there.",
  refunded: "Done. Your refund is on its way to the card you paid with and your membership has ended. Refunds usually take 5 to 10 working days to arrive.",
};

const PLUS_REFUND = "A full refund ends Plus. Family returns only if its own refund window is still open, and only until the original paid period ends. It will not renew.";
type EndProgress = Awaited<ReturnType<typeof endNowProgress>>;
function Upgrade({ sub, now }: { sub: MemberSubscription; now: Date }) {
  const quote = upgradeQuote(sub, now);
  if (!quote || !upgradeAvailable(stripeConfig(), now)) return null;
  const start = startNowWording(now);
  const price = gbpPence(plans["plus-year"].pence);
  return <form data-kw-buy action="/api/account/membership" method="post">
    <h3>Upgrade to KeepWise Family Plus</h3>
    <p>Your new year starts today. We deduct the unused days on your Family payment.</p>
    <p>{price} less {gbpPence(quote.credit)} credit. Pay {gbpPence(quote.due)} today. It renews automatically on {ukDay(followingRenewal(now, false))} at {price} a year unless you cancel from your account. {YEARLY_REMINDERS}</p>
    <p>{PLUS_REFUND}</p>
    <input type="hidden" name="action" value="upgrade" />
    <input type="hidden" name="quote" value={quote.token} />
    <label><input type="checkbox" required name={START_NOW_FIELD} value={start.version} /> {start.label}</label>
    <button className="button button-primary" type="submit">Pay {gbpPence(quote.due)} and upgrade</button>
  </form>;
}

function Membership({ sub, progress, canUpgrade }: { sub: MemberSubscription; progress: EndProgress; canUpgrade: boolean }) {
  const renewal = renewalState(sub);
  const state = progress ? "ended" : renewal.kind;
  const now = new Date();
  return <article className="card" style={{ marginBottom: 24, overflowWrap: "anywhere" }} data-membership={state}>
    <h2>{plans[sub.plan].name}</h2>
    {Date.parse(sub.accessStarts) > now.getTime() && state !== "ended" && <p>Your membership opens on {ukDay(sub.accessStarts)}.</p>}
    {state === "past_due" && <>
      <p>{renewal.message} Choose “End now” to end your membership straight away and cancel the unpaid renewal.</p>
      <form action="/api/account/membership" method="post"><input type="hidden" name="action" value="end-now" />
        <button className="button button-primary" type="submit">End now</button></form>
      <p>{renewal.control?.value === "resume" ? "You have stopped future renewals." : "“Cancel renewal” only stops future renewals."} We may still take the payment already due.</p>
    </>}
    {state === "renews" && <p>{renewal.message} {plans[sub.plan].interval === "month" ? MONTHLY_REMINDERS : YEARLY_REMINDERS}</p>}
    {state === "covered" && <p>{renewal.message}</p>}
    {state === "renews" && canUpgrade && <Upgrade sub={sub} now={now} />}
    {state === "ends" && <p>{renewal.message}</p>}
    {!progress && renewal.control && <form action="/api/account/membership" method="post">
      <input type="hidden" name="action" value={renewal.control.value} />
      <button className="button button-secondary" type="submit">{renewal.control.label}</button>
    </form>}
    {state === "renews" && <p>Cancelling takes one step. Your membership stays open until {ukDay(sub.currentPeriodEnd)} and then stops. Nothing more is charged.</p>}
    {state === "ended" && <p>{renewal.kind === "ended" ? renewal.message : "Your membership has ended."}</p>}
    {progress === "complete" && <p role="status">Nothing more will be taken for this membership.</p>}
    {progress === "pending" && <form action="/api/account/membership" method="post">
      <p role="alert">Your renewal payment is still due. Finish cancelling it now.</p>
      <input type="hidden" name="action" value="end-now" />
      <button className="button button-primary" type="submit">Finish cancelling payment</button>
    </form>}
    <p><Link href={`/account/receipt?purchase=${sub.intentId}`}>View and print your first receipt</Link></p>
    <h3>Payments</h3>
    {sub.payments.length === 0 && <p>No payment is confirmed yet.</p>}
    <ul>{sub.payments.map((payment) => {
      const refund = paymentRefund(payment, now);
      // A refund you asked for in time ends the membership first; if the money step then failed, you can
      // finish it here after the deadline (the server checks Stripe's record of your request).
      const ended = sub.endedAt ? Date.parse(sub.endedAt) : NaN;
      const unfinished = !payment.refunded && !refund.right && state === "ended" && Number.isFinite(ended) &&
        ended >= Date.parse(payment.paidAt) && paymentRefund(payment, new Date(ended)).right !== null;
      return <li key={payment.invoice}>
        <p>{gbpPence(payment.amountPence)} on {ukDay(payment.paidAt)}{payment.invoice === sub.upgradeInvoice ? ", Family Plus upgrade" : payment.renewal ? ", renewal" : `, first ${plans[sub.checkoutPlan ?? sub.plan].interval}`}. {payment.refunded ? "Refunded." : ""}</p>
        {refund.right && refund.until && <form action="/api/account/membership" method="post">
          <input type="hidden" name="action" value="refund" /><input type="hidden" name="invoice" value={payment.invoice} />
          <p>You can cancel and have this payment back in full until {refundDeadline(refund.until)}, the end of your 14 days to cancel. {payment.invoice === sub.upgradeInvoice ? PLUS_REFUND : "A refund ends your membership straight away."}</p>
          <button className="button button-secondary" type="submit">Refund this payment</button>
        </form>}
        {unfinished && <form action="/api/account/membership" method="post">
          <input type="hidden" name="action" value="refund" /><input type="hidden" name="invoice" value={payment.invoice} />
          <p>Your membership ended while this payment could still be refunded. If you asked for that refund and it has not arrived, finish it here.</p>
          <button className="button button-secondary" type="submit">Finish my refund</button>
        </form>}
      </li>;
    })}</ul>
  </article>;
}
export default async function AccountPage(props: { searchParams?: Promise<{ result?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await getAdultSession();
  if (session.status !== "authenticated") redirect("/sign-in");
  let purchases: AccountPurchase[] = []; let unavailable = false; let membership: MemberSubscription | null = null;
  let progress: EndProgress = null;
  try {
    const db = getDb(); if (!db) throw new Error("unavailable");
    [purchases, membership] = await Promise.all([accountPurchases(db, session.user), memberSubscription(db, session.user)]);
    // The membership's own checkout intent is shown in the membership card, not as a one-off purchase.
    if (membership) purchases = purchases.filter((p) => p.id !== membership!.intentId);
    // Check for an unfinished void even after the cancellation webhook. A redirect can also beat that webhook.
    if (membership && (membership.status === "canceled" ||
        (membership.status === "past_due" && (searchParams?.result === "ended" || searchParams?.result === "held")))) {
      const config = stripeConfig();
      if (config) progress = await endNowProgress(config, membership);
    }
  }
  catch { unavailable = true; }
  // Any browser of this adult still registered in a shared household: always leavable, live or paused.
  let browsers = 0;
  if (syncDisclosed()) { const db = getDb(); if (db) browsers = await householdBrowsers(db, session.user.id).catch(() => -1); }
  // "Left" is only confirmed when the server shows no browsers left for this account now.
  const leftUnconfirmed = searchParams?.result === "left" && browsers !== 0;
  const local = Boolean(localBillingUrl());
  const endsAt = session.user.accessEndsAt;
  let accessNote: string | null = null;
  if (session.user.viaHousehold) {
    // Shared through the household: the paying adult's renewal, cancel and refund controls are theirs alone.
    accessNote = renewalState(null, session.user).message;
  } else if (session.user.hasPaidPurchase && !membership) {
    if (endsAt == null) accessNote = "Your library access has no set end date.";
    // The session uses the Unix epoch to deny access when the payment time cannot be read.
    else if (!(Date.parse(endsAt) > 0)) accessNote = "We could not confirm the end date for your library access.";
    else accessNote = accessOpen(endsAt)
      ? `Your library access runs until ${endDateWords(endsAt)}.`
      : `Your library access ended on ${endDateWords(endsAt)}.`;
  }
  return <><SiteHeader /><main><section className="section"><div className="container narrow">
    <h1 className="page-title">Your account</h1><p>Signed in as {session.user.email}.</p>
    {searchParams?.result && RESULTS[searchParams.result] && !leftUnconfirmed && <p role="status">{RESULTS[searchParams.result]}</p>}
    {(unavailable || searchParams?.result === "held" || leftUnconfirmed || (searchParams?.result === "ended" && !progress)) && <p role="status">We could not confirm this request. No success is recorded here. Reload your account before trying again.</p>}
    <p><Link href="/library">Open your membership</Link></p>
    <p><Link href="/library/emails">Choose your emails</Link></p>
    {membership && <Membership sub={membership} progress={progress}
      canUpgrade={!unavailable && !session.user.viaHousehold && session.user.isCurrent && session.user.hasPaidPurchase && searchParams?.result !== "upgrading"} />}
    {!unavailable && !membership && purchases.length === 0 && !(session.user.viaHousehold && endsAt && accessOpen(endsAt)) && <p>No purchase is recorded.<span data-kw-buy> <Link href="/checkout/system">See the membership</Link>.</span></p>}
    {await Promise.all(purchases.map(async purchase => {
      let status = purchase.refunded ? "confirmed" : "none";
      let refundUnavailable = false;
      if (local && purchase.paid_at && !purchase.refunded) {
        try { status = await localBillingRequest("status", session.user.id, purchase.id); }
        catch { refundUnavailable = true; }
      }
      return <article className="card" key={purchase.id} style={{ marginBottom: 24, overflowWrap: "anywhere" }}>
        <h2>{membership?.intentId === purchase.id ? plans[membership.plan].name : purchase.tier === "system" ? "Household membership" : "Renewal"}</h2>
        <p>{gbp(purchase.amount_pence / 100)} {purchase.currency}</p>
        <p>Purchase reference: {purchase.id}</p>
        {purchase.paid_at ? <><p><Link href={`/account/receipt?purchase=${purchase.id}`}>View and print receipt</Link></p><p>Paid: {date(purchase.paid_at)}. Stored paid-through date: {date(purchase.period_end)}.</p>
          {purchase.refunded && <p>Refund confirmed. This purchase no longer grants membership access.</p>}
          {status === "pending" && <p role="status">Your refund request has been submitted and is pending. Membership closes when the refund is confirmed.</p>}
          {refundUnavailable && <p role="status">Refund status is unavailable. Reload before trying again.</p>}
          {local && !refundUnavailable && !purchase.refunded && (status === "pending" || refundEligible(purchase)) &&
            <form action="/api/account/refund" method="post"><input type="hidden" name="purchase" value={purchase.id} /><input type="hidden" name="action" value={status === "pending" ? "confirm" : "request"} />
              <p>Local rehearsal only. No real money is returned. A full refund closes this membership.</p>
              <button className="button button-secondary" type="submit">{status === "pending" ? "Confirm fictional refund" : "Request fictional full refund"}</button>
            </form>}
          {local && !purchase.refunded && !refundEligible(purchase) && status !== "pending" && <p>The 14-day self-service refund window has ended.</p>}
          {!local && <p>Self-service provider refunds are not enabled in this candidate. Payment questions: {legal.supportEmail}.</p>}
        </> : <><p>Payment has not been confirmed. Access has not been granted.</p>{local && <form action="/api/billing/local" method="post">
          <input type="hidden" name="action" value="pay" /><button className="button button-primary">Complete fictional payment</button>
        </form>}</>}
      </article>;
    }))}
    {accessNote && <>
      <h2>Renewal and expiry</h2>
      <p>{accessNote}</p>
    </>}
    {browsers > 0 && <>
      <h2>Shared household</h2>
      <p>This account has {browsers === 1 ? "a browser" : `${browsers} browsers`} in a shared household plan. You can leave from here at any time, even without the browser you joined with. Nobody is emailed, but the other adults will see that you left, and they keep their copy of the shared plan.</p>
      <form action="/api/account/household" method="post"><input type="hidden" name="action" value="leave" />
        <button className="button button-secondary" type="submit">Leave shared households</button></form>
    </>}
    <h2>Privacy controls</h2>
    <p><a href="/api/account/export">Download account and purchase details</a>. This contains your email and purchase records only.</p>
    <p>Your household answers and plan stay in your browser. <Link href="/plan">Open your plan</Link> to download or clear your answers. Keep a copy before clearing browser data.</p>
    <BrowserPrivacy />
    <p>For account correction or deletion, contact {legal.supportEmail}. Account deletion is not automated here: required payment and audit records must be retained separately. No deletion request has been submitted by viewing this page.</p>
    <form action="/auth/sign-out" method="post"><button className="button button-secondary">Sign out</button></form>
  </div></section></main><SiteFooter /></>;
}
