import React from "react";
import styles from "../../member.module.css";
import { syncLive } from "../../../lib/legal";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAdultSession } from "../../../lib/auth/session";
import { getDb } from "../../../lib/db";
import { ERASURE_COOKIE, deletionState, freshForDeletion, readReceipt, receiptHash } from "../../../lib/account-erasure";
import { canEndNow, memberSubscription, paymentRefund, refundsAsked, ukDay } from "../../../lib/billing/membership-account";
import { membershipState, subscriptionThatCounts } from "../../../lib/billing/membership-state";
import { deletionRollback } from "../../../lib/release";
import { SUBSCRIPTION_BILLING_READY } from "../../../lib/checkout";
import { offersAllowed } from "../../../lib/billing/offers";
import { brand } from "../../../lib/brand";
import { DELETED_COPIES, DELETION_COPIES, SHARED_COPIES } from "../../../lib/deletion-copies";
import { APPLE_RETENTION, PAYMENT_RETENTION } from "../../../lib/payment-retention";
import { AdultField } from "../../../components/household/AdultField";
import { AdultPage } from "../../../components/household/AdultPage";
import { adultTag } from "../../../lib/household/adult-tag";
import { ScheduledDeletion } from "../ScheduledDeletion";
import { GIFT_CODE_CHECK, GIFT_DELETED, GIFT_UNCHECKED, unusedGift } from "../../../lib/billing/gift";
import { stripeConfig } from "../../../lib/billing/fulfilment";
import { appleWaiting } from "../../../lib/billing/apple/standing";
import { appleStore } from "../../../lib/billing/apple/store";
import { claimSignedOff } from "../../../lib/trust/claims";

export const dynamic = "force-dynamic";
export const metadata = { title: "Delete your KeepWise account" };

const support = <a href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>;
// Google Play needs this page to name the app the account belongs to.
// Apple doesn't want another phone system named in its app (roll-112 Q03 J01-11), so the first line goes once the second is approved.
const covers = () => <p>{claimSignedOff("CLM-400-356") ? "This deletes your account for the KeepWise app and keepwise.uk." : "This deletes your account for the KeepWise app on iPhone and Android and for keepwise.uk."}</p>;
const removed = <p>Deletion permanently removes your sign-in account, account email address and any households, questionnaires and plans we hold for you alone. Support emails you sent us and records held by our payment provider are handled separately under our privacy notice.</p>;
/** Straight after the general line, which is only about payments made on our website. */
const AppleKeeps = () => appleStore() !== null && claimSignedOff("CLM-400-351") && <p>{APPLE_RETENTION}</p>;
const explanation = <>
  {removed}
  <p>{PAYMENT_RETENTION}</p><AppleKeeps />
  <p>{DELETION_COPIES}</p>
</>;
const finishing = <p role="status">We are finishing your cancellation. Try again in a few minutes. <Link prefetch={false} href="/account/delete">Check again</Link></p>;
const confirm = (adult?: string) => <form action="/auth/delete-account" method="post">{adult && <AdultField id={adult} />}
  <p><label><input type="checkbox" name="confirm" value="delete" required /> I understand and want to permanently delete my account.</label></p>
  <button className="button button-primary" type="submit">Permanently delete my account</button>
</form>;

