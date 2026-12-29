import { headers } from "next/headers";
import React from "react";
import { claimSignedOff } from "../../lib/trust/claims";
import styles from "../member.module.css";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { getAdultSession } from "../../lib/auth/session";
import { DOWNLOAD_AGAIN, PAY_FRESH_SECONDS, recentlyProved } from "../../lib/auth/renewal";
import { getDb } from "../../lib/db";
import { foundingEnds, giftCoversAccess } from "../../lib/billing/founding";
import { START_NOW_FIELD, GIFT_SALES_READY, SUBSCRIPTION_BILLING_READY, upgradeStartWording } from "../../lib/checkout";
import { accountPurchases, refundEligible, type AccountPurchase } from "../../lib/billing/account";
import { localBillingRequest, localBillingUrl } from "../../lib/billing/local";
import { salesOpen } from "../../lib/sales-open";
import { inStoreApp } from "../../lib/billing/offers";
import { paymentsHere } from "../../lib/billing/available";
import { purchaseDetails } from "../../lib/billing/standing";
import { servedPath } from "../../lib/release";
import { brand } from "../../lib/brand";
import { membershipState, refundDeadline, refundMessage, renewalMarker, RENEWAL_TOO_LATE, unpaidMessage, type MembershipState } from "../../lib/billing/membership-state";
import { MONTHLY_BILLING } from "../../lib/offer";
import { monthlyReminders, yearlyReminders } from "../../lib/notices/schedule";
import { gbp, gbpPence, plans } from "../../lib/pricing";
import { followingRenewal } from "../../lib/billing/subscription";
import { upgradeAvailable, upgradeQuote } from "../../lib/billing/upgrade";
import { stripeConfig } from "../../lib/billing/fulfilment";
import { memberSubscription, pastMemberships, needsEndNowCheck, settledAtStripe, ukDay, paymentRefund, endNowProgress, refundRequested, refundedTogether, renewalOwed, upgradeRequested, type MemberSubscription } from "../../lib/billing/membership-account";
import { OFFLINE_NOTICE } from "../../lib/household/offline-copy";
import { appOfflineEnabled } from "../../lib/pwa/app-offline";
import { ScheduledDeletion } from "./ScheduledDeletion";
import { deletionState } from "../../lib/account-erasure";
import { BrowserPrivacy } from "./BrowserPrivacy";
import { CLEARING_WARNING } from "../../lib/deletion-copies";
import { syncDisclosed } from "../../lib/sync/switch";
import { householdBrowsers } from "../../lib/sync/leave";
import { AdultField } from "../../components/household/AdultField";
import { AdultPage } from "../../components/household/AdultPage";
import { AbuseFirst } from "../../components/sync/AbuseFirst";
import { APPLE_PAYWALL_PATH, isIosStoreApp } from "../../lib/apple-iap/config";
import { applePaywallCopy, appleRecoveryCopy } from "../../lib/apple-iap/copy";
import { appleRecoveryOn, reviewPurchaseOn } from "../../lib/apple-iap/review";
import { APPLE_MEMBERSHIP_LINK, appleOfferTo } from "../../lib/apple-iap/link";
import { isReviewPurchaser } from "../../lib/auth/reviewer";
import { adultTag } from "../../lib/household/adult-tag";
import { APPLE_ACCOUNT, APPLE_MANAGE, APPLE_REFUND, appleLine, appleLinesReady, appleStanding, appleTwiceReady, type AppleStanding } from "../../lib/billing/apple/standing";
import { appleStore } from "../../lib/billing/apple/store";
import { APPLE_RETENTION } from "../../lib/payment-retention";
import AppSaveLink from "../../components/AppSaveLink";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your account" };

