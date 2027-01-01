import React from "react";
import { Numbers } from "../safety/Dial";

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
  "If anyone is in immediate danger or someone is threatening violence, call 999 now. For police help that isn’t an emergency, call 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
  "If you’re worried, tell an adult you trust. If they can’t help, or the worry is about the adult with you, tell another adult you trust. If you’re under 19, you can call Childline free, any time, on 0800 1111 or contact Childline online at childline.org.uk. If someone checks your phone or browser, you can ask a trusted person to use another device, or speak to them in person.",
] as const;

export const HELP_SECTIONS = [
  { heading: "Someone can see or control my screen", lines: [
    "Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first. Otherwise, if someone is controlling your device from somewhere else, disconnect it from the internet now.",
  ] },
  { heading: "Money", brief: 5, lines: [
    "If the scammer is there with you or someone is coming to collect cash, cards or valuables, hang up on any scam call if you can do that without risk. Use a different phone line if you can. Call 999 now. Don’t wait to call 999. Don’t hand anything over. In Scotland, call 999 if the scam is happening right now, even if the scammer isn’t there with you. Elsewhere, if the scam is still happening and it isn’t an emergency, call the police on 101.",
    "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    "Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first.",
    "Still on a suspicious call? Hang up. If they rang your landline, use a different phone line. If you can’t, wait at least 15 minutes, then ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. It only counts if they answer and you recognise them. Never wait to call 999.",
    "If someone who hurts or controls you could be watching your phone or accounts, get help first, from a device they can’t check. Otherwise, if you sent money, approved a payment, shared a bank login, bank code or card details, got a bank code you didn’t ask for, someone asked you for a bank code, or they could see your bank screen: call your bank or payment provider now on the number on your card or statement, even if nothing has left the account. If you can call the bank yourself, do it now. Don’t wait for an adult. If the bank needs the adult who manages the account to report it, ask them to do that now. If you’re unsure, can’t reach them or are afraid to ask them, get help from another adult you trust straight away.",
    "Ask them to stop the payment and block any card at risk. Don’t wait for a scan.",
    "Gift card photo or code sent? Contact the shop or service that sold the gift card straight away, and the card brand if it’s different. Ask whether the card can be stopped. Tell a trusted adult. Keep the card and receipt. Don’t save or forward private pictures or videos.",
  ] },
  { heading: "My account", brief: 2, lines: [
    "Bank login, bank code, card details or a payment? Use the money steps above.",
    "Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first. Otherwise: school or work login? Tell their IT team now. Another account? If someone may have access to your email, secure that first. Use another device you trust. Open the app or website yourself. If you can sign in, change the password. If you can’t, use its account recovery, even if you see no alert.",
    "Remove forwarding rules and filters you didn’t set. Change any reused passwords, using different ones.",
    "Sign out other sessions and turn on two-step verification. Check purchases and bank activity, and tell your bank about anything unfamiliar. Warn contacts another way.",
    "A separate profile pretending to be you? Report impersonation on the platform, then block it. If it’s your own account, use the steps above.",
  ] },
  { heading: "A link", lines: [
    "Only opened a link? Close it if you can do that without risk. Paid, approved a payment, or entered bank details or a bank code? Use the money steps now. Entered another password or code? Use the account steps. Entered your address, timetable or ID details? Tell a trusted adult now. For ID, use the My photo or ID steps.",
    "If you entered nothing, approved nothing, paid nothing, downloaded nothing and installed nothing, watch for unusual activity.",
    "Already opened a download, or installed something someone asked you to? Stop using it. Keep that device offline if you can do that without risk, and don’t bank on it until it’s checked. If you gave the site permission to do something, get help checking that permission.",
    "Get help from someone you trust, not from the sender. On a phone, you can also contact your mobile provider. On a work or school device, tell IT now.",
  ] },
  { heading: "My photo or ID", lines: [
    "Someone pressuring or threatening you? Stop replying. Don’t send pictures or money, even if you already have. Tell a trusted adult now. For threats, follow ‘Report it’ now. If you’ve already paid or sent a gift card code or a photo of the card, use the money steps now too. More help at keepwise.uk/emergency.",
    "Shared a photo you’re worried about, someone else’s photo without permission, or a picture of an ID? Tell a trusted adult now.",
    "Ask the service, or an organiser you trust, for help removing it. Copies may remain.",
    "For an ID document, tell the organisation that issued it. Ask your bank to watch for anything unusual.",
  ] },
  { heading: "Report it", brief: 2, lines: [
    "Threats, blackmail or someone in danger? Get police help now: 999 in an emergency, otherwise 101. Don’t wait for an online report.",
    "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
    "Call 999 in an emergency, including if a crime is happening now or a serious crime is about to happen. In Scotland, also call 999 if the scam is happening right now. Elsewhere, for other ongoing scams, call 101. If you live in Scotland or it happened there, and it isn’t happening now, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK. For non-emergencies in England and Wales, call 101 if the victim is vulnerable, the suspect is known or easily identified in the UK, or a crime is about to happen. In Northern Ireland, call the police on 101 if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the victim may be vulnerable, or if the police could preserve evidence, prevent a loss or recover money already sent. For other scams in England, Wales or Northern Ireland, report to Report Fraud at reportfraud.police.uk or on 0300 123 2040. You can ask someone you trust to help.",
    "Unexpected money in your account? Don’t spend, withdraw or send it on, even “back”. Contact your bank now, or as soon as you can do that without risk if someone who watches your accounts frightens you.",
    "Someone trying to use your account to move money? Stop contact, tell your bank and an adult you trust, and report the approach to the police on 101 and to the platform.",
    "If there’s abuse, threats or danger, get help now. Don’t wait for the app.",
    "For a fake profile or another harmful post, report the post or account in the app, then block unwanted contact. If you can do it without opening any pictures or videos, note the username, link and date.",
    "In the UK, Report Harmful Content, run by SWGfL, offers advice about non-criminal harmful content. If the problem continues, check its reporting page for how long to wait before asking for a review.",
    "Anyone aged 13 or over can report for themselves. For a child under 13, a parent or guardian can fill in the form for them. If asking a parent or guardian could put you at risk, tell another adult you trust, such as a teacher, or contact Childline.",
    "The service has limited capacity, may not reply and cannot take reports of sexual images of under-18s. For those, tell a trusted adult or contact Childline.",
    "Only forward a scam text or email if it has no pictures or videos, passwords or sign-in codes. Never forward a private picture or video, even to report it. If you’re unsure, ask a trusted adult.",
    "Scam text message? Forward it free to 7726.",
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
export const PRETEND_NUMBERS = "The contacts on the pretend phone and in the practice cases are made up. Don’t dial them. The numbers in this box are real. In real life, you can dial 159 yourself if your bank and phone provider take part. Otherwise, use the number on your card or statement. Your phone provider sets the call charge. 159 will never call you.";

/** What the adult says and does if a child tells them something worrying (NSPCC guidance on responding to a disclosure). */
export const DISCLOSURE_SAY = "Thank you for telling me. I’m listening. You did the right thing. If someone has hurt you, it isn’t your fault.";
/** Opens the adult's script on screen (academy group F review: ages 8 to 12 can take the adult's job as theirs). */
export const DISCLOSURE_OPENER = "For the adult: what to do if a child tells you something worrying";
/** The lines before the spoken words: 999 first (shared script, course/drafts/disclosure-script-2026-12-27.md). */
export const DISCLOSURE_FIRST = [
  "If anyone is in immediate danger or someone is threatening violence, call 999 now. Call 999 now if there may have been an overdose or serious self-injury, or if you can’t keep them from harm.",
  "If none of those emergencies applies, but they need urgent mental health help and you can keep them from harm for now, stay with them and get urgent advice today. For urgent mental health help in England, Scotland or Wales, call 111 and choose the mental health option. In Northern Ireland, call Lifeline on 0808 808 8000.",
] as const;
export const DISCLOSURE_STEPS = [
  "Let them speak at their own pace, and ask only what you need to know to check whether anyone is in danger. Don’t investigate or confront anyone, and don’t promise to keep it secret. Tell them who you’ll tell and what happens next.",
  "Don’t open, view, ask to see, save, screenshot, copy, download or forward any pictures or videos that are, or might be, intimate or sexual.",
  "If they’re frightened of you, or of someone at home or school, help them reach another adult they trust, or Childline. Don’t tell the person they fear.",
  "If a child may be unsafe, don’t wait for a helpline to open. Call the police on 101, or contact children’s social services where the child lives. In Scotland, that’s the council’s social work service. In Northern Ireland, that’s the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
  "For advice about a child, call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm.",
  "Children and young people under 19 can call Childline free, any time, on 0800 1111.",
  "If they’re 18, they can still call Childline until their 19th birthday. If the person telling you is 18 or over, you suspect abuse, exploitation or neglect, and it isn’t an emergency, help them call the police on 101 or contact the council’s adult social care team. In Scotland, that’s the council’s social work service. In Northern Ireland, that’s the Adult Protection Gateway Service at the local Health and Social Care Trust. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. Don’t involve anyone who may be harming them.",
  "Afterwards, write down what they said, in their words, and when. Keep the note private and somewhere anyone who may be harming them can’t find it. Don’t use a shared device or account, or the family sheet.",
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
    "For the adult: if a child tells you something worrying.", ...DISCLOSURE_FIRST, `Stop the activity and say: “${DISCLOSURE_SAY}”`, ...DISCLOSURE_STEPS,
    "See what to do next, including pressure or threats: keepwise dot UK slash emergency.",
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
  const disclosureLines = (
    <>
      {DISCLOSURE_FIRST.map(line => <p key={line}><Numbers>{line}</Numbers></p>)}
      <p>Stop the activity and say: &ldquo;{DISCLOSURE_SAY}&rdquo;</p>
      {DISCLOSURE_STEPS.map(line => <p key={line}><Numbers>{line}</Numbers></p>)}
    </>
  );
  return (
    <aside id={id} className={className} aria-labelledby={id ? `${id}-title` : undefined}>
      <h2 id={id ? `${id}-title` : undefined} className={headingClass}>Help now</h2>
      {HELP_URGENT.map(line => <p key={line}><Numbers>{line}</Numbers></p>)}
      <p><strong>What happened?</strong></p>
      {HELP_SECTIONS.map((section, index) => {
        const shown = "brief" in section ? section.brief : 1;
        const first = section.lines.slice(0, shown);
        const rest = section.lines.slice(shown);
        return (
          <React.Fragment key={section.heading}>
            <p><strong>{section.heading}</strong></p>
            {first.map(line => <p key={line}><Numbers>{line}</Numbers></p>)}
            {rest.length > 0 && (brief
              ? (
                <details>
                  <summary>More steps<span className="visually-hidden">: {section.heading}</span></summary>
                  {rest.map(line => <p key={line}><Numbers>{line}</Numbers></p>)}
                </details>
              )
              : rest.map(line => <p key={line}><Numbers>{line}</Numbers></p>))}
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
      {brief ? (
        <details>
          <summary>{DISCLOSURE_OPENER}</summary>
          {disclosureLines}
        </details>
      ) : (
        <>
          <p><strong>For the adult: if a child tells you something worrying</strong></p>
          {disclosureLines}
        </>
      )}
      <p>See what to do next, including pressure or threats: <a href="/emergency">{EMERGENCY_ADDRESS}</a></p>
    </aside>
  );
}