/** CLM-400-120: deleting now, beside deleting at the end of the paid period. Apple asks for both (Astra roll-46 Q04 J01-1). */
const DELETE_NOW = {
  heading: "Or start deleting your account now",
  // The refunds are real: deletionRefunds, endNow and renewalStart, lib/billing/membership-account.ts.
  refunds: "If you end your membership and delete your account now, we automatically refund recent membership payments, as explained below. Otherwise, deleting your account does not refund membership payments. Request any other membership refund first.",
  effect: "Once cancellation is complete, everyone covered by your membership loses access for the rest of the paid period. We automatically refund the whole of any payment for your current membership that is still in its cancellation period. That is normally 14 days from your first payment, a renewal or an upgrade, and sometimes longer. You do not need to ask. Check whether you can get any other refund, such as for an earlier membership, and ask for it before deleting your account. Your legal rights are unchanged.",
  after: "We’ll email you a record of your cancellation request. Come back to this page to check whether cancellation has finished and confirm deletion. If you do not come back, we normally delete your account within a day of our payment provider confirming that your membership has ended. It takes longer if another payment or refund is still being settled. If deletion has not finished, follow the instructions here or contact support.",
  agree: "I understand. End my membership and permanently delete my account.",
  button: "End my membership and start account deletion",
};
/** CLM-400-398: the same refunds for someone whose renewal failed (roll-158 Q02 J01-2). The earlier line (CLM-1004) shows until this one is approved. */
const END_FAILED = {
  refunds: "If you end your membership here, we automatically refund recent membership payments, as explained below. Deleting your account does not refund any other membership payment. Request any other membership refund first.",
  effect: "Ending now stops access and cancels outstanding invoices. We automatically refund the whole of any payment for your current membership that is still in its cancellation period. That is normally 14 days from your first payment, a renewal or an upgrade, and sometimes longer. You do not need to ask. Once billing is settled, confirm deletion here.",
};
/** CLM-400-397: instead of any line that says deleting refunds nothing, or that invites them to ask again (roll-158 Q02 J01-3). */
const REFUNDING = "We are processing your membership refund. You do not need to ask for it again.";
/** CLM-400-321: a gift refund still to come holds only the deletion itself (Astra roll-80 Q11 J01-1). */
const GIFT_REFUND = "We are waiting for the refund of a gift you cancelled. We can delete your account once our payment provider confirms that refund.";
/** About membership payments alone: a gift can be refunded when the account goes, as its own lines say (roll-107 CLM-400-211). */
const noRefund = <p>{claimSignedOff("CLM-400-355") ? "Deleting your account does not refund membership payments. Request any membership refund first."
  : "Deleting your account does not give you a refund. Request any refund first."}</p>;
/** CLM-400-321 is still waiting: only what is certain, and never that a membership is being cancelled (roll-106 Q07 J01-3). */
const giftClosing = <p role="status">Refund awaiting confirmation. Your gift is closed. <Link prefetch={false} href="/account/delete">Check again</Link></p>;
/** CLM-400-121: only once memberships can be bought through Apple. Apple alone can stop those payments. */
const appleHere = () => process.env.KEEPWISE_APPLE_IAP === "1" || appleStore() !== null;
const appleBilling = () => appleHere() && claimSignedOff("CLM-400-121") && <p>If you pay for KeepWise through Apple, deleting your account does not stop Apple charging you. Cancel your subscription with Apple as well: <a href="https://apps.apple.com/account/subscriptions">open your Apple subscriptions</a>.</p>;
/** CLM-400-358: only while a purchase of theirs may still go through (roll-113 H05 J01-5). It never holds the deletion. */
const APPLE_WAITING = "You started an Apple purchase that may still be waiting for approval. If it goes through after you delete your account, Apple can still charge you, but it won’t open a membership. You can wait until you know the result, or ask the person approving it to decline. If you’re charged after deleting your account, email us.";
/** CLM-400-359: when we couldn't check, and nothing at all would hide a charge (roll-120 Q03 J01-5). */
const APPLE_UNCHECKED = "If you started an Apple purchase that is still waiting for approval, it could still go through after you delete your account. Apple can then charge you, but it won’t open a membership. You can wait until you know the result, or ask the person approving it to decline. If you’re charged after deleting your account, email us.";

