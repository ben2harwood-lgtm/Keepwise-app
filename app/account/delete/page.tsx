import React from "react";
import styles from "../../member.module.css";
import { syncLive } from "../../../lib/legal";
import Link from "next/link";
import { cookies } from "next/headers";
import { getAdultSession } from "../../../lib/auth/session";
import { getDb } from "../../../lib/db";
import { ERASURE_COOKIE, receiptHash } from "../../../lib/account-erasure";
import { brand } from "../../../lib/brand";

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
  const localCopies = <p>Choices, plans and downloaded files saved on your own devices remain there. You can remove those separately. No email is sent.</p>;
  return <main className={`kw-backdrop ${styles.screen}`}>
  <div className="container narrow"><div className="kw-glass">
    <h1 className="page-title">{done ? "Your account has been deleted" : "Delete my account"}</h1>
    {done ? <><p>You are signed out. Your access has ended.</p>{localCopies}<Link href="/">Return home</Link></> :
      session.status !== "authenticated" && !validReceipt ? <p><Link href="/sign-in">Sign in</Link> to delete your own account.</p> : <>
        <p>This deletes your email address, sign-in account, and the households, questionnaires and plans held by us for you alone. Access ends straight away. This cannot be undone.</p>
        {syncLive() && <p>If you share a household plan, your browsers are taken off our list, but the shared plan stays for any other approved adults. Deleting your account does not wipe your devices: the plan and keys stay on each browser until you stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site's data there.</p>}
        <p>We keep minimal payment records for six years, as tax rules require: amounts, currency, dates, status, payment provider references and billing events.</p>
        <p>Deleting your account does not give you a refund. Request any refund first, using the existing link in your member area.</p>
        {localCopies}
        {state === "payment" && <p role="status">We cannot yet confirm that an unfinished checkout has ended without payment. Nothing has changed. If a payment is in progress, wait for its result, then try again. If you left checkout or it failed, retry here so we can check its status again. If this continues, <a href={`mailto:${brand.supportEmail}`}>contact support</a> for help resolving the checkout before deleting your account.</p>}
        {state === "membership" && <p role="status">Nothing has been deleted. Your membership is still running, and we cannot delete an account while it could still take a payment. On <Link href="/account">your account page</Link> you can cancel your renewal, which ends your membership at the end of the period you have paid for, or ask for a refund if you are within 14 days of a payment, which ends it straight away. Once it has ended, come back here to delete your account.</p>}
        {state === "retry" && <p role="status">Deletion has not finished. Your access may already have ended. Please retry here to finish deleting your sign-in account.</p>}
        <form action="/auth/delete-account" method="post">
          <p><label><input type="checkbox" name="confirm" value="delete" required /> I understand and want to permanently delete my account.</label></p>
          <button className="button button-primary" type="submit">Permanently delete my account</button>
        </form>
        <p><Link href="/library">Return to member area</Link></p>
      </>}
  </div></div></main>;
}
