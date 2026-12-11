import React from "react";
import { redirect } from "next/navigation";
import { getAdultSession } from "../../../lib/auth/session";
import { getDb } from "../../../lib/db";
import { MemberFrame } from "../../../lib/member/ui";
import { readChoices, type NoticeChoices } from "../../../lib/notices/choices";
import { optInEmailsReady } from "../../../lib/notices/provider";
import { latestPurchaseCopyFor } from "../../../lib/notices/waiting";
import { ConfirmationDownload } from "../../../components/notices/ConfirmationGate";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your emails" };

const RESULTS: Record<string, string> = {
  saved: "Saved. Your email choices are updated.",
  held: "We couldn’t save that just now. Nothing has changed. Please try again in a few minutes.",
};

/** Team 12: the member’s email choices. Two opt-ins, both off until ticked; the statutory emails are explained, not offered. */
export default async function EmailsPage(props: { searchParams?: Promise<{ result?: string }> }) {
  const session = await getAdultSession();
  if (session.status !== "authenticated") redirect("/sign-in?next=%2Flibrary%2Femails");
  const params = (await props.searchParams) ?? {};
  let choices: NoticeChoices | null = null;
  try { const db = getDb(); if (db) choices = await readChoices(db, session.user.id); } catch { choices = null; }
  const purchase = await latestPurchaseCopyFor(session.user.id);
  return <MemberFrame title="Your emails">
    {params.result && RESULTS[params.result] && <p role="status">{RESULTS[params.result]}</p>}
    <p>We email {session.user.email}. We never send marketing, and no email says anything about what’s in your household plan.</p>
    {!optInEmailsReady() ? <article className="card"><h2>Emails you can choose</h2>
      <p>Quarterly check-in reminders and the weekly scam radar by email are coming soon. You’ll be able to turn them on here.</p></article>
    : choices ? <form action="/api/notices/choices" method="post" className="card">
      <input type="hidden" name="form" value="emails" />
      <h2>Emails you can choose</h2>
      <p><label><input type="checkbox" name="checkin" defaultChecked={choices.checkin} /> A reminder at the start of each quarter to do your family check-in.</label></p>
      <p><label><input type="checkbox" name="radar" defaultChecked={choices.radar} /> The weekly scam radar: the scams and fakes worth knowing about, from official UK alerts.</label></p>
      <p>Each email has a link to stop it. Your first one comes at the start of the next quarter or week, not straight away.</p>
      <button className="button" type="submit">Save my choices</button>
    </form> : <p role="status">We couldn’t load your choices just now. Please try again in a few minutes.</p>}
    <article className="card">
      <h2>Emails we always send</h2>
      <ul>
        <li>Sign-in codes, when you ask for one.</li>
        <li>A confirmation straight after you buy, with your 14 days to cancel and how to do it.</li>
        <li>Two reminders before a yearly membership renews, about 30 days and about 7 days before, with the date, the price and how to cancel. A monthly membership gets one in the 7 days before a renewal, at least once every six months.</li>
        <li>A note on the day your membership renews, saying you have 14 days to cancel and get that payment back.</li>
      </ul>
      {purchase && <ConfirmationDownload invoice={purchase.invoice} />}
      <p>We always send the renewal emails, so they can’t be turned off while your membership renews. For memberships bought from 1 January 2027 the law requires the reminders too, and for yearly memberships the renewal note. <a href="/account">Cancel or manage your membership</a>.</p>
    </article>
  </MemberFrame>;
}
