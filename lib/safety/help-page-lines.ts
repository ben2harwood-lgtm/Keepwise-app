/**
 * Corrections to /emergency and /first-hour from Astra's answers of 26 December 2026 (A09, A10, A12, A18, A23).
 * Final words and reasons: emergency-pages/after-astra-26-dec/.
 *
 * HELD. Both pages keep their present words until the recheck is clean and Ben has signed every line here.
 * The change that sets this to false records those approvals too; tests/safety/help-page-lines.test.tsx fails otherwise.
 */
export const helpPageLinesHeld = (): boolean => true;

/** Shared by both pages. */
const STILL_HAPPENING = "If the scammer is there with you or someone is coming to collect cash, cards or valuables, hang up on any scam call. Use a different phone line if you can. Call 999 now. Don't hand anything over. If the scam is still happening and it isn't an emergency, call the police on 101.";
const NI_POLICE = "In Northern Ireland, call the police on 101 instead if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the victim may be vulnerable, or if the police could preserve evidence or prevent a loss.";
const SCOTLAND = "If you live in Scotland or it happened there, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK.";
/** Ben signed the earlier wording, which missed someone who has a mobile but rings the bank on the same landline. */
const LANDLINE = "Hang up. Use a different phone line if you can. If you call your bank on the landline they rang, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes after hanging up, because the scammer may still be connected.";
const NI_101 = "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.";

/** Who each domestic abuse line is for matters: a man or a child sent to the wrong one may be turned away. */
const ABUSE_LINES = "England, for women: 0808 2000 247. England, for anyone, including men: Victim Support, 0808 168 9111. Scotland, for anyone: 0800 027 1234. Wales, for anyone: 0808 80 10 800. Northern Ireland, for anyone aged 18 or over: 0808 802 1414. If you're under 19: Childline, 0800 1111.";
/** Before anything an abuser could notice: disconnecting a device, removing an app, changing a password, calling the bank. */
const WATCHED = "Could someone who hurts or controls you be watching this device or your accounts? If you're afraid of them, don't change anything yet. Use a device they can't check and get domestic abuse advice first.";
/** For a child reading a card written to a parent. */
const ARE_YOU_THE_CHILD = "Is this happening to you, or has it happened? It isn't your fault. Tell an adult you trust, such as a teacher. If they don't help, or you're afraid of someone at home or school, tell a different adult you trust. Don't tell the person you're afraid of. Childline (under-19s): 0800 1111.";

export const EMERGENCY_LINES = {
  FIND: "Otherwise, find your situation below.",
  NI_101,
  MISSING: "Think your child is missing? Call 999 now if they're a young child, may be in danger, or you're not sure. Otherwise call 101 now. You don't have to wait 24 hours. Then read the missing child help.",
  // The blackmail card.
  WHO: "Someone is threatening you or your child, or threatening to share a picture, a video or a secret, unless you pay or do what they want.",
  SUPPORT: "Call 999 now if there may have been an overdose or serious self-injury, or if you can't keep yourself or someone else from harm. If you or your child are struggling to cope, call Samaritans free, any time, on 116 123.",
  STOP: "Stop replying. Don't pay, don't send any more images or videos, and don't agree to meet.",
  PAID: "If you're afraid of someone who watches your accounts or phone, get domestic abuse advice first, from a device they can't check. If you've paid or shared bank details, call your bank on the number on your card or statement as soon as you can do that without risk.",
  PROOF: "You can report it without evidence. If you can do it without opening any pictures or videos, write down their usernames, what they said and any payment details. Then report the account in the app and block them. Don't put off blocking to collect evidence. Don't delete the chat, and never screenshot a nude or sexual image or video.",
  // Also on the picture card.
  IMG_WARNING: "Don't open, save, screenshot, copy, download or forward a nude or sexual image or video of an under-18, and don't ask a child to show or resend it.",
  TELL_ADULT: "If you're under 18, tell an adult you trust, such as a teacher. If they don't help, or you're afraid of someone at home or school, tell a different adult you trust. Don't tell the person you're afraid of.",
  OWN_COPY: "They need to have it on their own device already. Never get another copy to use it.",
  /** Its home page says "currently" email only on Fridays; its contact page still says Monday to Friday (27 December 2026). */
  ADULT_HELPLINE: "The Revenge Porn Helpline supports adults anywhere in the UK: 0345 6000 459, 10am to 4pm, Monday to Thursday. On Fridays it may only answer emails. It closes on bank holidays and for longer at Christmas, so check its website before you call. Don't wait for it to open before you call the police.",
  // The other cards.
  GROOMING_NOW: "Is the abuse happening now, or is your child going to meet them, already with them, or missing? Call 999 now. Don't confront the person, and don't arrange a meeting yourself.",
  ARE_YOU_THE_CHILD,
  GROOMING_POLICE: "If you suspect abuse, call the police. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now.",
  SCHOOL_POLICE: "If you suspect abuse, blackmail or sexual pressure, call the police. Don't wait for the school. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now.",
  SCHOOL_SERVICES: "If you need to report a child-protection concern, contact children's social services where the child lives. In Northern Ireland, contact the Gateway team at the child's Health and Social Care Trust in office hours, or call the Regional Emergency Social Work Service on 0800 197 9995 at other times. Use CEOP for online sexual abuse or grooming.",
  SCAM_STOP: "Hang up, stop replying and don't send any more money.",
  WATCHED,
  ABUSE_LINES,
  SCAM_SCREEN: "Can someone see or control your screen, or did you install an app they told you to? Disconnect that device from the internet now.",
  STILL_HAPPENING,
  SCAM_PHONE: `On a call with them? ${LANDLINE}`,
  SCOTLAND,
  NI_POLICE,
  HARM_FIRST: "If someone is threatening a child, or may be abusing one, contact the police first. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now. Have you come across what looks like a sexual picture or video of a child? Don't open, save or share it. If you already know the public web address, report it to the Internet Watch Foundation at iwf.org.uk/report. Don't search for it or open it to find the address. If you don't have the address, report the account in the app. You can still tell the police without a link or a copy.",
  HARM_OTHER: "For anything else, report it to the platform first.",
  NIGHT: "If a child may be unsafe, don't wait for a helpline to open. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, the suspect is still at the scene, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now, or contact children's social services where the child lives. In Northern Ireland, that's the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times.",
} as const;

