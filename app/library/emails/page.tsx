import React from "react";
import { redirect } from "next/navigation";
import { getAdultSession } from "../../../lib/auth/session";
import { foundingDisclosed } from "../../../lib/billing/founding";
import { getDb } from "../../../lib/db";
import { AdultPage } from "../../../components/household/AdultPage";
import { AdultField } from "../../../components/household/AdultField";
import { adultTag } from "../../../lib/household/adult-tag";
import { claimSignedOff } from "../../../lib/trust/claims";
import { MemberFrame } from "../../../lib/member/ui";
import { monthlyReminders, yearlyReminders } from "../../../lib/notices/schedule";
import { optInOpen, readChoices, type NoticeChoices } from "../../../lib/notices/choices";
import { optInEmailsReady } from "../../../lib/notices/provider";
import { unsubscribeQuery } from "../../../lib/notices/tokens";
import { latestPurchaseCopyFor } from "../../../lib/notices/waiting";
import { ConfirmationDownload } from "../../../components/notices/ConfirmationGate";
import { salesOpen } from "../../../lib/sales-open";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your emails" };

const HELD = "We couldn’t confirm whether your change was saved. Reload this page to check your current choice. You can also use the unsubscribe link in a reminder, or email hello@keepwise.uk.";

/** Radar stays unsubscribe-only until an editor, the next issue and cover are confirmed. */
export default async function EmailsPage(props: { searchParams?: Promise<{ result?: string }> }) {
  const session = await getAdultSession();
  if (session.status !== "authenticated") redirect("/sign-in?next=%2Flibrary%2Femails");
  const params = (await props.searchParams) ?? {};
  let choices: NoticeChoices | null = null;
  // Nobody is offered reminders the sender would not send them.
  let sends: boolean | null = true;
  const db = getDb();
  // Read apart, so a failed eligibility check (null) never hides the way to turn an email off (Astra R75 J01-2).
  if (db) [choices, sends] = await Promise.all([
    readChoices(db, session.user.id).catch(() => null),
    optInOpen(db, session.user.id).catch(() => null),
  ]);
  const purchase = await latestPurchaseCopyFor(session.user.id);
  const stopRadar = choices?.radar && unsubscribeQuery(session.user.id, "radar");
  // Someone who has bought still gets these emails while buying is closed.
  const buyer = purchase !== null || session.user.hasPaidPurchase || await salesOpen();
  const ready = optInEmailsReady();
  // The address can be opened again at any time, so it never proves a save. Say only what the stored choice is now.
  const result = params.result === "held" || (params.result === "saved" && !choices) ? HELD
    : params.result === "saved" ? `Quarterly reminders are ${choices!.checkin ? "on" : "off"}.` : null;
  const founding = session.user.viaGift === true && foundingDisclosed();
  // The same two lines whether or not anything can be bought.
  const foundingMessage = founding && <li>A message before your free year ends. It will not renew or charge you.</li>;
  const foundingFeedback = founding && <p>We may also ask for feedback. You can stop those messages at any time by emailing hello@keepwise.uk.</p>;
  return <MemberFrame title="Your emails"><AdultPage owner={adultTag(session.user.id)}>
    {result && <p role="status">{result}</p>}
    <p>We email {session.user.email}. We never send marketing, and no email says anything about what’s in your household plan.</p>
    {!choices ? <p role="status">We couldn’t load your choices. Try again shortly. To stop an optional email, use its unsubscribe link or email hello@keepwise.uk.</p>
    : !ready ? <article className="card"><h2>Emails you can choose</h2>
      <p>{choices.checkin ? "New quarterly reminders are unavailable just now." : "Quarterly check-in reminders are unavailable just now."}</p>
      {/* Stopping never depends on the sender: an unticked (absent) box turns reminders off. */}
      {choices.checkin && <form action="/api/notices/choices" method="post">
        <input type="hidden" name="form" value="emails" /><AdultField id={session.user.id} />
        <p>Your quarterly reminders are on.</p>
        <button className="button" type="submit">Stop quarterly reminders</button>
      </form>}</article>
    : !sends && !choices.checkin ? <article className="card"><h2>Emails you can choose</h2>
      <p>{sends === null ? "Quarterly check-in reminders are unavailable just now." : "Quarterly check-in reminders are only for adults with their own paid membership."}</p></article>
    : <form action="/api/notices/choices" method="post" className="card">
      <input type="hidden" name="form" value="emails" /><AdultField id={session.user.id} />
      <h2>Emails you can choose</h2>
      <p><label><input type="checkbox" name="checkin" defaultChecked={choices.checkin} /> Email me a family check-in reminder each quarter, while I have my own paid membership.</label></p>
      <p>This is optional. We save your choice and when you made it with your account. If you stay eligible, your first reminder comes at the start of the next quarter. Each reminder has a link to stop it, and you can untick the box here.</p>
      <button className="button" type="submit">Save my choices</button>
    </form>}
    {stopRadar ? <p><a href={`/emails/unsubscribe?${stopRadar}`}>Stop my weekly scam radar emails</a></p>
      : choices?.radar && <p>To stop your weekly scam radar emails, email hello@keepwise.uk.</p>}
    {buyer ? <article className="card">
      <h2>Emails we always send</h2>
      <ul>
        <li>Sign-in codes, when you ask for one.</li>
        {foundingMessage}
        {claimSignedOff("CLM-400-017") && <li>A confirmation of your household membership purchase, explaining your 14 days to cancel and how to do it.</li>}
        <li>{yearlyReminders()}</li>
        <li>Monthly memberships only. {monthlyReminders()}</li>
        <li>{claimSignedOff("CLM-400-138") ? "A note on the day your membership renews, or as soon as we can after it, saying you have 14 days to cancel and get that payment back." : "A note on the day your membership renews, saying you have 14 days to cancel and get that payment back."}</li>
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
      <p>Buying is closed here. If you have bought a membership, we still send the emails that go with it. You can check this on <a href="/account">your account page</a>.</p>
    </article>}
  </AdultPage></MemberFrame>;
}
