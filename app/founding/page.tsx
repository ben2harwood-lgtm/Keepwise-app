import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "../member.module.css";
import { SiteFooter } from "../../components/SiteFooter";
import { SiteHeader } from "../../components/SiteHeader";
import { getAdultSession } from "../../lib/auth/session";
import { foundingEnds, foundingOpen, foundingTerms } from "../../lib/billing/founding";
import { sharingOn } from "../../lib/legal";
import { getDb } from "../../lib/db";
import { ukDay } from "../../lib/billing/membership-account";

export const dynamic = "force-dynamic";
export const metadata = { title: "Founding Families", robots: { index: false, follow: false } };
const messages = new Map([
  ["invalid", "We couldn’t use that code. Check it against your invitation. Each code works once, for one account, and stops working after 60 days. If yours has already been used, email hello@keepwise.uk."],
  ["held", "We couldn’t finish that just now. Nothing has changed. Please try again in a few minutes, or email hello@keepwise.uk."],
]);

export default async function FoundingPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  if (!foundingOpen()) return <>
    <SiteHeader descriptor="Founding Families" />
    <main className={`kw-backdrop ${styles.screen}`}>
      <div className="container narrow">
        <div className={`kw-glass kw-glass--tinted ${styles.intro}`}>
          <h1 className="page-title">Founding Families</h1>
          <p className="page-lede">This invitation page isn’t open. If Ben invited you, he’ll tell you when it is.</p>
        </div>
      </div>
    </main>
    <SiteFooter />
  </>;
  const session = await getAdultSession();
  if (session.status !== "authenticated") redirect("/sign-in?next=%2Ffounding");
  const db = getDb();
  let ends: string | null = null; let unavailable = !db;
  if (db) { try { ends = await foundingEnds(db, session.user.id); } catch { unavailable = true; } }
  const message = messages.get((await searchParams).result ?? "");
  return <>
    <SiteHeader descriptor="Founding Families" />
    <main className={`kw-backdrop ${styles.screen}`}>
      <div className="container narrow">
        <div className={`kw-glass kw-glass--tinted ${styles.intro}`}>
          <h1 className="page-title">Founding Families</h1>
          <p className="page-lede">A free year of KeepWise Family, from Ben, for the families who help shape it.</p>
        </div>
        {message && <p role="status">{message}</p>}
        {ends ? <section className="kw-glass">
          <h2>Your free year is running</h2>
          <p>Your Family membership is free until {ukDay(ends)}. It ends by itself and will never charge you.</p>
          <p><Link prefetch={false} className="button button-primary" href="/library">Open your library</Link></p>
        </section> : unavailable ? <p role="status">This isn’t available just now. Please try again later or email hello@keepwise.uk.</p> :
        <form className="kw-glass" method="post" action="/api/billing/founding" data-kw-buy>
          <h2>Use your invitation code</h2>
          <p>Your code is in the message Ben sent you. It works once.</p>
          <label>Invitation code <input className={styles.code} name="code" maxLength={48} autoComplete="off" spellCheck={false} required /></label>
          <button className="button button-primary" type="submit">Start my free year</button>
        </form>}
        <section className="kw-glass">
          <h2>The short version</h2>
          <ul>{foundingTerms(sharingOn()).map(line => <li key={line}>{line}</li>)}</ul>
          <p>Read our <Link href="/terms">terms</Link> and <Link href="/privacy">privacy notice</Link>.</p>
        </section>
      </div>
    </main>
    <SiteFooter />
  </>;
}