/** A situation the page had no card for. It opens with the lines above. */
export const HURT_CHILD_HELP = {
  TITLE: "Your child has been hurt or sexually assaulted",
  /** GOV.UK, report a rape or sexual assault: call 999 as soon as possible after the crime. */
  EMERGENCY: "Call 999 now if they're seriously hurt, anyone is in danger, the person who did it is still there, or a sexual assault is happening now or has just happened.",
  OTHERWISE: "Otherwise, get medical help today, and call the police on 101 or your local children's social services now. After a sexual assault, ask them about specialist medical care. You don't need evidence, and don't wait for the school.",
  CHILD: "Tell your child you believe them and it isn't their fault. Don't promise to keep it secret, and don't speak to the person who did it.",
} as const;

export const FIRST_HOUR_LINES = {
  STILL_HAPPENING,
  SCREEN: "Can someone see or control your screen, or did you install an app they told you to? Disconnect that device from the internet now. Turn off Wi-Fi and mobile data and unplug any network cable. Then use a different phone if you can.",
  PAID_BY_CARD: "Paid by card or shared card details? Call your card provider now using the number on your card or statement, even if no money has been taken.",
  WATCHED,
  ABUSE_LINES,
  LANDLINE,
  SCOTLAND,
  /** Some accounts have no password. */
  CODE: "Gave away a sign-in code? If you can still get in, change the password if there is one, then sign out all other devices. If you can't, start the service's own account recovery now. Type its address yourself.",
  EMAIL_FIRST: "Once you've dealt with the bank, secure your email first, because it can be used to reset many other accounts. Then banking, then anything that uses the same password. Turn on 2-step verification wherever you can.",
  DONT_REOPEN: "Don't reopen links, attachments or pictures to collect evidence.",
  NI_POLICE,
  NI_101,
  OUTCOME: "We can't tell you whether you'll get money back. Your bank has to look at your claim, and you can challenge its answer.",
  TRANSFER: "Since 7 October 2024, UK banks and payment firms have had to reimburse many victims of these scams when the money went by Faster Payments or CHAPS to someone else's UK account, up to £85,000 per claim. Report it straight away. For these reimbursement rules, the deadline is 13 months after the last payment in the claim. They can take off up to £100, and they can refuse in a few cases, such as gross negligence, which is a high bar. Tell your bank if your circumstances made you vulnerable. For eligible UK bank transfers through Faster Payments or CHAPS, if that made it significantly harder to protect yourself from this scam when you paid, your bank can't deduct any excess (up to £100) or refuse your claim for gross negligence. An ordinary dispute over goods or services without fraud isn't covered. If you were tricked into paying, report it even if the business is real.",
  CARD: "Ask your card provider about a chargeback straight away, because there are time limits. If you paid at least part of it on a credit card and the item's cash price was more than £100 and no more than £30,000, Section 75 of the Consumer Credit Act may also help if what you bought never came or wasn't as described.",
  NOT_AGREED: "Different rules apply. Tell your bank straight away that the payment was taken without your permission. Normally you must report it within 13 months of the money leaving your account. If your bank didn't make the required payment information available, tell them even if it's later. It usually has to refund you.",
  OTHER_MONEY: "The rules above usually don't cover these, but report it anyway, and act fast. Contact your bank straight away. If you used a genuine cryptocurrency exchange, contact it through its official website or app. Don't contact the suspected scammer again. For a gift card, contact the card company, using its official details, and ask if it can freeze what's left.",
  DISAGREE: "You normally have six months from the bank's final answer.",
  TELL_TITLE: "Tell someone you trust",
  LOW: "If you may hurt yourself, or can't keep yourself safe, call 999 now.",
  HACKED_WATCHED: "Could a partner, an ex or someone close to you be watching your accounts or your phone? Changing a password, signing out a device or calling the bank could show them that you know. If you're afraid of them, get domestic abuse advice first, from a device they can't check. Otherwise, if money or bank details may be at risk, call your bank now.",
  HACKED: "On a device you trust, start recovery in the service's own app or type its website address yourself. Don't use links from unexpected messages. If the service sends a reset link you just requested, check it's genuine before using it. Start with your email account. Change the password if there is one, sign out all other devices, turn on 2-step verification, and check the recovery phone and email. In your email settings, remove any forwarding rules or filters you didn't set up. Then tell your contacts not to trust messages from that account for now.",
  IMAGE_WARNING: "Never open, screenshot, record, save or share a nude or sexual image or video of anyone who may have been under 18 when it was taken, even as evidence. That includes fakes.",
  ORDINARY_IMAGE: "If there's nothing nude, sexual or intimate in it, ask the app or website to take it down.",
  ADULT_IMAGE: "If it's nude, sexual or intimate and was shared without your permission, you're 18 or over and everyone in it was 18 or over when it was taken, report it to police on 101 and contact the Revenge Porn Helpline (0345 6000 459); if the person pictured already has a copy, they can also use StopNCII to help stop it spreading on platforms that take part.",
  THEFT: "Call 999 now if the theft is happening or has just happened, the person who took the phone may still be nearby, someone has been hurt or threatened, or anyone feels unsafe.",
  LOCK: "From another device you trust, try to lock the phone. Open Find My for an iPhone or Find Hub for Android and mark the phone as lost.",
  PHONE_BANK: "If the missing phone has banking apps or payment cards on it, or a bank card was with it, contact each bank, card and payment provider linked to it straight away, whether the phone was lost or stolen. Use another phone and the number on your card or statement. Ask them to secure banking access on the missing phone and suspend its wallet payments. If a physical card is missing too, report it lost or stolen and ask them to block it. Report any payment you don't recognise. Don't wait for the lock to work.",
  /** Many accounts are tied only to the number. */
  PHONE_CODES: "Contact every bank or other financial provider linked to the phone or its number straight away, even if it only sends you codes.",
  SIM: "Call your mobile network to block the SIM even if you couldn't lock the phone. Then change your email and banking passwords.",
  THEFT_REPORT: "For a theft that isn't an emergency, call 101 or report it on your police force's website. Don't go to a place shown on the map yourself.",
  // The easy-read version.
  EASY_DISCONNECT: "Can they see or control your phone or computer? Did you install an app they asked you to use? If the answer to either is yes, and nobody who might hurt you is watching the device, disconnect it from the internet now. Turn off its Wi-Fi and mobile data. Unplug any network cable.",
  EASY_COLLECT: "Is the scammer there now? Is someone coming to collect cash, a card or valuables? If yes to either question, hang up on the scammer. Use another phone line if you can. Phone 999 now. Do not give them anything.",
  EASY_WATCHED: "Could someone who hurts you or controls you check your phone, computer or online accounts? If yes, do not change anything yet. Use a phone or computer they can't check. Get domestic abuse advice first.",
  EASY_IMAGE: "Never open, screenshot, record, save or send a nude or sexual picture or video of anyone who may have been under 18 when it was taken. That includes fakes. Do not do it even as proof.",
  EASY_SCOTLAND: "If you live in Scotland, or it happened there, phone Police Scotland. In Scotland, phone 101. Anywhere else in the UK, phone 0300 426 0101.",
  EASY_NI: "Northern Ireland: phone the police on 101 if any of these is true. It happened in the last 24 hours. You know who did it and they live in Northern Ireland. The victim may be vulnerable because of their age, health or need for care or support. The police could save evidence, stop a payment or help get money back quickly. On Tesco Mobile or giffgaff, phone 028 9065 0222, not 101.",
  EASY_7726: "Only forward a scam text to 7726 if it has no pictures or videos. It is free.",
  EASY_REFUND: "Some bank transfers must be refunded. Tell your bank now. You have 13 months at most, counted from your last payment in that scam.",
  EASY_LOW: "Might you hurt yourself? Phone 999 now.",
} as const;

/** Every line that needs a recorded approval before the hold comes off, as it reads on the page. */
export const HELP_PAGE_LINES: readonly string[] = [
  ...new Set([...Object.values(EMERGENCY_LINES), ...Object.values(HURT_CHILD_HELP), ...Object.values(FIRST_HOUR_LINES)]),
];
