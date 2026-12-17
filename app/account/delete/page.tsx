import React from "react";
import styles from "../../member.module.css";
import { syncLive } from "../../../lib/legal";
import Link from "next/link";
import { cookies } from "next/headers";
import { getAdultSession } from "../../../lib/auth/session";
import { getDb } from "../../../lib/db";
import { ERASURE_COOKIE, receiptHash } from "../../../lib/account-erasure";
import { brand } from "../../../lib/brand";
import { PAYMENT_RETENTION } from "../../../lib/payment-retention";

export const dynamic = "force-dynamic";
export const metadata = { title: "Delete my account" };
export default async function DeleteAccountPage({ searchParams }: { searchParams?: Promise<{ state?: string }> }) {
  const state = (await searchParams)?.state;
  const session = await getAdultSession();
  const receipt = (await cookies()).get(ERASURE_COOKIE)?.value;
  const job = receipt && /^[a-f0-9]{64}$/.test(receipt)
    ? await getDb()?.from("kwe_erasure_jobs").select("subject").eq("receipt_hash", receiptHash(receipt)).maybeSingle() : null;
  const validReceipt = !!job?.data && !job.error;
  const done = validReceipt && job?.data?.subject === null && session.status === "absent";
  const membershipNote = "Any running membership must end first. In Account, cancel your renewal or ask for a refund if eligible.";
  const localCopies = <p>Choices, plans and downloaded files saved on your own devices remain there. You can remove those separately. No email is sent.</p>;
  return <main className={`kw-backdrop ${styles.screen}`}>
  <div className="container narrow"><div className="kw-glass">
    <h1 className="page-title">{done ? "Your account has been deleted" : "Delete my account"}</h1>
    {done ? <><p>You are signed out. Your access has ended.</p>{localCopies}<Link href="/">Return home</Link></> :
      session.status !== "authenticated" && !validReceipt ? <>
        <p><Link href="/sign-in?next=/account/delete">Sign in</Link> to delete your own account.</p>
        <p>Enter the code from your email on the sign-in page, then review what will be removed and confirm deletion.</p>
        <p>If you cannot sign in, email us to request account deletion. <a href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a></p>
        <p>Deletion permanently removes your sign-in account, email address and any households, questionnaires and plans we hold for you alone.</p>
        <p>{PAYMENT_RETENTION} Copies saved on your devices stay there.</p>
        <p>{membershipNote}</p>
      </> : <>
        <p>This deletes your email address, sign-in account, and the households, questionnaires and plans held by us for you alone. Access ends straight away. This cannot be undone.</p>
        {syncLive() && <p>If you share a household plan, your browsers are taken off our list, but the shared plan stays for any other approved adults. Deleting your account does not wipe your devices: the plan and keys stay on each browser until you stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site's data there.</p>}
        <p>{PAYMENT_RETENTION}</p>
        <p>Deleting your account does not give you a refund. Request any refund first, using the existing link in your member area.</p>
        {localCopies}
        {state === "payment" && <p role="status">We cannot yet confirm that an unfinished checkout has ended without payment. Nothing has changed. If a payment is in progress, wait for its result, then try again. If you left checkout or it failed, retry here so we can check its status again. If this continues, <a href={`mailto:${brand.supportEmail}`}>contact support</a> for help resolving the checkout before deleting your account.</p>}
        {state === "membership" && <p role="status">Nothing has been deleted. {membershipNote} Once your membership has ended, return here to delete your account. <Link href="/account">Go to Account</Link></p>}
        {state === "retry" && <p role="status">Deletion has not finished. Your access may already have ended. Please retry here to finish deleting your sign-in account.</p>}
        <form action="/auth/delete-account" method="post">
          <p><label><input type="checkbox" name="confirm" value="delete" required /> I understand and want to permanently delete my account.</label></p>
          <button className="button button-primary" type="submit">Permanently delete my account</button>
        </form>
        <p>Need help? Email <a href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>.</p>
        <p><Link href="/library">Return to member area</Link></p>
      </>}
  </div></div></main>;
}
