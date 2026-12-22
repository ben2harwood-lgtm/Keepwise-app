import React from "react";
import styles from "../../member.module.css";
import { syncLive } from "../../../lib/legal";
import Link from "next/link";
import { cookies } from "next/headers";
import { getAdultSession } from "../../../lib/auth/session";
import { getDb } from "../../../lib/db";
import { ERASURE_COOKIE, deletionState, freshForDeletion, receiptHash } from "../../../lib/account-erasure";
import { canEndNow, memberSubscription, paymentRefund, ukDay } from "../../../lib/billing/membership-account";
import { membershipState } from "../../../lib/billing/membership-state";
import { deletionRollback } from "../../../lib/release";
import { brand } from "../../../lib/brand";
import { PAYMENT_RETENTION } from "../../../lib/payment-retention";
import { ScheduledDeletion } from "../ScheduledDeletion";

export const dynamic = "force-dynamic";
export const metadata = { title: "Delete my account" };

const support = <a href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>;
const removed = <p>Deletion permanently removes your sign-in account, account email address and any households, questionnaires and plans we hold for you alone. Support emails you sent us and records held by our payment provider are handled separately under our privacy notice.</p>;
const explanation = <>
  {removed}
  <p>{PAYMENT_RETENTION} Copies saved on your devices stay there.</p>
</>;
const finishing = <p role="status">We are finishing your cancellation. Try again in a few minutes. <Link href="/account/delete">Check again</Link></p>;
const confirm = <form action="/auth/delete-account" method="post">
  <p><label><input type="checkbox" name="confirm" value="delete" required /> I understand and want to permanently delete my account.</label></p>
  <button className="button button-primary" type="submit">Permanently delete my account</button>
</form>;

async function membershipOptions(session: Awaited<ReturnType<typeof getAdultSession>>, state?: string) {
  if (session.status !== "authenticated") return confirm; // Previously accepted receipt only.
  const db = getDb();
  if (!db) throw new Error("unavailable");
  const [sub, queue] = await Promise.all([memberSubscription(db, session.user), deletionState(db, session.user.id)]);
  const membership = membershipState(session.user, sub, { own: true });
  const immediate = sub && !sub.endedAt && canEndNow(sub.status);
  const running = sub && !sub.endedAt && ["active", "trialing"].includes(sub.status);
  const eligible = sub?.payments.some(payment => paymentRefund(payment).right);
  const fresh = freshForDeletion(session.issuedAt);
  return <>
    <h2>Your membership</h2>
    {immediate ? <p>{sub.status === "past_due" ? "Your renewal payment failed (past due)." : `Your membership is ${sub.status}.`}</p>
      : running ? <p>{sub.cancelAtPeriodEnd ? "Your membership will not renew." : queue.due ? "We are checking that renewal has stopped." : "Your membership is set to renew."} Your current period ends on {ukDay(sub.currentPeriodEnd)}.</p>
      : <p>{membership.message || "You have no membership of your own."}</p>}
    {eligible && <p>For a faster option, <Link href="/account">ask for a refund</Link> now. You have a payment within the 14-day refund window or an extension. Check how a refund affects your access before confirming.</p>}
    {state === "cancelled" && !queue.due && <p role="status">There is no scheduled deletion for your account.</p>}
    {queue.due && <ScheduledDeletion due={queue.due} />}
    {queue.pending || (immediate && state === "ending") ? finishing
      : !fresh ? <p><Link href="/sign-in?next=/account/delete">Sign in again</Link> to review and confirm deletion within ten minutes.</p>
      : immediate ? <form action="/auth/delete-account" method="post">
        <p>Ending now stops access and cancels outstanding invoices. This does not refund earlier payments. Once billing is settled, confirm deletion here.</p>
        <button className="button button-primary" type="submit" name="confirm" value="end-now">End my membership now and continue</button>
      </form>
      : queue.due && running ? null
      : running ? <form action="/auth/delete-account" method="post">
        <p>{!sub.cancelAtPeriodEnd && "This stops renewal. "}You keep access for the rest of your paid period. You can cancel scheduled deletion in Account until it runs.</p>
        <input type="hidden" name="period" value={sub.currentPeriodEnd} />
        <label><input type="checkbox" required name="confirm" value="queue" /> I understand deletion is permanent.</label>
        <button className="button button-primary" type="submit">Delete my account when my membership ends on {ukDay(sub.currentPeriodEnd)}</button>
      </form>
      : <><p>Access ends straight away. No email is sent.</p>{confirm}</>}
  </>;
}

