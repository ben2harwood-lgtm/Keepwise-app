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
import { gbp } from "../../lib/pricing";
import { BrowserPrivacy } from "./BrowserPrivacy";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your account" };
const date = (value: string) => new Date(value).toISOString().slice(0, 10);
export default async function AccountPage(props: { searchParams?: Promise<{ result?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await getAdultSession();
  if (session.status !== "authenticated") redirect("/sign-in");
  let purchases: AccountPurchase[] = []; let unavailable = false;
  try { const db = getDb(); if (!db) throw new Error("unavailable"); purchases = await accountPurchases(db, session.user); }
  catch { unavailable = true; }
  const local = Boolean(localBillingUrl());
  const endsAt = session.user.accessEndsAt;
  let accessNote: string | null = null;
  if (session.user.hasPaidPurchase) {
    if (endsAt == null) accessNote = "Your library access has no set end date.";
    // The session uses the Unix epoch to deny access when the payment time cannot be read.
    else if (!(Date.parse(endsAt) > 0)) accessNote = "We could not confirm the end date for your library access.";
    else accessNote = accessOpen(endsAt)
      ? `Your library access runs until ${endDateWords(endsAt)}.`
      : `Your library access ended on ${endDateWords(endsAt)}.`;
  }
  return <><SiteHeader /><main><section className="section"><div className="container narrow">
    <h1 className="page-title">Your account</h1><p>Signed in as {session.user.email}.</p>
    {(unavailable || searchParams?.result === "held") && <p role="status">We could not confirm this request. No success is recorded here. Reload your account before trying again.</p>}
    <p><Link href="/library">Open your membership</Link></p>
    {!unavailable && purchases.length === 0 && <p>No purchase is recorded. <Link href="/checkout/system">See the membership</Link>.</p>}
    {await Promise.all(purchases.map(async purchase => {
      let status = purchase.refunded ? "confirmed" : "none";
      let refundUnavailable = false;
      if (local && purchase.paid_at && !purchase.refunded) {
        try { status = await localBillingRequest("status", session.user.id, purchase.id); }
        catch { refundUnavailable = true; }
      }
      return <article className="card" key={purchase.id} style={{ marginBottom: 24, overflowWrap: "anywhere" }}>
        <h2>{purchase.tier === "system" ? "Household membership" : "Renewal"}</h2>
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
      <p>{accessNote} Your membership does not renew automatically.</p>
    </>}
    <h2>Privacy controls</h2>
    <p><a href="/api/account/export">Download account and purchase details</a>. This contains your email and purchase records only.</p>
    <p>Your household answers and plan stay in your browser. <Link href="/plan">Open your plan</Link> to download or clear your answers. Keep a copy before clearing browser data.</p>
    <BrowserPrivacy />
    <p>For account correction or deletion, contact {legal.supportEmail}. Account deletion is not automated here: required payment and audit records must be retained separately. No deletion request has been submitted by viewing this page.</p>
    <form action="/auth/sign-out" method="post"><button className="button button-secondary">Sign out</button></form>
  </div></section></main><SiteFooter /></>;
}
