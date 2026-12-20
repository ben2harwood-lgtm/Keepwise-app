import React from "react";

/**
 * Help that must never be more than one step away (Astra advice reviews, 20 Dec 2026: round 1 findings 1, 2, 6, 28;
 * round 2 findings 1, 2, 5, 6, 7). One wording for the player, every paper version and the standalone printed plan,
 * always outside the answer key. Emergency lines (999) need a human editor's sign-off before merge: see the PR
 * template and docs/LANES.md. Sources (read 20 Dec 2026): Police.uk, Childline, NSPCC, Ofcom, NCSC, Report Fraud,
 * Police Scotland, Stop Scams UK.
 */
export const HELP_NOW = [
  "If someone is in immediate danger, or a serious crime is happening or has just happened, call 999 now. For non-emergency police help, call 101.",
  "If you’re worried, tell an adult you trust. If they can’t help, or the worry is about the adult with you, tell another adult you trust. Children can call Childline free on 0800 1111.",
  "Opened a suspicious link on your phone? Close it, and don’t use that phone for banking until it’s been checked.",
  "Bank code, bank or card details, or money gone? Call your bank or card provider now from another phone, using the number on the card. Gift card code or photo sent? Contact the shop or gift card company now. School or work login? Tell their IT team now. Any other sign-in code or password? Open the service yourself on a trusted device and start its account recovery.",
  "For a fraud or account break-in that has already happened: in England, Wales or Northern Ireland, report it at reportfraud.police.uk or on 0300 123 2040. If you live in Scotland or it happened there, call Police Scotland on 101. You can ask someone you trust to help.",
  "Forward suspicious texts, or text the caller’s number, free to 7726. Forward suspicious emails to report@phishing.gov.uk. In an app, report the message or profile, then block the sender. These steps don’t tell your bank.",
  "You can report now. A reply may take time. Don’t wait for a website or helpline if someone is in danger.",
] as const;

/** Practice numbers versus real help numbers. */
export const PRETEND_NUMBERS = "The contacts on the pretend phone and in the practice cases are made up. Don’t dial them. The numbers in this box are real. In real life, 159 can connect you to your bank if your bank and phone provider take part. Call charges vary.";

/** What the adult says and does if a child tells them something worrying (NSPCC guidance on responding to a disclosure). */
export const DISCLOSURE_SAY = "Thank you for telling me. I’m listening. You did the right thing.";
export const DISCLOSURE_STEPS = [
  "Let them speak at their own pace. Ask only what you need to know to check whether anyone is in danger now.",
  "Don’t investigate, ask to see pictures, forward anything, promise to keep it secret or confront anyone. Tell them who you’ll tell and what happens next.",
  "If you suspect abuse, contact your local children’s services or the police. For advice about a child, call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm.",
] as const;

/** Printed address for the emergency signpost, readable offline. */
export const EMERGENCY_ADDRESS = "keepwise.uk/emergency";

export function HelpStrip({ id, className, headingClass }: { id?: string; className?: string; headingClass?: string }) {
  return (
    <aside id={id} className={className} aria-labelledby={id ? `${id}-title` : undefined}>
      <h2 id={id ? `${id}-title` : undefined} className={headingClass}>Help now</h2>
      {HELP_NOW.map(line => <p key={line}>{line}</p>)}
      <p>{PRETEND_NUMBERS}</p>
      <p>
        <strong>For the adult:</strong> if a child tells you something worrying, stop the activity and say, &ldquo;{DISCLOSURE_SAY}&rdquo; {DISCLOSURE_STEPS.join(" ")}
      </p>
      <p>More on what to do now: <a href="/emergency">{EMERGENCY_ADDRESS}</a></p>
    </aside>
  );
}
