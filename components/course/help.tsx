import React from "react";

/**
 * Help that must never be more than one step away (Astra advice review, 20 Dec 2026, findings 1, 2, 6 and 28).
 * One wording for the player, the paper version (printed, outside the answer key) and the adult panel.
 * Emergency lines (999) need a human editor's sign-off before merge: see the PR template and docs/LANES.md.
 * Sources (read 20 Dec 2026): Police.uk (999 and 101), Childline, NSPCC, Ofcom and NCSC (7726, report@phishing.gov.uk),
 * Report Fraud, Police Scotland.
 */
export const HELP_NOW = [
  "If someone is in immediate danger, call 999 now. For a crime that isn’t an emergency, call police on 101.",
  "If you’re worried, tell an adult you trust. If they can’t help, or the worry is about them, tell another adult you trust. Children can call Childline free on 0800 1111.",
  "Money, card details or a code gone to a scam? Contact the bank now through its app or the number on the card. Then report the fraud at reportfraud.police.uk or on 0300 123 2040. In Scotland, call Police Scotland on 101.",
  "Forward scam texts free to 7726 and suspicious emails to report@phishing.gov.uk. For a message in an app, use Report, then Block.",
  "You can report now. A reply may take time. Don’t wait for a website or helpline if someone is in danger.",
] as const;

/** Every phone number inside a practice case is made up. */
export const PRETEND_NUMBERS = "Numbers inside the practice cases are pretend. Don’t dial them. The help numbers in this box are real.";

/** What the adult says and does if a child tells them something worrying (NSPCC guidance on responding to a disclosure). */
export const DISCLOSURE_SAY = "Thank you for telling me. I’m listening. You did the right thing.";
export const DISCLOSURE_STEPS = [
  "Let them speak at their own pace. Ask only what you need to know to check whether anyone is in danger now.",
  "Don’t investigate, promise to keep it secret or confront the person. Tell them who you’ll tell and what happens next.",
  "If you suspect abuse, contact your local children’s services or the police. For advice about a child, call the NSPCC Helpline on 0808 800 5000.",
] as const;

export function HelpStrip({ id, className, headingClass }: { id?: string; className?: string; headingClass?: string }) {
  return (
    <aside id={id} className={className} aria-labelledby={id ? `${id}-title` : undefined}>
      <h2 id={id ? `${id}-title` : undefined} className={headingClass}>Help now</h2>
      {HELP_NOW.map(line => <p key={line}>{line}</p>)}
      <p>{PRETEND_NUMBERS} <a href="/emergency">More on what to do now</a>.</p>
    </aside>
  );
}
