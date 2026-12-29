import React from "react";
import styles from "../member.module.css";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdultField } from "../../components/household/AdultField";
import { AdultPage } from "../../components/household/AdultPage";
import { SiteFooter } from "../../components/SiteFooter";
import { SiteHeader } from "../../components/SiteHeader";
import { getAdultSession } from "../../lib/auth/session";
import { giftSalesHere } from "../../lib/billing/available";
import { stripeConfig } from "../../lib/billing/fulfilment";
import { buyerGifts, GIFT_CODE_ARRIVED, GIFT_DELIVERY, GIFT_TERMS, giftCopyDay, giftCopyDays, giftOffer, giftRefunds, giftWording, type Gift } from "../../lib/billing/gift";
import { checkoutConfig, checkoutOpenNow, START_NOW_FIELD, startNowWording, SUBSCRIPTION_BILLING_READY } from "../../lib/checkout";
import { getDb } from "../../lib/db";
import { CODE_NOT_USED } from "../../lib/billing/deletion-scheduled";
import { giftContract, legal, paymentMethod, supplyLimits } from "../../lib/legal";
import { adultTag } from "../../lib/household/adult-tag";
import { gbpPence } from "../../lib/pricing";
import { giftWordingReady } from "../../lib/notices/wording";
import { claimSignedOff } from "../../lib/trust/claims";
import { ukDay } from "../../lib/billing/membership-account";

export const dynamic = "force-dynamic";
export const metadata = { title: "Gift membership", robots: { index: false } };
const HELD = "We could not finish that request. Check your gifts below before trying again or contact us for help.";
const endpoint = "/api/billing/gift";
const messages = new Map([
  ["returned", "Your gift appears below once payment is confirmed. If it is missing, refresh in a moment. Please do not pay again."],
  ["changed", "Please read the current wording and tick the box again."],
  ["invalid", "We could not use this code. Check the letters and numbers and ask the buyer if it has been replaced or refunded."],
  ["refund", "We sent your refund request. It can take a little while for the payment provider to confirm."],
  ["held", HELD],
]);

