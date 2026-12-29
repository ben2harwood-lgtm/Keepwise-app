import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { urgentLine } from "../../lib/safety/line-fixes";
import { TabOnlyNote } from "../../components/TrustNotes";
import { claimSignedOff } from "../../lib/trust/claims";
import { KEEP_ANSWERS } from "../../lib/first-phone/keep-switch";
import { FirstPhoneQuestions } from "../../components/FirstPhoneQuestions";

export const metadata: Metadata = {
  ...searchMetadata("/start"),
  title: "Four questions, then your first-phone plan",
  description:
    "Answer four questions about age band, phones and apps and see your first-phone plan at once. Free to see. Your answers stay on your own device.",
};

/** /start (free): the four first-phone questions. The July safety check (components/StartSafetyCheck.tsx) is kept, unused. */
export default function StartPage() {
  return (
    <>
      <SiteHeader descriptor="First-phone plan" />
      <main id="no-plan" className="group">
        <section className="page-hero fp-hero">
          <div className="container narrow">
            <p className="eyebrow">Free to see</p>
            <h1 className="fp-title">Start your first-phone plan</h1>
            {/* Another tab may have a plan open, so this says nothing about the device. */}
            {claimSignedOff("CLM-400-106") && <p className="hidden group-target:block">No first-phone plan is open in this tab. Load your answers file or answer the four questions.</p>}
            <p className="fp-lede">
              Answer four questions about age band, phones and apps. No names, no birthdays, no school.
            </p>
            {/* Red-team 18 Dec (L2): a parent in a crisis can land here first. */}
            <p className="fp-urgent">
              {urgentLine()}{" "}
              <Link href="/emergency#child-threatened" prefetch={false}>
                <strong>Is your child being threatened or blackmailed right now?</strong> Go straight to help with threats and blackmail.
              </Link>
            </p>
          </div>
        </section>
        <section className="section fp-section">
          <div className="container narrow">
            <FirstPhoneQuestions tabNote={!KEEP_ANSWERS && <TabOnlyNote />}
              unreadFile={claimSignedOff("CLM-400-105") ? "We couldn’t read that file. Try again." : null}
              cleared={claimSignedOff("CLM-400-111") ? "The saved answers you started with are no longer available. Your changes weren’t saved. Check any answers now showing before answering the questions again." : null} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
