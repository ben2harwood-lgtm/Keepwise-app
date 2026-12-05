import React from "react";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { brand } from "../../lib/brand";
import { legal, legalReady } from "../../lib/legal";
import { gbp, pricing } from "../../lib/pricing";

export const metadata: Metadata = { title: "Terms, in plain English" };

export default function TermsPage() {
  return (
    <>
      <SiteHeader descriptor="Terms" />
      <main>
        <section className="section">
          <div className="container legal-content">
            {!legalReady() && <p role="status">Draft. These terms are not yet in force.</p>}
            <h1 className="page-title">Terms, in plain English</h1>
            <section>
              <h2>1. Who we are.</h2>
              <p>{brand.name} is provided by {legal.name}, {legal.address}. Contact: {legal.supportEmail}.</p>
            </section>
            <section>
              <h2>2. What you are buying.</h2>
              <p>One membership for your household. Today it gives you: a first-phone plan made from your answers; step-by-step set-up for iPhone and Android with links to Apple's and Google's own instructions; and a printable pack with a checklist, a family agreement, conversation openers and a re-check date. Anything we add in the 12 months after you pay is included.</p>
            </section>
            <section>
              <h2>3. Who it is for.</h2>
              <p>Adults aged 18 or over who are parents or carers. Nothing on {brand.name} is for a child to use, and no child account is created.</p>
            </section>
            <section>
              <h2>4. Price and payment.</h2>
              <p>{gbp(pricing.system)}, paid once. {legal.vatLine} Payment is taken by Stripe; we never see or hold your card details.</p>
            </section>
            <section>
              <h2>5. How long it lasts.</h2>
              <p>Your membership runs for 12 months from the day you pay. It does not renew by itself and we will not charge you again. If you want another year you can choose to renew at the price shown then.</p>
            </section>
            <section>
              <h2>6. Refunds.</h2>
              <p>14-day refund. You get access straight away. If it isn't for you, email {legal.supportEmail} within 14 days of paying and we will refund you in full, whether or not you have used it. A refund closes the membership.</p>
            </section>
            <section>
              <h2>7. What {brand.name} is not.</h2>
              <p>It is not monitoring software, not emergency help, not legal, medical or safeguarding advice, and not a guarantee about any child, phone or app. Phones and apps change. Each instruction shows the date it was last checked and links to the maker's own page; where the two differ, follow the maker's page.</p>
            </section>
            <section>
              <h2>8. If something is happening now.</h2>
              <p>Do not wait for us. If a child is in immediate danger call 999. For other urgent worries use the free page at /emergency, which points to the NSPCC, CEOP and Childline. We cannot advise on a live situation.</p>
            </section>
            <section>
              <h2>9. Your account.</h2>
              <p>You sign in with a link sent to your email address. The membership is for your household; please do not share your sign-in outside it.</p>
            </section>
            <section>
              <h2>10. Your answers.</h2>
              <p>The answers you give and your plan are kept in your browser on your own device, not on our servers. If you clear your browser's data they are gone, so download or print your plan if you want to keep it.</p>
            </section>
            <section>
              <h2>11. Changes.</h2>
              <p>We may improve or correct the content. If we ever stop the service during your 12 months we will refund the unused part.</p>
            </section>
            <section>
              <h2>12. Your legal rights.</h2>
              <p>Nothing in these terms takes away rights you have under UK consumer law. These terms are governed by the law of England and Wales.</p>
            </section>
            <p role="status">Local candidate: automatic expiry and renewal are not complete. The account shows purchase dates and supports a fictional refund rehearsal only. Checkout remains off for real payments.</p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
