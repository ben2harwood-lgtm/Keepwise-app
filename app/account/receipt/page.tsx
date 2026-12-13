import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "../../../components/SiteHeader";
import { SiteFooter } from "../../../components/SiteFooter";
import { PrintButton } from "../../checklist/PrintButton";
import { accountPurchases } from "../../../lib/billing/account";
import { getAdultSession } from "../../../lib/auth/session";
import { getDb } from "../../../lib/db";
import { legal } from "../../../lib/legal";
import { gbp } from "../../../lib/pricing";
import { memberSubscription, renewalState, ukDay } from "../../../lib/billing/membership-account";

export const dynamic = "force-dynamic";
export default async function ReceiptPage(props: { searchParams: Promise<{ purchase?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await getAdultSession();
  if (session.status !== "authenticated") redirect("/sign-in");
  const db = getDb(); if (!db) throw new Error("Receipt unavailable");
  const purchase = (await accountPurchases(db, session.user)).find(p => p.id === searchParams.purchase && p.paid_at);
  if (!purchase) notFound();
  // An auto-renewing membership: the paid-through date is the verified first payment's period (365 UK days from
  // the payment, foundingFirstRenewal), never the checkout's one-calendar-year estimate, which can be a day later.
  let sub: Awaited<ReturnType<typeof memberSubscription>> | undefined; let unread = false;
  try { sub = await memberSubscription(db, session.user); } catch { unread = true; }
  const mine = sub?.intentId === purchase.id ? sub : null;
  const first = mine?.payments.find(p => !p.renewal);
  const renewal = mine && first && !first.refunded && !purchase.refunded ? renewalState(mine) : null;
  const renewsAtPeriodEnd = renewal?.kind === "renews" && first &&
    Date.parse(first.periodEnd) === Date.parse(renewal.date);
  // A legacy one-off purchase keeps its own period; if the membership can't be read, no date rather than a guess.
  const paidThrough = first ? first.periodEnd : mine || unread ? null : purchase.period_end;
  return <><SiteHeader /><main><section className="section"><div className="container narrow" style={{ overflowWrap: "anywhere" }}>
    <h1 className="page-title">Purchase receipt</h1><p>{legal.name} · {legal.address} · {legal.supportEmail}</p>
    <p>Account: {session.user.email}</p><p>Reference: {purchase.id}</p>
    <p>{purchase.tier === "gift" ? "Gift membership" : purchase.tier === "system" ? "Household membership" : "Membership renewal"} · {gbp(purchase.amount_pence / 100)} {purchase.currency}</p>
    <p>Paid: {ukDay(first?.paidAt ?? purchase.paid_at!)} · {purchase.tier === "gift" ? "365 days from redemption. No automatic renewal." : paidThrough ? <>Paid until: {ukDay(paidThrough)}{renewsAtPeriodEnd ? ", when it renews unless you cancel before then" : ""}</> : "Paid-until date: shown once the payment is confirmed"}</p>
    {renewal && <p>{renewsAtPeriodEnd ? `Your next payment is ${renewal.amount}.` : renewal.message}</p>}
    <p>Status: {purchase.refunded ? "Refund confirmed" : "Paid"}</p>
    {purchase.session_id?.startsWith("cs_test_local_") && <p>Fictional local payment. This is a rehearsal receipt.</p>}
    <p><PrintButton /></p><Link href="/account">Back to your account</Link>
  </div></section></main><SiteFooter /></>;
}
