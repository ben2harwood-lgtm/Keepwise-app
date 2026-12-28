import React from "react";
import styles from "../../member.module.css";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "../../../components/SiteHeader";
import { AdultPage } from "../../../components/household/AdultPage";
import { adultTag } from "../../../lib/household/adult-tag";
import { SiteFooter } from "../../../components/SiteFooter";
import { PrintButton } from "../../checklist/PrintButton";
import { accountPurchases } from "../../../lib/billing/account";
import { getAdultSession } from "../../../lib/auth/session";
import { safeReturnPath } from "../../../lib/auth/policy";
import { getDb } from "../../../lib/db";
import { sellerDisclosure } from "../../../lib/legal";
import { gbpPence, plans } from "../../../lib/pricing";
import { receiptMembership } from "../../../lib/billing/membership-state";
import { claimSignedOff } from "../../../lib/trust/claims";
import { memberSubscription, ukDay } from "../../../lib/billing/membership-account";

export const dynamic = "force-dynamic";
function receiptPath(purchase: unknown) {
  const path = `/account/receipt?purchase=${String(purchase)}`;
  return safeReturnPath(path) === path ? path : "/account";
}
export default async function ReceiptPage(props: { searchParams: Promise<{ purchase?: string }> }) {
  const searchParams = await props.searchParams;
  const session = await getAdultSession();
  // Signed out: come back to this receipt. The address is checked again, and so is whose it is.
  if (session.status !== "authenticated") redirect(`/sign-in?next=${encodeURIComponent(receiptPath(searchParams.purchase))}`);
  const db = getDb(); if (!db) throw new Error("Receipt unavailable");
  const purchase = (await accountPurchases(db, session.user)).find(p => p.id === searchParams.purchase && p.paid_at);
  if (!purchase) notFound();
  // If the subscription cannot be read, keep the receipt but never guess its period or renewal.
  // The membership this very purchase began, which may not be the latest. A purchase with none is shown beside the latest.
  const sub = await memberSubscription(db, session.user, { intent: purchase.id })
    .then(own => own ?? memberSubscription(db, session.user)).catch(() => undefined);
  const receipt = receiptMembership(session.user, purchase, sub);
  return <><SiteHeader /><AdultPage owner={adultTag(session.user.id)}><main className={`kw-backdrop ${styles.screen}`} data-membership-state={receipt.state?.kind}>
  <div className="container narrow"><div className="kw-glass">
    <h1 className="page-title">Purchase receipt</h1><p>Seller: {sellerDisclosure}</p>
    <p>Account: {session.user.email}</p><p>Reference: {purchase.id}</p>
    <p>{purchase.tier === "gift" ? "Gift membership" : receipt.plan ? plans[receipt.plan].name : purchase.tier === "system" ? "Household membership" : "Membership renewal"} · {gbpPence(receipt.amountPence)} {purchase.currency}{receipt.plan && ` · ${plans[receipt.plan].interval}ly`}</p>
    <p>Paid: {ukDay(receipt.paidAt)} · {purchase.tier === "gift" ? "365 days from redemption. No automatic renewal." : receipt.paidThrough ? <>Paid until: {ukDay(receipt.paidThrough)}{receipt.renews ? ", when it renews unless you cancel before then" : ""}</> : "Paid-until date: shown once the payment is confirmed"}</p>
    {purchase.tier !== "gift" && receipt.message && <p data-kw-commitment>{receipt.message}</p>}
    {purchase.tier === "gift" ? !receipt.refunded && <p>{claimSignedOff("CLM-400-173")
      ? "If your gift is unused and you haven’t cancelled it, save its confirmation from your gift page to see the refund deadline. If you have already cancelled, you can save your cancellation record there."
      : "If the gift hasn’t been used, your gift confirmation shows the refund deadline. You can save it from your gift page."}</p> : receipt.refund && <p>{receipt.refund}</p>}
    <p>Status: {receipt.refunded ? "Refund confirmed" : "Paid"}</p>
    {purchase.session_id?.startsWith("cs_test_local_") && <p>Fictional local payment. This is a rehearsal receipt.</p>}
    <p><PrintButton /></p><Link prefetch={false} href="/account">Back to your account</Link>
  </div></div></main></AdultPage><SiteFooter /></>;
}
