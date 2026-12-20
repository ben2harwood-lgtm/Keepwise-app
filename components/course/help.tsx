import React from "react";

/**
 * Help that must never be more than one step away (Astra advice reviews, 20 Dec 2026: round 1 findings 1, 2, 6, 28;
 * round 2 findings 1, 2, 5, 6, 7). One wording for the player, every paper version and the standalone printed plan,
 * always outside the answer key. Emergency lines (999) need a human editor's sign-off before merge: see the PR
 * template and docs/LANES.md. Sources (read 20 Dec 2026): Police.uk, Childline, NSPCC, Ofcom, NCSC, Report Fraud,
 * Police Scotland, Stop Scams UK.
 */
/**
 * Help now in short labelled sections (Astra advice review round 5, finding 18): urgent help and a trusted adult
 * first, then each immediate action beside its trigger, in blocks of at most three sentences.
 */
export const HELP_URGENT = [
  "If someone is in immediate danger, or a serious crime is happening or has just happened, call 999 now. For non-emergency police help, call 101.",
  "If you’re worried, tell an adult you trust. If they can’t help, or the worry is about the adult with you, tell another adult you trust. If you’re under 19, you can call Childline free on 0800 1111 or contact Childline online at childline.org.uk.",
] as const;

export const HELP_SECTIONS = [
  { heading: "Someone has control", lines: [
    "If someone can control your device, disconnect it from the internet now. Borrow a phone or get help in person.",
  ] },
  { heading: "Money or bank details", lines: [
    "Approved a payment, sent money or shared a bank code, bank login or card details? Call your bank or payment provider now on the number on your card or statement. Use another phone if you can.",
    "Ask them to stop the payment and block any card at risk. Don’t wait for a debit, a scan or an adult.",
    "Gift card photo or code sent? Tell a trusted adult now. Contact the seller straight away and the card brand too if different. Keep the card, receipt and messages.",
  ] },
  { heading: "A link or download", lines: [
    "Opened a suspicious link? Close it. If you typed a password, use another device you trust to get the account back now.",
    "Don’t bank on that device until it’s been checked. On a phone, contact your mobile provider. On a work device, tell IT now.",
    "Leave downloaded files closed. Get help checking the device and run a full scan if you have antivirus.",
  ] },
  { heading: "My account", lines: [
    "Shared a sign-in code or password? Tell school or work IT now if it’s their device or login. For anything else, use a different device you trust and the service’s own recovery page now, even if you see no alert.",
    "If your email may be at risk, secure it first. Check filters and remove forwarding rules you didn’t set. Change the password and any others you reused, using different passwords.",
    "Sign out all devices and apps, turn on two-step verification and update your devices. Check purchases and bank activity. Tell your bank immediately about anything unfamiliar, and warn contacts another way.",
    "If someone got into your real account, use the service’s account recovery now. For a separate profile pretending to be you, report impersonation on the platform.",
    "Keep the profile link, username, date and the platform’s full reply if you get one. Report it there first, then block it. Warn friends another way.",
    "Still unresolved after at least 48 hours? Check whether reportharmfulcontent.com covers the platform and send the link and any reply. Under 13? Ask a parent or guardian to submit it. You may get no reply. Don’t wait for this if there’s abuse or danger.",
  ] },
  { heading: "Report it", lines: [
    "For a crime happening now, contact local police straight away. If it isn’t an emergency, call 101. Don’t wait for an online report.",
    "If you live in Scotland or it happened there, call Police Scotland on 101. Otherwise report fraud or cyber crime in England, Wales or Northern Ireland at reportfraud.police.uk or on 0300 123 2040. You can ask someone you trust to help.",
    "Asked to receive money and pass it on for someone? Tell police on 101 and report the account too.",
    "Forward only ordinary scam messages. Never forward a private picture of someone, even to report it. These don’t replace contacting your bank or the police.",
    "SMS? Forward it free to 7726. A suspicious mobile caller? Text their number to 7726. Scam email? Forward it to report@phishing.gov.uk.",
    "Scam website? Use “Report a suspicious website” at ncsc.gov.uk. Don’t open the suspect link. App message? Report it in the app, then block the sender.",
    "You can report now. A reply may take time. Don’t wait for a website or helpline if someone is in danger.",
  ] },
] as const;

/** Every Help now line in order, for checks and speech. */
export const HELP_NOW: readonly string[] = [...HELP_URGENT, ...HELP_SECTIONS.flatMap(section => section.lines)];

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

/**
 * Everything in the Help now box, in the same order, for Read Help now (Astra round 4, blocker 4): urgent help,
 * the incident lines, the pretend-number warning, the adult's response and the help address, read as words.
 */
export function helpSpeech(): string {
  return [
    "Help now.", ...HELP_URGENT, "What happened?", ...HELP_SECTIONS.flatMap(section => [`${section.heading}.`, ...section.lines]), PRETEND_NUMBERS,
    `For the adult: if a child tells you something worrying, stop the activity and say, “${DISCLOSURE_SAY}”`, ...DISCLOSURE_STEPS,
    "More on what to do now, including pressure or threats: keepwise dot UK slash emergency.",
  ].join(" ");
}

export function HelpStrip({ id, className, headingClass }: { id?: string; className?: string; headingClass?: string }) {
  return (
    <aside id={id} className={className} aria-labelledby={id ? `${id}-title` : undefined}>
      <h2 id={id ? `${id}-title` : undefined} className={headingClass}>Help now</h2>
      {HELP_URGENT.map(line => <p key={line}>{line}</p>)}
      <p><strong>What happened?</strong></p>
      {HELP_SECTIONS.map(section => (
        <React.Fragment key={section.heading}>
          <p><strong>{section.heading}</strong></p>
          {section.lines.map(line => <p key={line}>{line}</p>)}
        </React.Fragment>
      ))}
      <p>{PRETEND_NUMBERS}</p>
      <p>
        <strong>For the adult:</strong> if a child tells you something worrying, stop the activity and say, &ldquo;{DISCLOSURE_SAY}&rdquo; {DISCLOSURE_STEPS.join(" ")}
      </p>
      <p>More on what to do now, including pressure or threats: <a href="/emergency">{EMERGENCY_ADDRESS}</a></p>
    </aside>
  );
}
