import React from "react";
import { redirect } from "next/navigation";
import { getAdultSession } from "../../../lib/auth/session";
import { foundingDisclosed } from "../../../lib/billing/founding";
import { getDb } from "../../../lib/db";
import { AdultPage } from "../../../components/household/AdultPage";
import { adultTag } from "../../../lib/household/adult-tag";
import { MemberFrame } from "../../../lib/member/ui";
import { MONTHLY_REMINDERS, YEARLY_REMINDERS } from "../../../lib/notices/schedule";
import { optInOpen, readChoices, type NoticeChoices } from "../../../lib/notices/choices";
import { optInEmailsReady } from "../../../lib/notices/provider";
import { unsubscribeQuery } from "../../../lib/notices/tokens";
import { latestPurchaseCopyFor } from "../../../lib/notices/waiting";
import { ConfirmationDownload } from "../../../components/notices/ConfirmationGate";
import { salesOpen } from "../../../lib/sales-open";
import { claimSignedOff } from "../../../lib/trust/claims";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your emails" };

const SAVED = "Saved. Your email choices are updated.";
const HELD = "We couldn’t save that just now. Nothing has changed. Please try again in a few minutes.";

/** Anyone can write a result into the address, so "Saved" needs the saved choice itself to agree with it. */
function resultWords(result: string | undefined, choices: NoticeChoices | null): string | null {
  if (result === "held") return HELD;
  if (!choices || (result !== "on" && result !== "off")) return null;
  return choices.checkin === (result === "on") ? SAVED : null;
}

/** Radar stays unsubscribe-only until an editor, the next issue and cover are confirmed. */
export default async function EmailsPage(props: { searchParams?: Promise<{ result?: string }> }) {
  const session = await getAdultSession();
  if (session.status !== "authenticated") redirect("/sign-in?next=%2Flibrary%2Femails");
  const params = (await props.searchParams) ?? {};
  let choices: NoticeChoices | null = null;
  // Nobody is offered reminders the sender would not send them.
  let sends = false;
  const db = getDb();
  // Read apart, so a failed eligibility check never hides the way to turn an email off (Astra R75 J01-2).
  if (db) [choices, sends] = await Promise.all([
    readChoices(db, session.user.id).catch(() => null),
    optInOpen(db, session.user.id).catch(() => false),
  ]);
  const offered = optInEmailsReady() && sends;
  const result = resultWords(params.result, choices);
  const purchase = await latestPurchaseCopyFor(session.user.id);
  const stopRadar = choices?.radar && unsubscribeQuery(session.user.id, "radar");
  // Someone who has bought still gets these emails while buying is closed.
  const buyer = purchase !== null || await salesOpen();
  const founding = session.user.viaGift === true && foundingDisclosed();
  // The same two lines whether or not anything can be bought.
  const foundingMessage = founding && <li>A message before your free year ends. It will not renew or charge you.</li>;
  const foundingFeedback = founding && <p>We may also ask for feedback. You can stop those messages at any time by emailing hello@keepwise.uk.</p>;
  return <MemberFrame title="Your emails"><AdultPage owner={adultTag(session.user.id)}>
    {result && <p role="status">{result}</p>}
    <p>We email {session.user.email}. We never send marketing, and no email says anything about what’s in your household plan.</p>
    {/* Reminders already on can always be turned off here, whether or not they are being sent. */}
    {choices && !choices.checkin && !offered ? <article className="card"><h2>Emails you can choose</h2>
      <p>Quarterly check-in reminders are unavailable just now.</p></article>
    : choices ? <form action="/api/notices/choices" method="post" className="card">
      <input type="hidden" name="form" value="emails" />
      <h2>Emails you can choose</h2>
      <p><label><input type="checkbox" name="checkin" defaultChecked={choices.checkin} /> A reminder at the start of each quarter to do your family check-in.</label></p>
      {offered && <p>Your first reminder comes at the start of the next quarter. Each reminder has a link to stop it.</p>}
      <button className="button" type="submit">Save my choices</button>
    </form> : <p role="status">We couldn’t load your choices just now. Please try again in a few minutes.</p>}
    {stopRadar && <p><a href={`/emails/unsubscribe?${stopRadar}`}>Stop the weekly scam radar</a></p>}
    {buyer ? <article className="card">
      <h2>Emails we always send</h2>
      <ul>
        <li>Sign-in codes, when you ask for one.</li>
        {foundingMessage}
        {claimSignedOff("CLM-400-017") && <li>A confirmation of your household membership purchase, explaining your 14 days to cancel and how to do it.</li>}
        <li>{YEARLY_REMINDERS}</li>
        <li>Monthly memberships only. {MONTHLY_REMINDERS}</li>
        <li>A note on the day your membership renews, saying you have 14 days to cancel and get that payment back.</li>
        {claimSignedOff("CLM-400-018") && <li>A record of your cancellation or refund request once we receive it. A refund request can be acknowledged before the money is returned.</li>}
      </ul>
      {foundingFeedback}
      {purchase && <ConfirmationDownload invoice={purchase.invoice} />}
      <p>We always send the renewal emails, so they can’t be turned off while your membership renews. For memberships bought from 1 January 2027 the law requires the reminders too, and for yearly memberships the renewal note. <a href="/account">Cancel or manage your membership</a>.</p>
    </article> : <article className="card">
      <h2>Emails we always send</h2>
      <ul>
        <li>Sign-in codes, when you ask for one.</li>
        {foundingMessage}
      </ul>
      {foundingFeedback}
      <p>Nothing here is being bought, so there are no purchase or renewal emails. You can manage your account from <a href="/account">your account page</a>.</p>
    </article>}
  </AdultPage></MemberFrame>;
}