export default async function DeleteAccountPage({ searchParams }: { searchParams?: Promise<{ state?: string }> }) {
  if (deletionRollback()) return <main className="container narrow">
    <h1>Delete my account</h1><p>Sign-in is paused. To request account deletion, email {support}.</p>{explanation}
  </main>;
  const state = (await searchParams)?.state;
  const session = await getAdultSession();
  const receipt = (await cookies()).get(ERASURE_COOKIE)?.value;
  const job = receipt && /^[a-f0-9]{64}$/.test(receipt)
    ? await getDb()?.from("kwe_erasure_jobs").select("subject").eq("receipt_hash", receiptHash(receipt)).maybeSingle() : null;
  const validReceipt = !!job?.data && !job.error;
  const done = validReceipt && job?.data?.subject === null && session.status === "absent";
  const localCopies = <p>Choices, plans and downloaded files saved on your own devices remain there. You can remove those separately. No email is sent.</p>;
  return <main className={`kw-backdrop ${styles.screen}`}>
  <div className="container narrow"><div className="kw-glass">
    <h1 className="page-title">{done ? "Your account has been deleted" : "Delete my account"}</h1>
    {done ? <><p>You are signed out. Your access has ended.</p>{localCopies}<Link href="/">Return home</Link></> :
      session.status !== "authenticated" && !validReceipt ? <>
        <p><Link href="/sign-in?next=/account/delete">Sign in</Link> to delete your own account.</p>
        <p>Enter the code from your email on the sign-in page, then review what will be removed and confirm deletion.</p>
        <p>If you cannot sign in, email us to request account deletion. {support}</p>
        {explanation}
        <p>Any running membership must end first. You can schedule deletion here when you sign in.</p>
      </> : <>
        {removed}
        <p>This cannot be undone. Remove any copies on your devices separately.</p>
        {syncLive() && <p>If you share a household plan, your browsers are taken off our list, but the shared plan stays for any other approved adults. Deleting your account does not wipe your devices: the plan and keys stay on each browser until you stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site's data there.</p>}
        <p>{PAYMENT_RETENTION}</p>
        <p>Deleting your account does not give you a refund. Request any refund first.</p>
        {state === "payment" && <p role="status">We cannot yet confirm that an unfinished checkout has ended without payment. Nothing has changed. If a payment is in progress, wait for its result, then try again. If you left checkout or it failed, retry here so we can check its status again. If this continues, <a href={`mailto:${brand.supportEmail}`}>contact support</a> for help resolving the checkout before deleting your account.</p>}
        {state === "membership" && <p role="status">Nothing has been deleted. Check your options below. You can also <Link href="/account">cancel your renewal or ask for a refund</Link> if eligible.</p>}
        {state === "held" && <p role="status">We could not confirm the change. Check the details below or contact {support}.</p>}
        {state === "retry" && <p role="status">Deletion has not finished. Your access may already have ended. Please retry here to finish deleting your sign-in account.</p>}
        {await membershipOptions(session, state).catch(() => <p role="alert">We could not check your membership. Please reload or contact {support}.</p>)}
        <p>Need help? Email {support}.</p>
        <p><Link href="/library">Return to member area</Link></p>
      </>}
  </div></div></main>;
}