async function membershipOptions(session: Awaited<ReturnType<typeof getAdultSession>>, state?: string) {
  if (session.status !== "authenticated") return confirm(); // Previously accepted receipt only.
  const adult = session.user.id;
  const db = getDb();
  if (!db) throw new Error("unavailable");
  const [sub, queue, gift, waiting] = await Promise.all([memberSubscription(db, session.user), deletionState(db, session.user.id),
    // Only a warning, so a list that can't be read never stops anyone deleting their account.
    claimSignedOff("CLM-400-174") ? unusedGift(db, session.user.id, stripeConfig()?.mode ?? "live") : "no",
    appleHere() && claimSignedOff("CLM-400-358") ? appleWaiting(db, adult).catch(() => "unknown" as const) : null]);
  const giftPage = gift !== "no" && SUBSCRIPTION_BILLING_READY && await offersAllowed();
  const membership = membershipState(session.user, subscriptionThatCounts(session.user, sub), { own: true });
  const immediate = sub && !sub.endedAt && canEndNow(sub.status);
  const running = sub && !sub.endedAt && ["active", "trialing"].includes(sub.status);
  // Its email about the ending names an unpaid renewal until CLM-400-123 is approved, so the two go together.
  const now = running && ["CLM-400-120", "CLM-400-123"].every(claimSignedOff) ? <form action="/auth/delete-account" method="post"><AdultField id={adult} />
    <h3>{DELETE_NOW.heading}</h3>
    <p>{DELETE_NOW.effect}</p>
    <p>{DELETE_NOW.after}</p>
    <input type="hidden" name="period" value={sub.currentPeriodEnd} />
    <p><label><input type="checkbox" required name="confirm" value="delete-now" /> {DELETE_NOW.agree}</label></p>
    <button className="button button-secondary" type="submit">{DELETE_NOW.button}</button>
  </form> : null;
  // Only what is stored counts, never the web address. A payment already asked for isn't offered again.
  const asked = sub ? await refundsAsked(db, adult, sub) : { ending: false, refunds: [] };
  const refunding = asked.refunds.some(refund => refund.open);
  const settling = asked.ending || (!!sub && !sub.endedAt && queue.ending); // Their refunds are stored before the ending is finished.
  const eligible = sub?.payments.some(payment => paymentRefund(payment).right && !asked.refunds.some(refund => refund.invoice === payment.invoice));
  const fresh = freshForDeletion(session.signedInAt);
  const giftWaits = queue.giftOnly && claimSignedOff("CLM-400-321");
  const finishingNow = (queue.pending && !queue.giftOnly) || (!!sub && !sub.endedAt && queue.ending);
  return <>
    {refunding ? claimSignedOff("CLM-400-397") && <p role="status">{REFUNDING}</p>
      : settling ? null
      : now && fresh && !finishingNow ? <p>{DELETE_NOW.refunds}</p>
      : immediate && fresh && !finishingNow && claimSignedOff("CLM-400-398") ? <p>{END_FAILED.refunds}</p> : noRefund}
    {waiting && waiting !== "unknown" && <p role="status">{APPLE_WAITING}</p>}
    {waiting === "unknown" && claimSignedOff("CLM-400-359") && <p role="status">{APPLE_UNCHECKED}</p>}
    <h2>Your membership</h2>
    {immediate ? <p>{sub.status === "past_due" ? "Your renewal payment failed (past due)." : `Your membership is ${sub.status}.`}</p>
      : running ? <p>{sub.cancelAtPeriodEnd ? "Your membership will not renew." : queue.due ? "We are checking that renewal has stopped." : "Your membership is set to renew."} Your current period ends on {ukDay(sub.currentPeriodEnd)}.</p>
      : <p>{membership.message || "You have no membership of your own."}</p>}
    {eligible && !settling && <p>You have a payment within the 14-day refund window or an extension. You can <Link prefetch={false} href="/account">ask for a refund</Link> now. A refund can end your membership straight away. It does not delete your account: that is a separate step.</p>}
    {["refunded", "kept", "both"].includes(gift) && <p role="status">You bought a gift that has not been used. If you delete your account, you can no longer save its confirmation, download its code or ask for its refund from your gift page.{gift !== "kept" && claimSignedOff("CLM-400-211") && ` ${GIFT_DELETED}`}{gift !== "refunded" && claimSignedOff("CLM-400-320") && ` ${GIFT_CODE_CHECK}`}{giftPage && <> <Link prefetch={false} data-kw-buy href="/gift">Open your gift page</Link></>}</p>}
    {gift === "unknown" && claimSignedOff("CLM-400-212") && <p role="status">{GIFT_UNCHECKED}{giftPage && <> <Link prefetch={false} data-kw-buy href="/gift">Open your gift page</Link></>}</p>}
    {state === "cancelled" && !queue.due && <p role="status">There is no scheduled deletion for your account.</p>}
    {queue.due && <ScheduledDeletion due={queue.due} adult={adult} />}
    {giftWaits && <p role="status">{GIFT_REFUND}</p>}
    {finishingNow ? finishing
      : !fresh ? <p><Link prefetch={false} href="/sign-in?next=/account/delete">Sign in again</Link> to review and confirm deletion within ten minutes.</p>
      : immediate ? <form action="/auth/delete-account" method="post"><AdultField id={adult} />
        <p>{claimSignedOff("CLM-400-398") ? END_FAILED.effect : "Ending now stops access and cancels outstanding invoices. This does not refund earlier payments. Once billing is settled, confirm deletion here."}</p>
        <button className="button button-primary" type="submit" name="confirm" value="end-now">End my membership now and continue</button>
      </form>
      : queue.due && running ? now
      : running ? <><form action="/auth/delete-account" method="post"><AdultField id={adult} />
        <p>{!sub.cancelAtPeriodEnd && "This stops renewal. "}You keep access for the rest of your paid period. You can cancel scheduled deletion in Account until it runs.</p>
        <input type="hidden" name="period" value={sub.currentPeriodEnd} />
        <label><input type="checkbox" required name="confirm" value="queue" /> I understand deletion is permanent.</label>
        <button className="button button-primary" type="submit">Delete my account when my membership ends on {ukDay(sub.currentPeriodEnd)}</button>
      </form>{now}</>
      : queue.giftOnly ? !giftWaits && giftClosing
      : <><p>Access ends straight away. We don’t send a separate email about the deletion. If your membership is ending too, we email you a record of that.</p>{confirm(adult)}</>}
  </>;
}

