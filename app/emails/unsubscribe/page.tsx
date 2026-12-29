import React from "react";
import Link from "next/link";
import { SiteHeader } from "../../../components/SiteHeader";
import { inStoreApp } from "../../../lib/billing/offers";
import { SiteFooter } from "../../../components/SiteFooter";
import { readUnsubscribe } from "../../../lib/notices/tokens";
import { optedOut } from "../../../lib/notices/choices";
import { getDb } from "../../../lib/db";
import { claimSignedOff } from "../../../lib/trust/claims";
export const dynamic = "force-dynamic";
export const metadata = { title: "Stop an email", robots: { index: false, follow: false } };

const NAMES = { checkin: "quarterly check-in reminders", radar: "the weekly scam radar", recheck: "yearly re-check reminders" } as const;
const DONE = {
  checkin: "Done. You won’t get quarterly check-in reminders any more.",
  radar: "Done. You won’t get the weekly scam radar any more.",
  recheck: "Done. You won’t get yearly re-check reminders any more.",
} as const;
const STATES: Record<string, string> = {
  invalid: "This link doesn’t work. It may have been copied only in part. You can change your emails from your membership instead.",
  held: "We couldn’t make that change just now. Nothing has changed. Please try again in a few minutes.",
};

/** Team 12: the page an email’s "Stop these emails" link opens. Nothing changes until the button is pressed.
 * An address can be reopened later, so "Done" comes only from the saved choice, read again for a genuine link. */
export default async function UnsubscribePage(props: { searchParams?: Promise<Record<string, string | undefined>> }) {
  const params = (await props.searchParams) ?? {};
  const target = readUnsubscribe({ u: params.u, k: params.k, t: params.t });
  const claimed = /^done(-|$)/.test(params.state ?? "");
  let done = false;
  if (claimed && target) {
    try { const db = getDb(); done = !!db && await optedOut(db, target.userId, target.kind); } catch { /* Said below. */ }
  }
  const state = done && target ? DONE[target.kind] : claimed
    ? claimSignedOff("CLM-400-080") && "We couldn’t confirm whether these emails have stopped. Please check your email choices."
    : params.state && Object.prototype.hasOwnProperty.call(STATES, params.state) && STATES[params.state];
  return <><SiteHeader storeApp={await inStoreApp()} /><main className="section"><div className="container narrow" style={{ overflowWrap: "anywhere" }}>
    <h1 className="page-title">Stop an email</h1>
    {state && <p role="status">{state}</p>}
    {(!state || (claimed && !done)) && target && <form action="/api/notices/unsubscribe" method="post">
      <input type="hidden" name="from" value="page" /><input type="hidden" name="u" value={target.userId} />
      <input type="hidden" name="k" value={target.kind} /><input type="hidden" name="t" value={params.t} />
      {claimSignedOff("CLM-400-016") && <p>Use the button below to stop just these emails. If you have a membership that renews automatically, this won’t cancel it or stop its renewal emails.</p>}
      <button className="button" type="submit">Stop {NAMES[target.kind]}</button>
    </form>}
    {!state && !target && <p>{STATES.invalid}</p>}
    <p><Link href="/library/emails">Choose your emails</Link> (you’ll need to sign in).</p>
  </div></main><SiteFooter /></>;
}