const PLUS_REFUND = "A full refund of what you paid to upgrade ends Plus. Family returns only if, when the refund goes through, your original Family payment is still within its refund window, hasn’t been refunded and still covers you. Family then runs to its original end date without renewing. Otherwise your membership ends.";
const [unconfirmedBefore, unconfirmedAfter] = "We couldn’t confirm what happened. If you asked to cancel or for a refund, this message doesn’t confirm that we received your request. If a deadline is close, email us now and keep a copy.".split("email us");
type EndProgress = Awaited<ReturnType<typeof endNowProgress>>;
function Upgrade({ sub, now }: { sub: MemberSubscription; now: Date }) {
  const quote = upgradeQuote(sub, now);
  if (!quote || !upgradeAvailable(stripeConfig(), now)) return null;
  const start = upgradeStartWording(now);
  const price = gbpPence(plans["plus-year"].pence);
  return <form data-kw-buy action="/api/account/membership" method="post">
    <h3>Upgrade to KeepWise Family Plus</h3>
    <p>Your Plus year starts on the date shown on your paid upgrade invoice. We deduct the value of the unused days on your current Family payment, counting from the day of this quote.</p>
    <p>{price} less {gbpPence(quote.credit)} credit. Pay {gbpPence(quote.due)} today. It renews automatically on {ukDay(followingRenewal(now, false))} at {price} a year unless you cancel from your account. {yearlyReminders()}</p>
    <p>{PLUS_REFUND}</p>
    <input type="hidden" name="action" value="upgrade" />
    <input type="hidden" name="quote" value={quote.token} />
    <label><input type="checkbox" required name={START_NOW_FIELD} value={start.version} /> {start.label}</label>
    <button className="button button-primary" type="submit">Pay {gbpPence(quote.due)} and upgrade</button>
  </form>;
}