// How we check who is asking: docs/launch/SUPPORT_DRILL.md. mobile/www/account-deletion.html says the same.
const CHECKED_BY_EMAIL = "If you cannot sign in, contact us from an email address that is safe for you to use. Tell us if anyone else can read your account email. We will agree a safe way to check that the account is yours before we contact that address or delete anything. Do not send us passwords, sign-in codes or details about children.";

const FREE_ANY_TIME = "You can delete a free account at any time. Deleting it ends your free membership too. If you have a paid subscription, this page explains when deletion can finish. If you cannot sign in, we can help you by email.";

export default async function DeleteAccountPage({ searchParams }: { searchParams?: Promise<{ state?: string }> }) {
  if (deletionRollback()) return <main className="container narrow">
    <h1>Delete your KeepWise account</h1>{covers()}<p>Sign-in is paused. To request account deletion, email {support}.</p><p>{CHECKED_BY_EMAIL}</p>{explanation}{appleBilling()}
  </main>;
  const state = (await searchParams)?.state;
  const session = await getAdultSession();
  const receipt = readReceipt((await cookies()).get(ERASURE_COOKIE)?.value)?.receipt;
  const job = receipt
    ? await getDb()?.from("kwe_erasure_jobs").select("subject").eq("receipt_hash", receiptHash(receipt)).maybeSingle() : null;
  const validReceipt = !!job?.data && !job.error;
  const done = validReceipt && job?.data?.subject === null && session.status === "absent";
  // Only this address clears the plans saved here, and only after deletion was confirmed in this browser
  // (components/household/BrowserBoundary.tsx), so never say they were cleared anywhere else.
  if (done && state !== "done") redirect("/account/delete?state=done");
  const content = <main className={`kw-backdrop ${styles.screen}`}>
  <div className="container narrow"><div className="kw-glass">
    <h1 className="page-title">{done ? "Your account has been deleted" : "Delete your KeepWise account"}</h1>
    {!done && covers()}
    {done ? <><p>You are signed out. Your access has ended.</p><p>{DELETED_COPIES}</p><Link href="/">Return home</Link></> :
      session.status !== "authenticated" && !validReceipt ? <>
        <p><Link prefetch={false} href="/sign-in?next=/account/delete">Sign in</Link> to delete your own account.</p>
        <p>Enter the code from your email on the sign-in page, then review what will be removed and confirm deletion.</p>
        <p>{CHECKED_BY_EMAIL} {support}</p>
        {explanation}
        {appleBilling()}
        <p>{FREE_ANY_TIME}</p>
      </> : <>
        {removed}
        <p>This cannot be undone. {DELETION_COPIES}</p>
        {syncLive() && <p>{SHARED_COPIES}</p>}
        <p>{PAYMENT_RETENTION}</p><AppleKeeps />
        {session.status !== "authenticated" && noRefund}
        {appleBilling()}
        {state === "payment" && <p role="status">We cannot yet confirm that an unfinished checkout has ended without payment. Nothing has changed. If a payment is in progress, wait for its result, then try again. If you left checkout or it failed, retry here so we can check its status again. If this continues, <a href={`mailto:${brand.supportEmail}`}>contact support</a> for help resolving the checkout before deleting your account.</p>}
        {state === "membership" && <p role="status">Nothing has been deleted. Check your options below. You can also <Link prefetch={false} href="/account">cancel your renewal or ask for a refund</Link> if eligible.</p>}
        {state === "held" && <p role="status">We could not confirm the change. Check the details below or contact {support}.</p>}
        {state === "retry" && <p role="status">Deletion has not finished. Your access may already have ended. Please retry here to finish deleting your sign-in account.</p>}
        {await membershipOptions(session, state).catch(() => <>{noRefund}<p role="alert">We could not check your membership. Please reload or contact {support}.</p></>)}
        <p>Need help? Email {support}.</p>
        <p><Link prefetch={false} href="/library">Return to member area</Link></p>
      </>}
  </div></div></main>;
  // The finished page says this browser is signed out, so it shows only once the browser check has found nobody here.
  return session.status === "authenticated" || done
    ? <AdultPage owner={session.status === "authenticated" ? adultTag(session.user.id) : ""}>{content}</AdultPage> : content;
}
