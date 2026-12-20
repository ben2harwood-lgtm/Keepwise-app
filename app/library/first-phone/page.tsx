import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { FirstPhoneWalkthrough } from "../../../components/FirstPhoneWalkthrough";
import { apps, pairings, steps } from "../../../lib/first-phone/facts";
import { requireLibraryAccess } from "../../../lib/guard";

export const metadata: Metadata = {
  title: "First phone set-up steps",
  description:
    "Your first-phone set-up steps, a family agreement and a three-day check-in, made on your device from your answers.",
};

/**
 * /library/first-phone (members only, KW-A3). The guard runs before anything renders. The facts are
 * handed to the browser from here, so the members' text is only in this gated page's response; the
 * family's answers and ticks never reach the server.
 */
export default async function FirstPhonePage() {
  await requireLibraryAccess();

  return (
    <main>
      <section className="page-hero first-phone-hero">
        <div className="container narrow">
          <p className="eyebrow">
            <Link href="/library">Family dashboard</Link> &nbsp;/&nbsp; Set-up steps
          </p>
          <h1 className="page-title">The first phone: your first 72 hours.</h1>
          <p className="page-lede">
            Set up the phone together, agree the few rules that matter, then make
            a calm adjustment after three days. Where a step has a check, run it as you go.
          </p>
          <div className="trust-rail">
            <span className="chip chip-green">For the first-phone stage</span>
            <span className="chip">No child details collected</span>
          </div>
        </div>
      </section>

      <section className="section first-phone-section">
        <div className="container narrow">
          <FirstPhoneWalkthrough facts={{ pairings, steps, apps }} />
        </div>
      </section>
    </main>
  );
}
