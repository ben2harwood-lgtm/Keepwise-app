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
  { heading: "Someone can see or control my screen", lines: [
    "Can someone see or control your screen? Disconnect that device from the internet now. Borrow another phone or get help in person.",
  ] },
  { heading: "Money", brief: 2, lines: [
    "Sent money, approved a payment, or shared a bank login, bank code or card details? Could they see your bank screen? Call your bank or payment provider now on the number on your card or statement, even if nothing has left the account.",
    "Ask them to stop the payment and block any card at risk. Use another phone if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them. Don’t wait for a scan.",
    "Gift card photo or code sent? Tell a trusted adult now.",
    "Contact the card brand straight away, then the shop where you bought it. Keep the card, receipt and messages.",
  ] },
  { heading: "My account", brief: 2, lines: [
    "Bank password, banking code, card details or a payment you approved? Call the bank now, even if nothing has left the account. Use the number on your card or statement.",
    "School or work login? Tell their IT team now. Another password or sign-in code? On a different device you trust, change the password now if you can still sign in, or start the service’s own account recovery if you can’t, even if you see no alert.",
    "Secure your email first if it’s at risk. Remove forwarding rules and filters you didn’t set. Change affected and reused passwords, using different ones.",
    "Sign out other sessions and turn on two-step verification. Check purchases and bank activity, and tell your bank about anything unfamiliar. Warn contacts another way.",
    "If someone got into your real account, change the password if you can still sign in, or use the service’s account recovery if you can’t. For a separate profile pretending to be you, report impersonation on the platform.",
  ] },
  { heading: "A link", lines: [
    "Only opened a link? Close it. If you entered nothing, downloaded nothing and installed nothing, watch for unusual activity.",
    "Downloaded a file? Leave it closed.",
    "Installed something someone asked you to, or think someone has access? Keep that device offline and don’t bank on it until it’s checked. Get help removing the app.",
    "Get help checking the device and run a full scan if you have antivirus. On a phone, contact your mobile provider. On a work device, tell IT now.",
  ] },
  { heading: "My photo or ID", lines: [
    "Shared a photo of yourself or someone else, or a picture of an ID? Tell a trusted adult now.",
    "Ask the organiser or service to help remove it. Copies may remain.",
    "For an ID document, tell the organisation that issued it. Ask your bank to watch for anything unusual.",
  ] },
  { heading: "Report it", lines: [
    "Threats, blackmail or someone in danger? Get police help now: 999 in an emergency, otherwise 101.",
    "For a crime happening now, call 999. If it isn’t an emergency, call 101. Don’t wait for an online report.",
    "If you live in Scotland or it happened there, call Police Scotland on 101. Otherwise report fraud or cyber crime in England, Wales or Northern Ireland at reportfraud.police.uk or on 0300 123 2040. You can ask someone you trust to help.",
    "Money arrived that you didn’t expect, or someone wants you to pass money on? Don’t spend, withdraw or send it on, even “back”. Tell your bank now. Then tell police on 101 and report the account where it contacted you.",
    "For a fake profile or another harmful post, report the post or account in the app first. Block unwanted contact.",
    "Keep the direct link to the exact post or profile, the username, date and the platform’s reply. Warn friends another way if it’s pretending to be you.",
    "At least 48 hours after reporting, check whether reportharmfulcontent.com covers the harm and the service. Send the link and any reply.",
    "Under 13? Ask a parent or guardian to submit it.",
    "You may get no reply. Don’t wait for this if there’s abuse or danger.",
    "Forward only ordinary scam messages. Never forward a private picture or video of someone, even to report it. These don’t replace contacting your bank or the police.",
    "SMS? Forward it free to 7726.",
    "A suspicious call to your mobile? Text the word “Call” and their number to 7726.",
    "Scam email? Forward it to report@phishing.gov.uk.",
    "Scam website? Use “Report a suspicious website” at ncsc.gov.uk. Don’t open the suspect link.",
    "App message? Report it in the app, then block the sender.",
    "You can report now. A reply may take time. Don’t wait for a website or helpline if someone is in danger.",
  ] },
] as const;

