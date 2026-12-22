import React from "react";
import Link from "next/link";
import { SiteHeader } from "../../../components/SiteHeader";
import { SiteFooter } from "../../../components/SiteFooter";
import { readUnsubscribe } from "../../../lib/notices/tokens";
export const dynamic = "force-dynamic";
export const metadata = { title: "Stop an email", robots: { index: false, follow: false } };

const NAMES = { checkin: "quarterly check-in reminders", radar: "the weekly scam radar", recheck: "yearly re-check reminders", circle: "Circle practice reminders" } as const;
const STATES: Record<string, string> = {
  "done-checkin": "Done. You won’t get quarterly check-in reminders any more.",
  "done-radar": "Done. You won’t get the weekly scam radar any more.",
  "done-recheck": "Done. You won’t get yearly re-check reminders any more.",
  "done-circle": "Done. You won’t get Circle practice reminders any more. You can switch them back on from your Circle page.",
  invalid: "This link doesn’t work. It may have been copied only in part. You can change your emails from your membership instead.",
  held: "We couldn’t make that change just now. Nothing has changed. Please try again in a few minutes.",
};

/** Team 12: the page an email’s "Stop these emails" link opens. Nothing changes until the button is pressed. */
export default async function UnsubscribePage(props: { searchParams?: Promise<Record<string, string | undefined>> }) {
  const params = (await props.searchParams) ?? {};
  const target = readUnsubscribe({ u: params.u, k: params.k, t: params.t });
  const state = params.state && STATES[params.state];
  return <><SiteHeader /><main className="section"><div className="container narrow" style={{ overflowWrap: "anywhere" }}>
    <h1 className="page-title">Stop an email</h1>
    {state && <p role="status">{state}</p>}
    {!state && target && <form action="/api/notices/unsubscribe" method="post">
      <input type="hidden" name="from" value="page" /><input type="hidden" name="u" value={target.userId} />
      <input type="hidden" name="k" value={target.kind} /><input type="hidden" name="t" value={params.t} />
      <p>Stop {NAMES[target.kind]}? Emails about your membership renewing still come while it renews.</p>
      <button className="button" type="submit">Stop {NAMES[target.kind]}</button>
    </form>}
    {!state && !target && <p>{STATES.invalid}</p>}
    <p><Link href="/library/emails">Choose your emails</Link> (you’ll need to sign in).</p>
  </div></main><SiteFooter /></>;
}
