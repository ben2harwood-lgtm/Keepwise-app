import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { urgentLine } from "../../lib/safety/line-fixes";
import { TabOnlyNote } from "../../components/TrustNotes";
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
            <h1 className="fp-title">
              <span className="group-target:hidden">Start your first-phone plan</span>
              <span className="hidden group-target:inline">No first-phone plan on this device yet</span>
            </h1>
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
            <FirstPhoneQuestions tabNote={!KEEP_ANSWERS && <TabOnlyNote />} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
