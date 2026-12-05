import React from "react";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { FirstPhoneQuestions } from "../../components/FirstPhoneQuestions";

export const metadata: Metadata = {
  title: "Four questions, then your first-phone plan",
  description:
    "Answer four questions about age band, phones and apps and see your first-phone plan at once. Free to see. Your answers stay on your own device.",
};

/** /start (free): the four first-phone questions. The July safety check (components/StartSafetyCheck.tsx) is kept, unused. */
export default function StartPage() {
  return (
    <>
      <SiteHeader descriptor="First-phone plan" />
      <main>
        <section className="page-hero fp-hero">
          <div className="container narrow">
            <p className="eyebrow">Free to see</p>
            <h1 className="fp-title">Four questions, then your first-phone plan.</h1>
            <p className="fp-lede">
              We ask for age band, phones and apps only. No names, no birthdays, no school.
            </p>
          </div>
        </section>
        <section className="section fp-section">
          <div className="container narrow">
            <FirstPhoneQuestions />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
