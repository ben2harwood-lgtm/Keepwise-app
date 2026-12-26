/**
 * Corrections to /emergency and /first-hour from Astra's answers of 26 December 2026 (A09, A10, A12, A18, A23).
 * Final words and reasons: emergency-pages/after-astra-26-dec/.
 *
 * HELD. Both pages keep their present words until the recheck is clean and Ben has signed every line here.
 * The change that sets this to false records those approvals too; tests/safety/help-page-lines.test.tsx fails otherwise.
 */
export const helpPageLinesHeld = (): boolean => true;

/** Shared by both pages. */
const STILL_HAPPENING = "Is it still happening? Call 999 if someone is coming to collect cash or a card, and don't hand anything over. If it's still happening but nobody is coming, call the police on 101.";
const NI_POLICE = "In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the person is vulnerable, or if the police could stop more money going.";
const NI_101 = "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.";

/** Who each domestic abuse line is for matters: a man or a child sent to the wrong one may be turned away. */
const ABUSE_LINES = "England, for women: 0808 2000 247. England, for anyone, including men: Victim Support, 0808 168 9111. Scotland, for anyone: 0800 027 1234. Wales, for anyone: 0808 80 10 800. Northern Ireland, for anyone aged 18 or over: 0808 802 1414. If you're under 19: Childline, 0800 1111.";
/** For a child reading a card written to a parent. */
const ARE_YOU_THE_CHILD = "Is this happening to you, or has it happened? It isn't your fault. Tell an adult you trust, such as a teacher. If they don't help, or you're afraid of someone at home or school, tell a different adult you trust. Don't tell the person you're afraid of. Childline (under-19s): 0800 1111.";

export const EMERGENCY_LINES = {
  FIND: "Otherwise, find your situation below.",
  NI_101,
  // The blackmail card.
  WHO: "Someone is threatening you or your child, or threatening to share a picture, a video or a secret, unless you pay or do what they want.",
  SUPPORT: "Call 999 now if there may have been an overdose or serious self-injury, or if you can't keep yourself or someone else from harm. If you or your child are struggling to cope, call Samaritans free, any time, on 116 123.",
  STOP: "Stop replying. Don't pay, don't send any more images or videos, and don't agree to meet.",
  PAID: "If you've paid, or shared bank details, call your bank now on the number on your card or statement.",
  PROOF: "You can report it without evidence. If you can do it without opening any pictures or videos, write down their usernames, what they said and any payment details. Then report the account in the app and block them. Don't put off blocking to collect evidence. Don't delete the chat, and never screenshot a nude or sexual image or video.",
  // Also on the picture card.
  IMG_WARNING: "Don't open, save, screenshot, copy, download or forward a nude or sexual image or video of an under-18, and don't ask a child to show or resend it.",
  TELL_ADULT: "If you're under 18, tell an adult you trust, such as a teacher. If they don't help, or you're afraid of someone at home or school, tell a different adult you trust. Don't tell the person you're afraid of.",
  OWN_COPY: "They need to have it on their own device already. Never get another copy to use it.",
  // The other cards.
  GROOMING_NOW: "Is your child going to meet them, already with them, or missing? Call 999 now. Don't confront the person, and don't arrange a meeting yourself.",
  ARE_YOU_THE_CHILD,
  SCAM_SCREEN: "Hang up, stop replying and don't send any more money. Can someone see or control your screen, or did you install an app they told you to? Disconnect that device from the internet now.",
  STILL_HAPPENING,
  NI_POLICE,
  HARM_FIRST: "If someone is threatening a child, or may be abusing one, contact the police first: 999 if anyone is in immediate danger, 101 if not. Have you come across what looks like a sexual picture or video of a child? Don't open, save or share it. Report its web address to the Internet Watch Foundation.",
  HARM_OTHER: "For anything else, report it to the platform first.",
  NIGHT: "If a child may be unsafe, don't wait for a helpline to open. Call 999 if they're in immediate danger. Otherwise call the police on 101, or contact children's social services where the child lives. In Northern Ireland, that's the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times.",
} as const;

/** A situation the page had no card for. It opens with the lines above. */
export const HURT_CHILD_HELP = {
  TITLE: "Your child has been hurt or sexually assaulted",
  EMERGENCY: "Call 999 now if they're seriously hurt or anyone is in danger.",
  OTHERWISE: "Otherwise, get medical help today, and call the police on 101 or your local children's social services now. After a sexual assault, ask them about specialist medical care. You don't need evidence, and don't wait for the school.",
  CHILD: "Tell your child you believe them and it isn't their fault. Don't promise to keep it secret, and don't speak to the person who did it.",
} as const;