/** Every Help now line in order, for checks and speech. */
export const HELP_NOW: readonly string[] = [...HELP_URGENT, ...HELP_SECTIONS.flatMap(section => section.lines)];

/** Practice numbers versus real help numbers. */
export const PRETEND_NUMBERS = "The contacts on the pretend phone and in the practice cases are made up. Don’t dial them. The numbers in this box are real. In real life, 159 connects you to your own bank and covers most UK current accounts. Your phone provider sets the call charge. 159 will never call you.";

/** What the adult says and does if a child tells them something worrying (NSPCC guidance on responding to a disclosure). */
export const DISCLOSURE_SAY = "Thank you for telling me. I’m listening. You did the right thing.";
export const DISCLOSURE_STEPS = [
  "If someone is in danger now, call 999 first. Otherwise, let them speak at their own pace, and ask only what you need to know to check whether anyone is in danger.",
  "Don’t investigate or confront anyone, and don’t promise to keep it secret. Don’t view, ask to see, save, screenshot, copy or forward any pictures or videos. Tell them who you’ll tell and what happens next.",
  "If you suspect abuse, contact your local children’s services (in Scotland, your council’s social work service; in Northern Ireland, the Gateway team at your local Health and Social Care Trust) or the police on 101. For advice about a child, call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm.",
  "Afterwards, write down what they said, in their words, and when.",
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

/** One section of Help now, for “Hear this section”. */
export function helpSectionSpeech(index: number): string {
  const section = HELP_SECTIONS[index];
  return section ? [`${section.heading}.`, ...section.lines].join(" ") : "";
}

export const HEAR_SECTION = "Hear this section";

/**
 * Help now. On screen (`brief`), each section shows its first action, with the rest one tap away under
 * "More steps" (Astra round 7, finding 21). Paper always prints every line. `onHear` adds a "Hear this section"
 * button to each section; `controls` (Pause, Resume, Stop) sits beside the section being read.
 */
export function HelpStrip({ id, className, headingClass, onHear, brief = false, activeSection, controls }: {
  id?: string; className?: string; headingClass?: string; onHear?: (text: string, index: number) => void;
  brief?: boolean; activeSection?: number; controls?: React.ReactNode;
}) {
  return (
    <aside id={id} className={className} aria-labelledby={id ? `${id}-title` : undefined}>
      <h2 id={id ? `${id}-title` : undefined} className={headingClass}>Help now</h2>
      {HELP_URGENT.map(line => <p key={line}>{line}</p>)}
      <p><strong>What happened?</strong></p>
      {HELP_SECTIONS.map((section, index) => {
        const shown = "brief" in section ? section.brief : 1;
        const first = section.lines.slice(0, shown);
        const rest = section.lines.slice(shown);
        return (
          <React.Fragment key={section.heading}>
            <p><strong>{section.heading}</strong></p>
            {first.map(line => <p key={line}>{line}</p>)}
            {rest.length > 0 && (brief
              ? (
                <details>
                  <summary>More steps<span className="visually-hidden">: {section.heading}</span></summary>
                  {rest.map(line => <p key={line}>{line}</p>)}
                </details>
              )
              : rest.map(line => <p key={line}>{line}</p>))}
            {onHear && (
              <p role="group" aria-label={section.heading}>
                <button type="button" onClick={() => onHear(helpSectionSpeech(index), index)}>{HEAR_SECTION}<span className="visually-hidden">: {section.heading}</span></button>
                {activeSection === index && controls}
              </p>
            )}
          </React.Fragment>
        );
      })}
      <p>{PRETEND_NUMBERS}</p>
      <p>
        <strong>For the adult:</strong> if a child tells you something worrying, stop the activity and say, &ldquo;{DISCLOSURE_SAY}&rdquo;
      </p>
      {DISCLOSURE_STEPS.map(line => <p key={line}>{line}</p>)}
      <p>More on what to do now, including pressure or threats: <a href="/emergency">{EMERGENCY_ADDRESS}</a></p>
    </aside>
  );
}