function BoughtGift({ gift }: { gift: Gift }) {
  return <article className="card">
    <h3>{gbpPence(gift.amount_pence)} paid on {ukDay(gift.paid_at)}</h3>
    <p>Reference <wbr />{gift.intent}</p>
    <form method="post" action={endpoint} data-kw-buy>
      <input type="hidden" name="intent" value={gift.intent} />
      <button className="button button-secondary" name="action" value="confirm">
        {gift.pending || gift.refunded ? "Save cancellation record" : "Save gift confirmation"}
      </button>
    </form>
    {!gift.refund_until && !gift.pending && !gift.refunded && !gift.redeemed && <form method="post" action={endpoint} data-kw-buy>
      <input type="hidden" name="intent" value={gift.intent} />
      {giftWordingReady() && <p>Once the file has arrived, choose “I have my gift confirmation”. The gift stays locked until you do. If the download fails, choose “Save gift confirmation” again to retrieve your copy.</p>}
      {giftWordingReady() && <p>Choose the button with the same date as “Confirmation saved on” in your file. If that date is missing, refresh this page first.</p>}
      <input type="hidden" name="action" value="saved" />
      {giftCopyDays(gift).map(day => <button className="button button-secondary" key={day} name="day" value={day}>
        {giftWordingReady() ? "I have my gift confirmation" : "Continue"} ({giftCopyDay(day)})</button>)}
    </form>}
    {gift.refunded ? <p>Refunded</p> : gift.redeemed ? <p>Code used</p> : <form method="post" action={endpoint} data-kw-buy>
      <input type="hidden" name="intent" value={gift.intent} />
      {gift.pending ? <p>Refund awaiting confirmation. Your gift is closed. You can retry this same request.</p> :
        !gift.refund_until ? <p>Gift locked. Save your confirmation for the release date, then refresh this page.</p> : gift.refundable ?
        <p>Gift locked. You can download and use the code from {new Date(gift.refund_until).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/London" })} UK time.</p> : <>
        <p>Download the code and send the file privately to the recipient. We cannot show it again.
          Refresh this page after downloading if you need a replacement. Replacing a code cancels the old one.</p>
        <input type="hidden" name="version" value={gift.code_version ?? 0} />
        <button className="button button-secondary" name="action" value={gift.issued ? "replace" : "issue"}>
          {gift.issued ? "Replace and download a new code" : "Download gift code"}
        </button>
        {!gift.code_kept && claimSignedOff("CLM-400-352") && <p>{GIFT_CODE_ARRIVED}</p>}
        {gift.issued && !gift.code_kept && <button className="button button-secondary" name="action" value="arrived">I have the gift code</button>}
      </>}
      {(gift.refundable || gift.pending) && <button className="button button-secondary" name="action" value="refund">
        {gift.pending ? "Retry refund" : "Refund this unused gift"}
      </button>}
    </form>}
  </article>;
}

export default async function GiftPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const config = stripeConfig();
  const session = SUBSCRIPTION_BILLING_READY || config ? await getAdultSession() : null;
  // With the main switch off, whoever signs in still finds the gifts they bought and can use a code. Only buying is closed.
  if (!session || (!SUBSCRIPTION_BILLING_READY && session.status !== "authenticated")) return <>
    <SiteHeader descriptor="Gift membership" />
    <main className={`kw-backdrop ${styles.screen}`}>
      <div className="container narrow">
        <div className={`kw-glass kw-glass--tinted ${styles.intro}`}>
          <h1 className="page-title">Gift membership</h1>
          <p className="page-lede">Gift memberships are currently unavailable. Please check back later.</p>
          {config && <p><Link prefetch={false} href="/sign-in">Sign in</Link></p>}
        </div>
      </div>
    </main>
    <SiteFooter />
  </>;
  if (session.status !== "authenticated") redirect("/sign-in?next=%2Fgift");
  const db = getDb();
  const gifts = config && db ? await buyerGifts(db, session.user.id, config.mode).catch(() => null) : null;
  const now = new Date();
  const { version } = startNowWording(now);
  const offer = checkoutConfig("gift");
  const selling = await giftSalesHere();
  const acknowledgeContent = version.startsWith("2026-");
  const result = (await searchParams).result ?? "";
  const message = result === "nofile" ? (giftWordingReady() ? "We have no confirmation file recorded for that date. Save your gift confirmation again, refresh this page, then choose the button with the date in your new file." : HELD)
    : messages.get(result === "deletion" ? "held" : result);
  return <>
    <SiteHeader descriptor="Gift membership" />
    <AdultPage owner={adultTag(session.user.id)}><main className={`kw-backdrop ${styles.screen}`}>
      <div className="container narrow">
        <div className={`kw-glass kw-glass--tinted ${styles.intro}`}>
          <h1 className="page-title">A year of KeepWise</h1>
          <p className="page-lede">One household, 365 days from the moment the recipient uses the code. No automatic renewal or further charges.</p>
        </div>
        {config?.mode === "test" && <p>Test mode. No real money is taken.</p>}
        {result === "deletion" && claimSignedOff("CLM-400-369") ? <p role="status">{CODE_NOT_USED} <Link prefetch={false} href="/account">Open your account</Link></p>
          : message && <p role="status">{message}</p>}
        {!gifts ? <p role="status">Gifts are unavailable just now. Please try again later or email {legal.supportEmail}.</p> : <>
          {gifts.length > 0 && <section><h2>Gifts you bought</h2>
            {gifts.map(gift => <BoughtGift key={gift.intent} gift={gift} />)}
          </section>}
          <p>Read the <Link href="/terms">terms</Link> and <Link href="/privacy">privacy notice</Link> before continuing.</p>
          {!checkoutOpenNow(now) ? <p>Gift checkout and redemption pause while the terms change. Please come back after midnight UK time.</p> : <>
            <form className="kw-glass" method="post" action={endpoint} data-kw-buy>
              <AdultField id={session.user.id} />
              <h2>Use a gift code</h2>
              <p>No card needed. Your year starts today, even if you already have access. Any existing subscription will continue separately.</p>
              <label>Gift code <input className={styles.code} name="code" maxLength={48} autoComplete="off" spellCheck={false} required /></label>
              <p className="start-now"><label><input type="checkbox" required name={START_NOW_FIELD} value={version} /> {giftWording("redeem", acknowledgeContent)}</label></p>
              <button className="button button-primary" name="action" value="redeem">Start my gift membership</button>
            </form>
            {selling && <form className="kw-glass" method="post" action={endpoint} data-kw-buy>
              <AdultField id={session.user.id} />
              <h2>Give a year for {offer.price}</h2>
              {giftWordingReady() ? <p><strong>{giftOffer()}</strong></p> : giftContract().service.split("\n\n").map(p => <p key={p}>{p}</p>)}
              <p><strong>{GIFT_TERMS}</strong></p>
              <p>{giftRefunds()}</p>
              <p>Once the gift unlocks, download the code here and send it privately to an adult parent or carer.</p>
              {giftWordingReady() && <p><strong>{paymentMethod}</strong> {GIFT_DELIVERY} {supplyLimits}</p>}
              <p className="start-now"><label><input type="checkbox" required name={START_NOW_FIELD} value={version} /> {giftWording("buy", acknowledgeContent)}</label></p>
              <button className="button button-secondary" name="action" value="buy">Continue to checkout for {offer.price}</button>
            </form>}
          </>}
        </>}
      </div>
    </main></AdultPage>
    <SiteFooter />
  </>;
}