function Membership({ sub, state, progress, canUpgrade, queued, storeApp, payments }: {
  queued: boolean; sub: MemberSubscription; state: MembershipState; progress: EndProgress; canUpgrade: boolean; storeApp: boolean; payments: boolean;
}) {
  const renews = state.kind === "active" && state.source === "automatic";
  const now = new Date();
  const payable = sub.status === "past_due" && state.kind === "past_due" && !queued && !storeApp;
  const collecting = !progress && state.kind !== "past_due" && renewalOwed(sub, now);
  // A page left open must never act on a membership bought since (app/api/account/membership/route.ts).
  const named = <input type="hidden" name="membership" value={sub.id} />;
  return <article className="kw-glass" data-membership={renewalMarker(state)} data-membership-state={state.kind}>
    <h2>{plans[sub.plan].name}</h2>
    {state.kind === "unpaid" && <p>{unpaidMessage()}</p>}
    {state.message && !renews && state.kind !== "past_due" && <p>{state.message}</p>}
    {payable && payments && <>
      <p>To keep your membership, pay with another card. It opens again once the payment goes through.{state.control?.value === "cancel" && " We then use that card for your later renewals."}</p>
      <form action="/api/account/membership" method="post" data-kw-buy><input type="hidden" name="action" value="pay" />{named}
        <button className="button button-primary" type="submit">Pay with another card</button></form>
    </>}
    {payable && !payments && claimSignedOff("CLM-400-081") &&
      <p>You can’t make a payment on this page right now. Stripe may still try to take the renewal payment again. You can still cancel your membership.</p>}
    {(state.kind === "past_due" || collecting) && <>
      {state.kind === "past_due" && state.paused ? <>{state.message && <p>{state.message}</p>}</>
        : <p>{state.kind === "past_due" && `${state.message} `}Choose “End now” to end your membership straight away and cancel the unpaid renewal.</p>}
      <form action="/api/account/membership" method="post"><input type="hidden" name="action" value="end-now" />{named}
        <button className="button button-secondary" type="submit">End now</button></form>
      {state.kind === "past_due" && state.control && <p>{state.control.value === "resume" ? "You have stopped future renewals." : "“Cancel renewal” only stops future renewals."} We may still take the payment already due.</p>}
    </>}
    {renews && <p data-kw-commitment>{state.message} {plans[sub.plan].interval === "month" ? monthlyReminders() : yearlyReminders()}</p>}
    {renews && sub.plan === "family-month" && <p>{MONTHLY_BILLING}</p>}
    {renews && canUpgrade && !storeApp && payments && <Upgrade sub={sub} now={now} />}
    {/* A deletion on its way has asked for renewal to stop, but until Stripe confirms it the adult can still stop it here. */}
    {state.control && (state.control.value === "cancel" || (!queued && !storeApp && payments)) && <form action="/api/account/membership" method="post">
      <input type="hidden" name="action" value={state.control.value} />{named}
      <button className="button button-secondary" type="submit">{state.control.label}</button>
    </form>}
    {renews && <p>Cancelling renewal takes one step. Your membership stays open until {ukDay(state.date)}, with no further renewal charge.{sub.payments.some(payment => !payment.refunded && paymentRefund(payment, now).right) && " To cancel your purchase and get money back, use “Refund this payment” below."}</p>}
    {progress === "complete" && <p role="status">Nothing more will be taken for this membership.</p>}
    {progress === "pending" && <form action="/api/account/membership" method="post">
      <p role="alert">Your renewal payment is still due. Finish cancelling it now.</p>
      <input type="hidden" name="action" value="end-now" />{named}
      <button className="button button-primary" type="submit">Finish cancelling payment</button>
    </form>}
    {sub.payments.some(payment => !payment.renewal) && <p><Link prefetch={false} href={`/account/receipt?purchase=${sub.intentId}`}>View and print your first receipt</Link></p>}
    {sub.payments.length > 0 && <h3>Payments</h3>}
    <ul>{sub.payments.map((payment) => {
      // Once the upgrade is refunded, Family carries on alone and there is no Plus payment left to mention.
      const plus = sub.plan === "plus-year" ? sub.payments.find(p => p.invoice === sub.upgradeInvoice && !p.refunded) : undefined;
      const refund = paymentRefund(payment, now);
      // A refund you asked for in time ends the membership first; if the money step then failed, you can
      // finish it here after the deadline (the server checks Stripe's record of your request).
      const over = state.kind === "ended" || state.kind === "refunded";
      const ended = sub.endedAt ? Date.parse(sub.endedAt) : NaN;
      const unfinished = !payment.refunded && !refund.right && over && Number.isFinite(ended) &&
        ended >= Date.parse(payment.paidAt) && paymentRefund(payment, new Date(ended)).right !== null;
      return <li key={payment.invoice}>
        <p>{storeApp ? "Paid" : gbpPence(payment.amountPence)} on {ukDay(payment.paidAt)}{payment.invoice === sub.upgradeInvoice ? ", Family Plus upgrade" : payment.renewal ? ", renewal" : `, first ${plans[sub.checkoutPlan ?? sub.plan].interval}`}. {payment.refunded ? "Refunded." : ""}</p>
        {/* With no record that the cancellation details arrived, the legal date is only the longest it could be: say less.
            The refund deadline below is never earlier. */}
        {!payment.refunded && refund.statutory && payment.cancelInfoAt && <p>Legal cancellation deadline – {refundDeadline(refund.statutory)}.</p>}
        {!payment.refunded && (!refund.right || !payment.cancelInfoAt) && <p>{refundMessage(payment)}</p>}
        {refund.right && refund.until && <form action="/api/account/membership" method="post">
          <input type="hidden" name="action" value="refund" /><input type="hidden" name="invoice" value={payment.invoice} />
          <p>{payment.cancelInfoAt && <>You can cancel and get this payment back in full until {refundDeadline(refund.until)}. </>}{payment.invoice === sub.upgradeInvoice ? PLUS_REFUND
            : refundedTogether(sub, payment, now).length ? (claimSignedOff("CLM-400-101") ? over ? "We also refund every payment for it made since this one." : "Cancelling ends your membership straight away, including Family Plus if you have it. We also refund every payment for it made since this one." : over ? "" : "A refund ends your membership straight away.")
            : plus && Date.parse(payment.paidAt) < Date.parse(plus.paidAt) ? (over ? "This refunds your Family payment only. Your Family Plus payment is listed separately." : "A refund ends your membership straight away, including Family Plus. It does not refund your Family Plus payment, which is listed separately.") : over ? "" : "A refund ends your membership straight away."}</p>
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
export default async function AccountPage(props: { searchParams?: Promise<{ result?: string; invoice?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await getAdultSession();
  if (session.status !== "authenticated") redirect(searchParams?.result === "still-signed-in" ? "/sign-in?reason=still-signed-in&next=/account" : "/sign-in?next=/account");
  let purchases: AccountPurchase[] = []; let unavailable = false; let membership: MemberSubscription | null = null;
  let past: MemberSubscription[] = [];
  const deletion = servedPath("/account/delete");
  const accountDb = deletion && getDb();
  const queue = accountDb ? await deletionState(accountDb, session.user.id).catch(() => null) : null;
  let progress: EndProgress = null;
  // False when Stripe could not be asked. Our own record may then be a step behind, so nothing is confirmed.
  let settled = true;
  try {
    const db = getDb(); if (!db) throw new Error("unavailable");
    [purchases, membership] = await Promise.all([accountPurchases(db, session.user), memberSubscription(db, session.user)]);
    if (membership) past = await pastMemberships(db, session.user, membership.id);
    if (membership && needsEndNowCheck(membership, searchParams?.result)) {
      const config = stripeConfig();
      if (config) progress = await endNowProgress(db, config, membership);
    } else if (membership && searchParams?.result) {
      const config = stripeConfig();
      if (config) membership = await settledAtStripe(config, membership, searchParams.result, fetch, searchParams.invoice).catch(() => { settled = false; return membership; });
    }
  }
  catch { unavailable = true; }
  // Any browser of this adult still registered in a shared household: always leavable, live or paused.
  // -1: not known, so nothing is said about them.
  let browsers = -1;
  // The lookup failed while sharing is disclosed: the way to leave stays, with a line saying we couldn't check (Astra roll-93
  // Q03 J01-10). Leaving checks the database itself.
  let householdUnknown = false;
  // A Founding Families grant is free and invited, and is shown in its own words, never as a gift or a purchase.
  let founding: string | null = null;
  if (session.user.viaGift) { const db = getDb(); if (db) founding = await foundingEnds(db, session.user.id).catch(() => null); }
  if (syncDisclosed()) { const db = getDb(); if (db) browsers = await householdBrowsers(db, session.user.id).catch(() => { householdUnknown = true; return -1; }); }
  // Paid through Apple, even while a free year or someone else's membership is what opens the pages.
  let apple: AppleStanding | null = null;
  if (session.user.viaApple || appleStore()) { const db = getDb(); if (db) apple = await appleStanding(db, session.user.id).catch(() => null); }
  const local = Boolean(localBillingUrl());
  const purchase = purchases.find(p => membership ? p.id === membership.intentId : p.tier === "system");
  const state = membershipState(session.user, membership, { purchase, endedNow: !!progress });
  // The store apps leave past payment amounts out. The renewal price and receipts stay (docs/mobile/README.md).
  const storeApp = await inStoreApp();
  // During the quiet opening buying and restarting a renewal are closed, as in r0m (app/api/account/membership/route.ts).
  const sales = !storeApp && await salesOpen();
  // The same check as the POST behind each button that starts or restarts a charge.
  const payments = !!(await paymentsHere());
  // A covered adult can still manage their own previous subscription. Never borrow the payer's controls.
  const own = membership && state.source === "covered"
    ? membershipState(session.user, membership, { purchase, own: true, endedNow: !!progress }) : state;
  const billing = !unavailable && own.kind === "ended" && getDb();
  // The same check as the other pages, so a new payment still being taken is not followed by an offer to pay again.
  const rejoin = !storeApp && !!billing && (await purchaseDetails(session.user, billing)).rejoin === true;
  // A redirect can be replayed or arrive before the billing webhook. Confirm against this adult's records.
  const result = searchParams?.result;
  const renewable = own.control && membership?.status !== "incomplete" ? membership : null;
  const confirmed = !unavailable && settled && (
    (result === "left" && browsers === 0) ||
    (result === "cancelled" && renewable?.cancelAtPeriodEnd === true) ||
    (result === "resumed" && renewable?.cancelAtPeriodEnd === false) ||
    (result === "refunded" && own.source === "automatic" && own.kind === "refunded" &&
      !!membership?.payments.some(p => p.refunded && p.invoice === searchParams?.invoice))
  );
  const messages: Record<string, string> = {
    cancelled: own.kind === "cancelling" && !storeApp && payments
      ? "Done. Your membership will not renew. It stays open until the end of the period you have paid for, and you can undo this until then."
      : "Done. Your automatic renewal is off.",
    resumed: own.kind === "active" ? "Done. Your membership will renew as before." : "Done. Your automatic renewal is on.",
    left: "Done. This account has left every shared household and its browsers are no longer listed on our server. The other adults keep their copy of the shared plan. The plan and keys stay on each of your browsers until you stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site's data there.",
    refunded: "Done. Your refund is on its way to the card you paid with and your membership has ended. Refunds usually take 5 to 10 working days to arrive.",
  };
  // The address can be reopened or typed, so a refund is only called requested when this adult's own request is on record.
  const refundResult = result === "past-refund" || result === "plus-refund";
  const refundDb = refundResult && !unavailable && searchParams?.invoice ? getDb() : null;
  const refundAsked = !!refundDb && await refundRequested(refundDb, session.user.id, searchParams!.invoice!).catch(() => false);
  const upgradeDb = result === "upgrading" && !unavailable && membership ? getDb() : null;
  const upgradeAsked = !!upgradeDb && await upgradeRequested(upgradeDb, membership!).catch(() => false);
  // Informational only: these promise no outcome.
  const progressNotes: Record<string, string> = {
    ...(upgradeAsked && { upgrading: "We are checking your upgrade payment. Reload your account in a moment. You do not need to pay again." }),
    ...(refundAsked && claimSignedOff("CLM-400-006") && { "past-refund": "We have requested your refund. Refunds usually take 5 to 10 working days to arrive." }),
    ...(renewable?.cancelAtPeriodEnd && claimSignedOff("CLM-400-388") && { "too-late": RENEWAL_TOO_LATE }),
    ...(claimSignedOff("CLM-400-067") && { "pay-held": "We could not open the payment page. If you have just paid, wait a moment and check your account again." }),
    ...(refundAsked && [membership, ...past].some(sub => sub?.upgradeInvoice === searchParams?.invoice) && { "plus-refund": "We have requested your Family Plus refund. Reload your account to check your Family access." }),
  };
  // An upgrade already on record needs no line: the membership below shows it.
  const noteMissing = (refundResult || result === "pay-held" || result === "too-late" || (result === "upgrading" && !membership?.upgradeInvoice)) && !progressNotes[result];
  const unconfirmed = result && Object.prototype.hasOwnProperty.call(messages, result) && !confirmed;
  const earlier = past.map(sub => ({ sub, state: membershipState(session.user, sub, { purchase: purchases.find(p => p.id === sub.intentId), own: true }) }));
  if (membership) purchases = purchases.filter(p => p.id !== membership.intentId && !past.some(sub => sub.intentId === p.id));
  // Apple's reviewer has no other way to the purchase screen while sales are closed (lib/apple-iap/review.ts), on the
  // "never had" and "expired" accounts only.
  const reviewScreen = reviewPurchaseOn() && isReviewPurchaser(session.user.email) && isIosStoreApp((await headers()).get("user-agent")) ? applePaywallCopy()?.heading : null;
  const showApple = apple && appleLinesReady() ? apple : null;
  // In the iPhone app while Apple sales are open, the membership offer below goes to the purchase screen instead of the
  // website's checkout (which the app never shows), for an adult the start route would let buy. Not beside the reviewer's own link.
  const appleOffer = !reviewScreen && !unavailable && await appleOfferTo(session.user);
  // Roll-106 Q07 J01-1, roll-112 Q01 J01-7: the iPhone app always links the screen for its Restore and Manage buttons, in the words of
  // the first of them, whether or not there is anything to buy.
  const restoreScreen = appleRecoveryOn() && isIosStoreApp((await headers()).get("user-agent")) ? appleRecoveryCopy()?.restore : null;
  const accessNote = showApple && state.source === "apple" ? null : state.source === "covered" || (!membership && state.kind !== "refunded") ? state.message : null;
  // Beside both buttons, because either one clears this browser. Hidden until the register has it signed off.
  const clearsHere = claimSignedOff("CLM-400-010") && <p>Signing out here normally clears the plans and progress linked to your account in this browser. Answers saved before signing in may still be here. If clearing fails, use this browser’s site-data settings. To keep your plans, first download a copy under “Saved plans and progress on this browser”. For your first-phone plan, choose “Download my answers” on its page. That file makes the plan again, but not your ticks. On a shared device, a download may not be safe either.{CLEARING_WARNING}</p>;
  return <><SiteHeader storeApp={storeApp} /><AdultPage owner={adultTag(session.user.id)}><main className={`kw-backdrop ${styles.screen}`} data-membership-state={unavailable ? undefined : state.kind}>
  <div className="container narrow">
    <div className={`kw-glass kw-glass--tinted ${styles.intro}`}>
      <h1 className="page-title">Your account</h1><p>Signed in as {session.user.email}.</p>
    </div>
    {searchParams?.result === "still-signed-in" && <div className="memo">
      <p role="alert">We could not sign you out everywhere, so your other devices may still be signed in. Please try again.</p>
      {clearsHere}
      <form action="/auth/sign-out-everywhere" method="post"><AdultField id={session.user.id} /><button className="button button-primary">Sign out everywhere</button></form>
    </div>}
    {confirmed && <p role="status">{messages[result]}</p>}
    {result && Object.prototype.hasOwnProperty.call(progressNotes, result) && <p role="status">{progressNotes[result]}</p>}
    {(unavailable || result === "held" || noteMissing || unconfirmed || (result === "ended" && !progress)) && <p role="status" data-unconfirmed>
      {/* Until the words are approved, the line from /account/delete, so nobody is left with nothing after a request that failed. */}
      {claimSignedOff("CLM-400-014") ? <>{unconfirmedBefore}<a href={`mailto:${brand.supportEmail}`}>email us</a>{unconfirmedAfter}</>
        : <>Need help? Email <a href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>.</>}
      {claimSignedOff("CLM-400-066") && claimSignedOff("CLM-400-102") && <> <Link prefetch={false} href="/account">Check your account again</Link> in a few minutes. Send your cancellation before the deadline, even if we haven’t confirmed your request yet.</>}
    </p>}
    <div className={styles.actions}>
      <p><Link prefetch={false} href="/library">{state.kind === "waiting" && state.source !== "covered" ? "Check your confirmation" : "Open your membership"}</Link></p>
      {(SUBSCRIPTION_BILLING_READY || stripeConfig()) && !storeApp && <p data-kw-buy><Link prefetch={false} href="/gift">{sales && GIFT_SALES_READY ? "Give a membership or use a gift code" : "Gift membership"}</Link></p>}
      <p><Link prefetch={false} href="/library/emails">Choose your emails</Link></p>
    </div>
    {membership && <Membership sub={membership} state={own} progress={progress} storeApp={storeApp} payments={payments}
      queued={!!queue?.due} canUpgrade={!queue?.due && !unavailable && !session.user.viaHousehold && session.user.isCurrent && session.user.hasPaidPurchase && searchParams?.result !== "upgrading"} />}
    {earlier.map(({ sub, state }) => <Membership key={sub.id} sub={sub} state={state} progress={null} storeApp={storeApp} payments={payments} queued={false} canUpgrade={false} />)}
    {reviewScreen && <p><Link prefetch={false} href={APPLE_PAYWALL_PATH}>{reviewScreen}</Link></p>}
    {restoreScreen && <p data-apple-restore><Link prefetch={false} href={APPLE_PAYWALL_PATH}>{restoreScreen}</Link></p>}
    {rejoin && <p data-kw-buy><Link prefetch={false} href="/checkout/system">See the membership</Link></p>}
    {appleOffer && own.kind === "ended" && <p data-apple-offer><Link prefetch={false} href={APPLE_PAYWALL_PATH}>{APPLE_MEMBERSHIP_LINK}</Link></p>}
    {showApple && <article className="kw-glass" data-apple-membership={showApple.status}>
      <h2>{plans[showApple.plan].name}</h2>
      <p>{APPLE_ACCOUNT.paid} {appleLine(showApple)}</p>
      {showApple.twice && appleTwiceReady() && <p role="status">{APPLE_ACCOUNT.twice.split("email us")[0]}<a href={`mailto:${brand.supportEmail}`}>email us</a>.</p>}
      <p><a href={APPLE_MANAGE}>{APPLE_ACCOUNT.manage}</a></p>
      <p><a href={APPLE_REFUND}>{APPLE_ACCOUNT.refund}</a></p>
    </article>}
    {founding && <p>Your free Founding Families year runs until {ukDay(founding)}. It ends by itself and never charges you.</p>}
    {session.user.viaGift && session.user.accessEndsAt && giftCoversAccess(session.user.accessEndsAt, founding) &&
      <p>Your gift covers library access until {ukDay(session.user.accessEndsAt)}. It does not renew.</p>}
    {!unavailable && state.kind === "unpaid" && !membership && !purchases.some(p => p.tier === "gift" && p.paid_at) && <p>{unpaidMessage()}
      {purchases.length === 0 && sales && <span data-kw-buy> <Link prefetch={false} href="/checkout/system">See the membership</Link>.</span>}
      {purchases.length === 0 && appleOffer && <span data-apple-offer> <Link prefetch={false} href={APPLE_PAYWALL_PATH}>{APPLE_MEMBERSHIP_LINK}</Link>.</span>}</p>}
    {await Promise.all(purchases.map(async purchase => {
      if (purchase.tier === "gift") return <article className="card" key={purchase.id}>
        <h2>Gift membership</h2>
        <p>{!storeApp && <>{gbp(purchase.amount_pence / 100)} · </>}{purchase.refunded ? "Refunded" : purchase.paid_at ? "Paid" : "Payment not confirmed"}</p>
        {purchase.paid_at && <p><Link prefetch={false} href={`/account/receipt?purchase=${purchase.id}`}>View and print receipt</Link></p>}
        {/* Shown when buying is closed too: the buyer still needs their code, their record or their refund. */}
        {SUBSCRIPTION_BILLING_READY && !storeApp && !purchase.refunded && <Link prefetch={false} data-kw-buy href="/gift">Manage your gifts</Link>}
      </article>;
      let status = purchase.refunded ? "confirmed" : "none";
      let refundUnavailable = false;
      if (local && purchase.paid_at && !purchase.refunded) {
        try { status = await localBillingRequest("status", session.user.id, purchase.id); }
        catch { refundUnavailable = true; }
      }
      return <article className="card" key={purchase.id}>
        <h2>{purchase.tier === "system" ? "Household membership" : "Renewal"}</h2>
        {!storeApp && <p data-kw-buy={purchase.paid_at ? undefined : true}>{gbp(purchase.amount_pence / 100)} {purchase.currency}</p>}
        <p>Purchase reference: {purchase.id}</p>
        {purchase.paid_at ? <><p><Link prefetch={false} href={`/account/receipt?purchase=${purchase.id}`}>View and print receipt</Link></p><p>Paid: {ukDay(purchase.paid_at)}.{!purchase.plan && ` Stored paid-through date: ${ukDay(purchase.period_end)}.`}</p>
          {!purchase.refunded && !membership && <p>{refundMessage(purchase.paid_at)}</p>}
          {purchase.refunded && <p>Refund confirmed. This purchase no longer grants membership access.</p>}
          {status === "pending" && <p role="status">Your refund request has been submitted and is pending. Membership closes when the refund is confirmed.</p>}
          {refundUnavailable && <p role="status">Refund status is unavailable. Reload before trying again.</p>}
          {local && !refundUnavailable && !purchase.refunded && (status === "pending" || refundEligible(purchase)) &&
            <form action="/api/account/refund" method="post"><input type="hidden" name="purchase" value={purchase.id} /><input type="hidden" name="action" value={status === "pending" ? "confirm" : "request"} />
              <p>Local rehearsal only. No real money is returned. A full refund closes this membership.</p>
              <button className="button button-secondary" type="submit">{status === "pending" ? "Confirm fictional refund" : "Request fictional full refund"}</button>
            </form>}
          {local && !purchase.refunded && !refundEligible(purchase) && status !== "pending" && <p>The 14-day self-service refund window has ended.</p>}
          {!local && <p>Self-service provider refunds are not enabled in this candidate. Payment questions: {brand.supportEmail}.</p>}
        </> : <><p>Payment has not been confirmed. Access has not been granted.</p>{local && state.kind === "unpaid" && <form action="/api/billing/local" method="post" data-kw-buy>
          <input type="hidden" name="action" value="pay" /><button className="button button-primary">Complete fictional payment</button>
        </form>}</>}
      </article>;
    }))}
    {accessNote && <>
      <h2>Renewal and expiry</h2>
      <p>{accessNote}</p>
    </>}
    {(browsers > 0 || householdUnknown) && <>
      <h2>Shared household</h2>
      {browsers > 0 ? <p>This account has {browsers === 1 ? "a browser" : `${browsers} browsers`} in a shared household plan. You can leave from here at any time, even without the browser you joined with. Nobody is emailed, but the other adults will see that you left, and they keep their copy of the shared plan.</p>
        : <p>We couldn’t check whether this account has browsers in a shared household. If it might, you can still leave from here. Nobody is emailed, but the other adults may see that you left. <Link prefetch={false} href="/account">Check again</Link></p>}
      <p>Any access the other adults have through your membership ends straight away, and they may notice. Any access you have through theirs ends too.</p>
      <AbuseFirst id="leave-watched" />
      <form action="/api/account/household" method="post"><AdultField id={session.user.id} /><input type="hidden" name="action" value="leave" />
        <button className="button button-secondary" type="submit">Leave shared households</button></form>
    </>}
    <section className="kw-glass">
      <h2>Privacy controls</h2>
      <h3>Account download</h3>
      <p>{recentlyProved(session.signedInAt, PAY_FRESH_SECONDS) ? <AppSaveLink href="/api/account/export" name="account-purchases.json" type="application/json">Download account and purchase details</AppSaveLink>
        : <Link prefetch={false} href={DOWNLOAD_AGAIN}>Download account and purchase details</Link>} (JSON). The file includes your email, purchases, subscriptions, invoice payments and refunds. Amounts are in pence. {claimSignedOff("CLM-400-094") ? "If you have used a Founding Families invitation, it also includes your free-year record while we still hold it." : "If you have used a Founding Families invitation, it also includes your free-year record."}</p>
      <h3>Saved plans and progress on this browser</h3>
      {/* Never a promise that signing out clears everything (Astra R10 J01-4). The words beside the buttons say what it does. */}
      {claimSignedOff("CLM-400-090") && <p>While you’re signed in, anyone using this browser can see your saved plans and progress. Remove downloaded copies separately.</p>}
      <p>Your household answers and plan stay in your browser. <Link prefetch={false} href="/plan">Open your first-phone plan</Link> to download or clear your four first-phone answers. Downloading copies only the answers on screen. If this tab shows different answers, open your plan in a new tab to download the saved ones separately.{session.user.isCurrent && <> To keep your household plan and progress, download them from <Link prefetch={false} href="/library/household#keep-a-copy">Household</Link>.</>} Keep a copy of each before clearing browser data. On a shared browser, check whose answers are saved before downloading or clearing them.</p>
      <BrowserPrivacy warning={CLEARING_WARNING} />
      <h3>Account correction or deletion</h3>
      {queue?.due && <ScheduledDeletion due={queue.due} adult={session.user.id} />}
      {deletion && !queue && <p>We could not check for scheduled deletion. Please reload this page.</p>}
      {deletion && <p><Link prefetch={false} href="/account/delete">Delete my account</Link></p>}
      <p>Contact <a href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a> to correct or delete your account. No deletion request has been submitted by viewing this page.</p>
      <p>After account deletion we keep payment records, including amounts, dates and provider references. See the <Link href="/privacy">privacy notice</Link> for retention and provider details.</p>
      {appleStore() !== null && claimSignedOff("CLM-400-351") && <p>{APPLE_RETENTION}</p>}
      <p>Remove downloaded files and backups separately on each device, especially if you share it.</p>
      {clearsHere}
      <form action="/auth/sign-out" method="post"><AdultField id={session.user.id} /><button className="button button-secondary">Sign out</button></form>
      <h3>Lost a phone, or signed in on a shared one?</h3>
      {claimSignedOff("CLM-400-070") && <p>This ends your sign-ins on all devices, including this one. Other open pages, even on this device, may still show your information until they check again. It can’t remove plans saved in other browsers, profiles or devices.</p>}
      {appOfflineEnabled() && <p>{OFFLINE_NOTICE.everywhere.wording}</p>}
      {clearsHere}
      <form action="/auth/sign-out-everywhere" method="post"><AdultField id={session.user.id} /><button className="button button-secondary">Sign out everywhere</button></form>
    </section>
  </div></main></AdultPage><SiteFooter /></>;
}
