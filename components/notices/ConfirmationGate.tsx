import React from "react";
import { claimSignedOff } from "../../lib/trust/claims";
import type { WaitingConfirmation } from "../../lib/notices/waiting";

/**
 * Team 12: shown in place of the library after the first payment, until the purchase confirmation has been
 * given (CCR 2013 reg 16(4)(b)). The membership opens once the email is delivered (the provider confirms
 * delivery) or, in a browser, once the buyer has downloaded this copy and says so. The apps hide the save (brief A8). The full confirmation is on the page, not behind a link.
 */
export function ConfirmationGate({ waiting }: { waiting: WaitingConfirmation }) {
  const paragraphs = waiting.rendered.text.split("\n\n").filter((p) => p.trim() && p.trim() !== "--");
  return (
    <main>
      <section className="page-hero">
        <div className="container narrow">
          <p className="eyebrow">Payment received</p>
          <h1 className="page-title">Your membership is ready. First, your confirmation.</h1>
          <p className="page-lede">This is your record of what you bought and of your 14 days to cancel. We are also emailing it to you, and your membership opens once that email has been delivered.{" "}
            <span data-kw-web-only>To start now, save a copy.</span>
            <span data-kw-app-only>The full confirmation is below. To save a copy, sign in at keepwise.uk in a web browser.</span></p>
          {/* In the apps the email opens the membership: the app can't save this .html attachment (brief A8). */}
          <form method="post" action="/api/notices/confirmation" data-kw-web-only>
            <input type="hidden" name="invoice" value={waiting.invoice} />
            <p><button className="button button-primary" type="submit">Save my confirmation</button></p>
          </form>
          {/* Pressed only once the file is there: a download can break off, and the membership must not open without the copy. */}
          <form method="post" action="/api/notices/confirmation" data-kw-web-only>
            <input type="hidden" name="invoice" value={waiting.invoice} />
            {/* The buyer's own word that the file arrived. The server also needs a download it sent (lib/notices/waiting.ts). */}
            {claimSignedOff("CLM-400-194") ? <p><label><input type="checkbox" name="saved" value="yes" required />{" "}The confirmation file has downloaded and I can open it.</label></p>
              : <input type="hidden" name="saved" value="yes" />}
            <p>Once it has downloaded, <button className="button button-secondary" type="submit">open your library</button></p>
          </form>
          <article aria-label="Your purchase confirmation" style={{ whiteSpace: "pre-wrap" }}>
            {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          </article>
        </div>
      </section>
    </main>
  );
}

/** A button to download a purchase confirmation again (members, and refunded buyers' records). */
export function ConfirmationDownload({ invoice, label = "Download your purchase confirmation" }: { invoice: string; label?: string }) {
  return (
    <form method="post" action="/api/notices/confirmation" data-kw-web-only>
      <input type="hidden" name="invoice" value={invoice} />
      <p><button className="button" type="submit">{label}</button></p>
    </form>
  );
}