export const FIRST_HOUR_LINES = {
  STILL_HAPPENING,
  SCREEN: "Can someone see or control your screen, or did you install an app they told you to? Disconnect that device from the internet now: turn off its Wi-Fi and mobile data, or unplug its network cable. Then use a different phone if you can.",
  PAID_BY_CARD: "Paid by card? Call your card provider in the same way.",
  WATCHED: `Could someone who hurts or controls you be watching this device? Use one they can't check, and get domestic abuse advice before you remove apps, change passwords or warn anyone. ${ABUSE_LINES}`,
  EMAIL_FIRST: "Once you've dealt with the bank, secure your email first, because it can be used to reset many other accounts. Then banking, then anything that uses the same password.",
  DONT_REOPEN: "Don't reopen links, attachments or pictures to collect evidence.",
  NI_POLICE,
  NI_101,
  OUTCOME: "We can't tell you whether you'll get money back. Your bank has to look at your claim, and you can challenge its answer.",
  TRANSFER: "Since 7 October 2024, UK banks and payment firms have had to reimburse many victims of these scams when the money went by Faster Payments or CHAPS to someone else's UK account, up to £85,000 per claim. Report it straight away, and within 13 months at most. They can take off up to £100, and they can refuse in a few cases, such as gross negligence, which is a high bar. If something about your circumstances made it harder for you to protect yourself from this scam, tell your bank, because then they can't take off the £100 or refuse for gross negligence. A dispute with a genuine business isn't covered.",
  CARD: "Ask your card provider about a chargeback straight away, because there are time limits. If you paid at least part of it on a credit card and the item's cash price was more than £100 and no more than £30,000, Section 75 of the Consumer Credit Act may also help if what you bought never came or wasn't as described.",
  NOT_AGREED: "Different rules apply. Tell your bank straight away, and within 13 months at most, that it was taken without your permission. It usually has to refund you.",
  OTHER_MONEY: "The rules above usually don't cover these, but report it anyway, and act fast. For cryptocurrency, contact the exchange you used and your bank. For a gift card, contact the card company, using its official details, and ask if it can freeze what's left.",
  DISAGREE: "You normally have six months from the bank's final answer.",
  TELL_TITLE: "Tell someone you trust",
  LOW: "If you may hurt yourself, or can't keep yourself safe, call 999 now.",
  HACKED_WATCHED: "Could a partner, an ex or someone close to you be watching your accounts or your phone? If you're afraid of them, get domestic abuse advice first, from a device they can't check. Otherwise, if money or bank details may be at risk, call your bank now.",
  HACKED: "On a device you trust, use the service's own recovery page: type its address yourself, never use a link from a message. Start with your email account. Change the password, sign out all other devices, turn on 2-step verification, and check the recovery phone and email. In your email settings, remove any forwarding rules or filters you didn't set up. Then tell your contacts not to trust messages from that account for now.",
  THEFT: "Call 999 now if the theft is happening or has just happened, the person who took the phone may still be nearby, someone has been hurt or threatened, or anyone feels unsafe.",
  LOCK: "From another device you trust, try to lock the phone. Open Find My for an iPhone or Find Hub for Android and mark the phone as lost.",
  PHONE_BANK: "If the missing phone has banking apps or payment cards on it, or a bank card was with it, contact each bank or card provider straight away, whether the phone was lost or stolen. Use another phone and the number on your card or statement. Ask them to secure banking access on the missing phone and suspend its wallet payments. Report any payment you don't recognise. Don't wait for the lock to work.",
  SIM: "Call your mobile network to block the SIM even if you couldn't lock the phone. Then change your email and banking passwords.",
  THEFT_REPORT: "For a theft that isn't an emergency, call 101 or report it on your police force's website. Don't go to a place shown on the map yourself.",
  // The easy-read version.
  EASY_DISCONNECT: "Can they see or control your phone or computer? Did you install an app they asked you to use? If the answer to either is yes, disconnect that device from the internet now: turn off its Wi-Fi and mobile data, or unplug its network cable.",
  EASY_COLLECT: "Is someone coming to collect cash or a card? Phone 999 now. Do not give them anything.",
  EASY_WATCHED: `Could someone who hurts you or controls you see this phone or computer? Do not change anything yet. Use a phone or computer they can't check. Get domestic abuse advice first. ${ABUSE_LINES}`,
  EASY_NI: "Northern Ireland: phone the police on 101 if any of these is true. It happened in the last 24 hours. You know who did it and they live in Northern Ireland. The person needs extra care or support. The police could stop more money going. On Tesco Mobile or giffgaff, phone 028 9065 0222, not 101.",
  EASY_7726: "Only forward a scam text to 7726 if it has no pictures or videos. It is free.",
  EASY_REFUND: "Some bank transfers must be refunded. Tell your bank now. You have 13 months at most.",
  EASY_LOW: "Might you hurt yourself? Phone 999 now.",
} as const;

/** Every line that needs a recorded approval before the hold comes off, as it reads on the page. */
export const HELP_PAGE_LINES: readonly string[] = [
  ...new Set([...Object.values(EMERGENCY_LINES), ...Object.values(HURT_CHILD_HELP), ...Object.values(FIRST_HOUR_LINES)]),
];
